using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Features.Payments;
using StudyAI.Models;
using Xunit;

namespace StudyAI.UnitTests;

public sealed class SePayV2TransactionTests
{
    [Fact]
    public async Task PollingCheckpointSurvivesContextRestartAndRejectsChangedAccount()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var account = Guid.NewGuid();
        var start = DateTimeOffset.Parse("2026-01-01T00:00:00Z");
        var cursor = Guid.NewGuid();
        await using (var db = new StudyAIDbContext(options))
        {
            var store = new SePayPollingStateStore(db);
            var state = await store.LoadAsync(account, start, default);
            state.Cursor = cursor;
            state.SweepInProgress = true;
            await store.SaveAsync(state, default);
        }
        await using (var db = new StudyAIDbContext(options))
        {
            var store = new SePayPollingStateStore(db);
            var restored = await store.LoadAsync(account, start, default);
            Assert.Equal(cursor, restored.Cursor);
            Assert.True(restored.SweepInProgress);
            await Assert.ThrowsAsync<InvalidOperationException>(() => store.LoadAsync(Guid.NewGuid(), start, default));
        }
    }

    [Fact]
    public async Task PollingTransportUsesBearerAndRespectsRateLimitResponse()
    {
        var handler = new RecordingSePayHandler();
        using var http = new HttpClient(handler);
        var client = new SePayV2Client(http);
        var account = Guid.NewGuid();
        await client.GetPageAsync("secret-token", account, null, DateTimeOffset.Parse("2026-01-01T00:00:00Z"), 1, default);
        Assert.Equal("Bearer", handler.Scheme);
        Assert.Equal("secret-token", handler.Token);
        Assert.DoesNotContain("secret-token", handler.Url);
        Assert.Contains($"bank_account_id={account:D}", handler.Url);
        handler.RateLimit = true;
        var error = await Assert.ThrowsAsync<SePayRateLimitException>(() =>
            client.GetPageAsync("secret-token", account, null, DateTimeOffset.UtcNow, 1, default));
        Assert.Equal(TimeSpan.FromSeconds(45), error.RetryAfter);
        Assert.DoesNotContain("secret-token", error.Message);
    }

    private sealed class RecordingSePayHandler : HttpMessageHandler
    {
        public string? Scheme { get; private set; }
        public string? Token { get; private set; }
        public string Url { get; private set; } = "";
        public bool RateLimit { get; set; }
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Scheme = request.Headers.Authorization?.Scheme;
            Token = request.Headers.Authorization?.Parameter;
            Url = request.RequestUri!.AbsoluteUri;
            if (RateLimit)
            {
                var limited = new HttpResponseMessage(System.Net.HttpStatusCode.TooManyRequests);
                limited.Headers.RetryAfter = new System.Net.Http.Headers.RetryConditionHeaderValue(TimeSpan.FromSeconds(45));
                return Task.FromResult(limited);
            }
            return Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK)
            {
                Content = new StringContent("{\"status\":\"success\",\"data\":[],\"meta\":{\"pagination\":{\"current_page\":1,\"last_page\":1,\"has_more\":false}}}")
            });
        }
    }

    [Fact]
    public void PollingPageRejectsMissingOrInconsistentPagination()
    {
        const string empty = "{\"status\":\"success\",\"data\":[],\"meta\":{\"pagination\":{\"current_page\":1,\"last_page\":1,\"has_more\":false}}}";
        Assert.Empty(SePayV2Page.Parse(empty, 1).Data!);
        Assert.Throws<InvalidDataException>(() => SePayV2Page.Parse("{\"status\":\"success\",\"data\":[]}", 1));
        Assert.Throws<InvalidDataException>(() => SePayV2Page.Parse(empty.Replace("false", "true"), 1));
        Assert.Throws<InvalidDataException>(() => SePayV2Page.Parse(empty, 2));
        Assert.Throws<InvalidDataException>(() => SePayV2Page.Parse(empty.Replace("success", "error"), 1));
    }

    [Fact]
    public void OfficialV2ShapeRequiresMatchingAccountAndUnambiguousIncomingTransaction()
    {
        var accountId = Guid.NewGuid();
        var transaction = JsonSerializer.Deserialize<SePayV2Transaction>(
            $$"""{"id":"{{Guid.NewGuid()}}","transaction_date":"2026-02-18T09:35:12+07:00","account_number":"00123","transfer_type":"in","amount_in":50000,"transaction_content":"SEVQRST1234567890123456","reference_number":"FT123","bank_account_id":"{{accountId}}"}""")!;
        Assert.True(transaction.TryValidate(accountId, "00123", out var occurred));
        Assert.Equal(TimeSpan.FromHours(7), occurred.Offset);
        Assert.False(transaction.TryValidate(Guid.NewGuid(), "00123", out _));
        Assert.False(transaction.TryValidate(accountId, "123", out _));
        Assert.False((transaction with { TransactionDate = "2026-02-18 09:35:12" }).TryValidate(accountId, "00123", out _));
        Assert.False((transaction with { TransferType = "out" }).TryValidate(accountId, "00123", out _));
        Assert.False((transaction with { AmountIn = 1.5m }).TryValidate(accountId, "00123", out _));
        Assert.False((transaction with { ReferenceNumber = "" }).TryValidate(accountId, "00123", out _));
    }

    [Fact]
    public async Task V2TimelyTransferAfterExpiryCreditsOnceAcrossPollingRetries()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        var now = DateTimeOffset.UtcNow;
        var reference = "SEVQRST1234567890123456";
        var accountId = Guid.NewGuid();
        db.PaymentOrders.Add(new PaymentOrder { Id = "order", UserId = "user", Purpose = "wallet_topup",
            AmountVnd = 50000, TransferReference = reference, AccountNumberSnapshot = "00123",
            CreatedAt = now.AddHours(-2), ExpiresAt = now.AddHours(-1), Status = "expired" });
        await db.SaveChangesAsync();
        var service = new FinancialService(db);
        var transaction = new SePayV2Transaction(Guid.NewGuid(), now.AddMinutes(-90).ToString("o"), "00123", "in",
            50000, reference, "FT123", null, "VietinBank", accountId);
        Assert.Equal("transfer_before_order", (await service.ProcessSePayV2Async(
            transaction with { TransactionDate = now.AddHours(-3).ToString("o") }, accountId, "00123", default)).Outcome);
        Assert.Equal("transfer_time_in_future", (await service.ProcessSePayV2Async(
            transaction with { TransactionDate = now.AddHours(1).ToString("o") }, accountId, "00123", default)).Outcome);
        Assert.Equal("confirmed", (await service.ProcessSePayV2Async(transaction, accountId, "00123", default)).Outcome);
        Assert.Equal("duplicate_ignored", (await service.ProcessSePayV2Async(transaction, accountId, "00123", default)).Outcome);
        Assert.Equal("already_confirmed", (await service.ProcessSePayV2Async(transaction with { Id = Guid.NewGuid() }, accountId, "00123", default)).Outcome);
        Assert.Equal(50000, (await db.Wallets.SingleAsync()).BalanceVnd);
        Assert.Single(await db.WalletTransactions.ToListAsync());
    }

    [Fact]
    public void DpapiLocalConfigStore_EncryptsTokenWithoutPlaintextAndFailsClosedOnCorruption()
    {
        if (!OperatingSystem.IsWindows()) return;
        var tempFile = Path.Combine(Path.GetTempPath(), $"sepay-test-{Guid.NewGuid():N}.json");
        try
        {
            var store = new SePayLocalConfigStore(tempFile);
            var accountId = Guid.NewGuid();
            var secret = "live_token_super_secret_12345";
            store.Save(new SePayRuntimeSettings(
                Enabled: true,
                ApiToken: secret,
                BankAccountId: accountId,
                ExpectedAccountNumber: "10188889999",
                BankBin: "970415",
                BankName: "VietinBank",
                AccountHolder: "NGUYEN VAN A",
                StartFrom: DateTimeOffset.UtcNow.AddMinutes(-5),
                TokenDecryptionFailed: false,
                UpdatedAt: DateTimeOffset.UtcNow));

            var raw = File.ReadAllText(tempFile);
            Assert.DoesNotContain(secret, raw, StringComparison.Ordinal);

            var loaded = store.Load();
            Assert.True(loaded.Enabled);
            Assert.False(loaded.TokenDecryptionFailed);
            Assert.Equal(secret, loaded.ApiToken);
            Assert.Equal(accountId, loaded.BankAccountId);
            Assert.Equal("10188889999", loaded.ExpectedAccountNumber);

            File.WriteAllText(tempFile, raw.Replace(secret[..4], "XXXX", StringComparison.Ordinal)
                .Replace("\"EncryptedApiToken\": \"", "\"EncryptedApiToken\": \"corrupted_"));
            var corrupted = store.Load();
            Assert.True(corrupted.TokenDecryptionFailed);
            Assert.False(corrupted.Enabled);
            Assert.Null(corrupted.ApiToken);
        }
        finally
        {
            if (File.Exists(tempFile)) File.Delete(tempFile);
        }
    }

    [Fact]
    public void ParseBankAccounts_ExtractsVietinBankAccountAndIgnoresInvalidRows()
    {
        var id = Guid.NewGuid();
        var json = $$"""
            {
              "status": "success",
              "data": [
                {
                  "id": "{{id}}",
                  "account_holder_name": "HOANG THUY NGAN",
                  "account_number": "101800001234",
                  "active": 1,
                  "bank_short_name": "VietinBank",
                  "bank_full_name": "VietinBank",
                  "bank_bin": "970415"
                },
                {
                  "id": "not-a-guid",
                  "account_number": "999"
                }
              ]
            }
            """;

        var accounts = SePayV2Client.ParseBankAccounts(json);
        var account = Assert.Single(accounts);
        Assert.Equal(id, account.Id);
        Assert.Equal("101800001234", account.AccountNumber);
        Assert.Equal("HOANG THUY NGAN", account.AccountHolderName);
        Assert.Equal("970415", account.BankBin);
        Assert.True(account.Active);
    }
}
