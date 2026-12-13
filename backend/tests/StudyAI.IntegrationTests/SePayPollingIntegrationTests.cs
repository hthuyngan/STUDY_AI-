using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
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
