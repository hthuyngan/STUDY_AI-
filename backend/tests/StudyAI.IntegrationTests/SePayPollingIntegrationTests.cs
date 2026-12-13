using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using StudyAI.Data;
using StudyAI.Features.Payments;
using StudyAI.Models;

namespace StudyAI.IntegrationTests;

public sealed class SePayPollingIntegrationTests(StudyAIApiFixture fixture) : IClassFixture<StudyAIApiFixture>
{
    [Fact]
    public async Task InterruptedSweepRestartsAtPageOneWithoutCreditingTwice()
    {
        using var host = fixture.CreateClient(); // Creates the guarded, owned Clean database.
        var scopes = fixture.Services.GetRequiredService<IServiceScopeFactory>();
        var accountId = Guid.NewGuid();
        var txId = Guid.NewGuid();
        var start = DateTimeOffset.UtcNow.AddDays(-1);
        var reference = $"SEVQRST{Guid.NewGuid():N}"[..23].ToUpperInvariant();
        string orderId;
        string userId;
        await using (var scope = scopes.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            userId = (await db.Users.SingleAsync(x => x.Email == "learner@studyai.internal")).Id;
            var bank = await db.BankAccountConfigs.SingleOrDefaultAsync(x => x.Id == 1);
            if (bank is null) { bank = new BankAccountConfig { Id = 1 }; db.BankAccountConfigs.Add(bank); }
            bank.BankBin = "970415"; bank.AccountNumber = "123456"; bank.AccountHolder = "TEST"; bank.IsActive = true;
            orderId = $"pay_{Guid.NewGuid():N}";
            db.PaymentOrders.Add(new PaymentOrder { Id = orderId, UserId = userId, Purpose = "wallet_topup",
                AmountVnd = 17000, IdempotencyKey = $"poll-{Guid.NewGuid():N}", TransferReference = reference,
                Status = "pending_payment", CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-5),
                ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(5), BankBinSnapshot = "970415",
                AccountNumberSnapshot = "123456", AccountHolderSnapshot = "TEST" });
            await db.SaveChangesAsync();
        }
        var transaction = new SePayV2Transaction(txId, DateTimeOffset.UtcNow.AddMinutes(-1).ToString("o"),
            "123456", "in", 17000, reference, "FT-TEST", null, "VietinBank", accountId);
        var handler = new Pages(transaction);
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> {
            ["PaymentProviders:SePay:ExpectedAccountNumber"] = "123456",
            ["PaymentProviders:SePay:Polling:Enabled"] = "true",
            ["PaymentProviders:SePay:Polling:ApiToken"] = "test-token",
            ["PaymentProviders:SePay:Polling:BankAccountId"] = accountId.ToString(),
            ["PaymentProviders:SePay:Polling:StartFrom"] = start.ToString("o"),
            ["PaymentProviders:SePay:Polling:IntervalSeconds"] = "1",
        }).Build();
        SePayPollingWorker CreateWorker() => new(scopes, new FakeFactory(handler), configuration, NullLogger<SePayPollingWorker>.Instance);
        await CreateWorker().PollAsync(default); // page two fails after the financial commit
        await using (var scope = scopes.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var state = await new SePayPollingStateStore(db).LoadAsync(accountId, start, default);
            Assert.Null(state.Cursor);
            Assert.True(state.SweepInProgress);
            Assert.Single(await db.WalletTransactions.Where(x => x.Reference == orderId).ToListAsync());
        }
        await CreateWorker().PollAsync(default); // new instance replays page one
        await using (var scope = scopes.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            Assert.Equal(txId, (await new SePayPollingStateStore(db).LoadAsync(accountId, start, default)).Cursor);
            Assert.Single(await db.WalletTransactions.Where(x => x.Reference == orderId).ToListAsync());
            Assert.Equal("confirmed", (await db.PaymentOrders.SingleAsync(x => x.Id == orderId)).Status);
        }
        Assert.Equal(2, handler.FirstPageCalls);
    }

    [Fact]
    public async Task AdminSePayConfigEndpoints_EnforceAdminRbac_ValidateToken_AndPersistWithoutExposingSecret()
    {
        var accountId = Guid.NewGuid();
        var tempConfig = Path.Combine(Path.GetTempPath(), $"sepay-it-{Guid.NewGuid():N}.json");
        var mockHandler = new BankAccountsHandler(accountId);
        try
        {
            using var factory = fixture.WithWebHostBuilder(builder =>
            {
                builder.ConfigureServices(services =>
                {
                    services.AddSingleton<IHttpClientFactory>(new FakeFactory(mockHandler));
                    services.AddSingleton(sp => new SePayRuntimeConfigProvider(
                        sp.GetRequiredService<IConfiguration>(),
                        sp.GetRequiredService<IHostEnvironment>(),
                        new SePayLocalConfigStore(tempConfig, new FakeSecretProtector())));
                });
            });

            var learnerClient = factory.CreateClient();
            var learnerToken = await LoginAsync(learnerClient, "learner@studyai.internal", "Learner@123456");
            learnerClient.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", learnerToken);

            var nonAdminRes = await learnerClient.PostAsJsonAsync("/api/v1/payments/admin/sepay/test-connection", new { apiToken = "valid-token" });
            Assert.Equal(HttpStatusCode.Forbidden, nonAdminRes.StatusCode);

            var adminClient = factory.CreateClient();
            var adminToken = await LoginAsync(adminClient, "admin@studyai.internal", "Admin@123456");
            adminClient.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", adminToken);

            var badTest = await adminClient.PostAsJsonAsync("/api/v1/payments/admin/sepay/test-connection", new { apiToken = "bad-token" });
            Assert.Equal(HttpStatusCode.Unauthorized, badTest.StatusCode);

            var goodTest = await adminClient.PostAsJsonAsync("/api/v1/payments/admin/sepay/test-connection", new { apiToken = "good-live-token" });
            Assert.Equal(HttpStatusCode.OK, goodTest.StatusCode);
            var goodBody = await goodTest.Content.ReadAsStringAsync();
            Assert.Contains("VietinBank", goodBody);
            Assert.DoesNotContain("good-live-token", goodBody);

            var saveRes = await adminClient.PutAsJsonAsync("/api/v1/payments/admin/sepay/config", new
            {
                apiToken = "good-live-token",
                bankAccountId = accountId,
                accountNumber = "101800001234",
                bankBin = "970415",
                bankName = "VietinBank",
                accountHolder = "HOANG THUY NGAN",
                enabled = true
            });
            Assert.Equal(HttpStatusCode.OK, saveRes.StatusCode);
            var saveBody = await saveRes.Content.ReadAsStringAsync();
            Assert.DoesNotContain("good-live-token", saveBody);
            Assert.Contains("\"connected\":true", saveBody);
            Assert.Contains("\"pollingEnabled\":true", saveBody);
            Assert.Contains("********1234", saveBody);

            // Attempt token rotation with invalid token -> must reject and keep old working config.
            var failedRotate = await adminClient.PutAsJsonAsync("/api/v1/payments/admin/sepay/config", new
            {
                apiToken = "bad-token",
                bankAccountId = accountId,
                accountNumber = "101800001234",
                bankBin = "970415",
                bankName = "VietinBank",
                accountHolder = "HOANG THUY NGAN",
                enabled = true
            });
            Assert.Equal(HttpStatusCode.Unauthorized, failedRotate.StatusCode);

            var pauseRes = await adminClient.PostAsJsonAsync("/api/v1/payments/admin/sepay/toggle", new { enabled = false });
            Assert.Equal(HttpStatusCode.OK, pauseRes.StatusCode);
            Assert.Contains("\"pollingEnabled\":false", await pauseRes.Content.ReadAsStringAsync());

            var disconnectRes = await adminClient.DeleteAsync("/api/v1/payments/admin/sepay/connection");
            Assert.Equal(HttpStatusCode.OK, disconnectRes.StatusCode);
            Assert.Contains("\"connected\":false", await disconnectRes.Content.ReadAsStringAsync());
            Assert.False(File.Exists(tempConfig));
        }
        finally
        {
            if (File.Exists(tempConfig)) File.Delete(tempConfig);
        }
    }

    private sealed class FakeSecretProtector : ISePaySecretProtector
    {
        public string Protect(string plaintext) => Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes($"enc:{plaintext}"));
        public string Unprotect(string protectedValue)
        {
            var decoded = System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(protectedValue));
            if (!decoded.StartsWith("enc:", StringComparison.Ordinal)) throw new System.Security.Cryptography.CryptographicException();
            return decoded[4..];
        }
    }

    private sealed class BankAccountsHandler(Guid accountId) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            var auth = request.Headers.Authorization?.Parameter;
            if (auth == "bad-token")
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.Unauthorized));

            if (request.RequestUri!.AbsolutePath.Contains("/bank-accounts", StringComparison.Ordinal))
            {
                var json = $$"""
                    {"status":"success","data":[{"id":"{{accountId}}","account_holder_name":"HOANG THUY NGAN","account_number":"101800001234","active":1,"bank_short_name":"VietinBank","bank_full_name":"VietinBank","bank_bin":"970415"}]}
                    """;
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(json, System.Text.Encoding.UTF8, "application/json") });
            }

            var emptyPage = """{"status":"success","data":[],"meta":{"pagination":{"current_page":1,"last_page":1,"has_more":false}}}""";
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(emptyPage, System.Text.Encoding.UTF8, "application/json") });
        }
    }

    private static async Task<string> LoginAsync(HttpClient client, string email, string password)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/auth/login", new { email, password });
        resp.EnsureSuccessStatusCode();
        return JsonDocument.Parse(await resp.Content.ReadAsStringAsync()).RootElement.GetProperty("accessToken").GetString()!;
    }

    private sealed class FakeFactory(HttpMessageHandler handler) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(handler, disposeHandler: false);
    }

    private sealed class Pages(SePayV2Transaction transaction) : HttpMessageHandler
    {
        public int FirstPageCalls { get; private set; }
        private bool failed;
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            var first = request.RequestUri!.Query.Contains("&page=1", StringComparison.Ordinal);
            if (first) FirstPageCalls++;
            if (!first && !failed) { failed = true; return Task.FromResult(new HttpResponseMessage(HttpStatusCode.ServiceUnavailable)); }
            var json = JsonSerializer.Serialize(new { status = "success", data = first ? new[] { transaction } : Array.Empty<SePayV2Transaction>(),
                meta = new { pagination = new { current_page = first ? 1 : 2, last_page = 2, has_more = first } } });
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(json) });
        }
    }
}
