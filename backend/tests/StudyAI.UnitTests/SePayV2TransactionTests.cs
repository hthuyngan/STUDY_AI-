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
    public async Task V2TimelyTransferAfterExpiryCreditsOnceAcrossProviderChannels()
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
        var webhook = new SePayWebhookPayload(10, "VietinBank", "", "00123", null, null,
            reference, "in", 50000, 0, "FT123", null);
        Assert.Equal("already_confirmed", (await service.ProcessSePayWebhookAsync(webhook, "00123", default)).Outcome);
        Assert.Equal(50000, (await db.Wallets.SingleAsync()).BalanceVnd);
        Assert.Single(await db.WalletTransactions.ToListAsync());
    }
}
