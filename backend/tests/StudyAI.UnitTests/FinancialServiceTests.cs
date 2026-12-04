using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using StudyAI.Data;
using StudyAI.Features.Payments;
using StudyAI.Models;

namespace StudyAI.UnitTests;

public sealed class FinancialServiceTests
{
    [Fact]
    public async Task AmountValidationRejectsFractionalAndExcessiveVnd()
    {
        await using var db = CreateDb();
        var service = new FinancialService(db);
        await Assert.ThrowsAsync<ArgumentOutOfRangeException>(() => service.CreateTopUpAsync("user", 1.5m, "key-1", default));
        await Assert.ThrowsAsync<ArgumentOutOfRangeException>(() => service.CreateTopUpAsync("user", 100_000_001m, "key-2", default));
    }

    [Fact]
    public async Task WalletInitializationCreatesZeroBalance()
    {
        await using var db = CreateDb();
        var service = new FinancialService(db);
        var wallet = await service.GetOrCreateWalletAsync("user-a", default);
        await db.SaveChangesAsync();
        Assert.Equal(0m, wallet.BalanceVnd);
        Assert.Equal("user-a", (await db.Wallets.SingleAsync()).UserId);
    }

    [Fact]
    public async Task ReconciliationFindsLedgerMismatch()
    {
        await using var db = CreateDb();
        db.Wallets.Add(new Wallet { Id = "w1", UserId = "u1", BalanceVnd = 300 });
        await db.SaveChangesAsync();
        var result = await new FinancialService(db).ReconcileAsync(default);
        Assert.Contains("discrepancies", result.ToString());
    }

    [Fact]
    public async Task WalletDebitIsIdempotentAndCannotOverdraw()
    {
        await using var db = CreateDb();
        db.Users.Add(new User { Id = "u-wallet", Role = "learner" });
        db.Wallets.Add(new Wallet { Id = "w-wallet", UserId = "u-wallet", BalanceVnd = 120 });
        await db.SaveChangesAsync();
        var service = new FinancialService(db);
        await service.DebitAsync("u-wallet", 100, "order:1", "purchase", default);
        await service.DebitAsync("u-wallet", 100, "order:1", "purchase retry", default);
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.DebitAsync("u-wallet", 30, "order:2", "purchase", default));
        Assert.Equal(20m, (await db.Wallets.SingleAsync()).BalanceVnd);
        Assert.Equal(1, await db.WalletTransactions.CountAsync());
    }

    [Fact]
    public async Task WalletSubscriptionPurchaseActivatesExactlyOnce()
    {
        await using var db = CreateDb();
        db.Users.Add(new User { Id = "u-plan", Role = "learner" });
        db.SubscriptionPlans.Add(new SubscriptionPlan { Id = "paid", Name = "Paid", PriceVndMonthly = 80, DailyAiRequestLimit = 30, BenefitsJson = "[\"benefit\"]" });
        db.Wallets.Add(new Wallet { Id = "w-plan", UserId = "u-plan", BalanceVnd = 100 });
        await db.SaveChangesAsync();
        var service = new FinancialService(db);
        var first = await service.BuyWithWalletAsync("u-plan", "paid", "request-1", default);
        var retry = await service.BuyWithWalletAsync("u-plan", "paid", "request-1", default);
        Assert.Equal(first.Id, retry.Id);
        Assert.Equal(20m, (await db.Wallets.SingleAsync()).BalanceVnd);
        Assert.Single(await db.UserSubscriptions.ToListAsync());
        Assert.Single(await db.SubscriptionPurchases.ToListAsync());
        Assert.Contains("benefit", (await db.UserSubscriptions.SingleAsync()).BenefitsSnapshotJson);
    }

    [Fact]
    public async Task SubscriptionOrderUsesAuthoritativePlanPriceAndSnapshotsBenefits()
    {
        await using var db = CreateDb();
        db.Users.Add(new User { Id = "u-order", Role = "learner" });
        db.SubscriptionPlans.Add(new SubscriptionPlan { Id = "paid", Name = "Paid", PriceVndMonthly = 12345, DailyAiRequestLimit = 30, BenefitsJson = "[\"snapshot\"]" });
        db.BankAccountConfigs.Add(new BankAccountConfig { Id = 1, BankBin = "970415", AccountNumber = "123456", AccountHolder = "AITUTOR", IsActive = true });
        await db.SaveChangesAsync();
        var order = await new FinancialService(db).CreateSubscriptionOrderAsync("u-order", "paid", "idem-1", default);
        Assert.Equal(12345m, order.AmountVnd);
        Assert.Equal(30, order.DurationDaysSnapshot);
        Assert.Contains("snapshot", order.BenefitsJsonSnapshot);
    }

    [Fact]
    public async Task LateTransferRequiresAdminRecordedEvidenceAndExplicitResolution()
    {
        await using var db = CreateDb();
        db.Users.Add(new User { Id = "u-late", Role = "learner" });
        db.PaymentOrders.Add(new PaymentOrder { Id = "p-late", UserId = "u-late", AmountVnd = 500, Status = "cancelled", TransferReference = "STREF", IdempotencyKey = "i", ExpiresAt = DateTimeOffset.UtcNow.AddDays(-1), CreatedAt = DateTimeOffset.UtcNow.AddDays(-2) });
        await db.SaveChangesAsync();
        var service = new FinancialService(db);
        await service.RecordLateTransferAsync("admin", "p-late", " bank-123 ", 500, "bank statement", default);
        await service.ResolveLateTransferAsync("admin", "p-late", "credit_wallet", "approved", default);
        Assert.Equal(500m, (await db.Wallets.SingleAsync()).BalanceVnd);
        Assert.Equal("BANK123", (await db.PaymentOrders.SingleAsync()).LateTransferReference);
    }

    [Fact]
    public async Task ExpirationIsIdempotent()
    {
        await using var db = CreateDb();
        db.Users.Add(new User { Id = "u-exp", Role = "learner" });
        db.PaymentOrders.Add(new PaymentOrder { Id = "p-exp", UserId = "u-exp", AmountVnd = 100, Status = "pending_payment", TransferReference = "STEXP", IdempotencyKey = "key", ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(-1), CreatedAt = DateTimeOffset.UtcNow.AddHours(-1) });
        await db.SaveChangesAsync();
        var service = new FinancialService(db);
        Assert.Equal(1, await service.ExpirePendingOrdersAsync(default));
        Assert.Equal(0, await service.ExpirePendingOrdersAsync(default));
        Assert.Equal("expired", (await db.PaymentOrders.SingleAsync()).Status);
    }

    [Fact]
    public async Task LateTransferRequiresExplicitResolutionAndRejectsReusedReference()
    {
        await using var db = CreateDb();
        db.Users.AddRange(new User { Id = "u-a", Role = "learner" }, new User { Id = "u-b", Role = "learner" });
        db.PaymentOrders.AddRange(
            new PaymentOrder { Id = "p-a", UserId = "u-a", AmountVnd = 500, Status = "cancelled", TransferReference = "STAAA", IdempotencyKey = "i-a", ExpiresAt = DateTimeOffset.UtcNow.AddDays(-1), CreatedAt = DateTimeOffset.UtcNow.AddDays(-2) },
            new PaymentOrder { Id = "p-b", UserId = "u-b", AmountVnd = 500, Status = "expired", TransferReference = "STBBB", IdempotencyKey = "i-b", ExpiresAt = DateTimeOffset.UtcNow.AddDays(-1), CreatedAt = DateTimeOffset.UtcNow.AddDays(-2) });
        await db.SaveChangesAsync();
        var service = new FinancialService(db);
        await service.RecordLateTransferAsync("admin", "p-a", "bank-unique-1", 499, "statement", default);
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.RecordLateTransferAsync("admin", "p-b", " BANK UNIQUE 1 ", 500, "statement", default));
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.ResolveLateTransferAsync("admin", "p-a", "credit_wallet", "amount mismatch", default));
        await service.ResolveLateTransferAsync("admin", "p-a", "manual_refund_required", "reviewed", default);
        Assert.Empty(await db.Wallets.ToListAsync());
    }

    [Fact]
    public async Task LateSubscriptionCanActivateOnlyExactEligiblePurchase()
    {
        await using var db = CreateDb();
        db.Users.Add(new User { Id = "u-late-plan", Role = "learner" });
        db.SubscriptionPlans.Add(new SubscriptionPlan { Id = "paid", Name = "Paid", PriceVndMonthly = 500, DailyAiRequestLimit = 20, BenefitsJson = "[]" });
        db.PaymentOrders.Add(new PaymentOrder { Id = "p-late-plan", UserId = "u-late-plan", Purpose = "subscription", PlanIdSnapshot = "paid", DurationDaysSnapshot = 30, BenefitsJsonSnapshot = "[]", AmountVnd = 500, Status = "expired", TransferReference = "STLATEPLAN", IdempotencyKey = "ip", ExpiresAt = DateTimeOffset.UtcNow.AddDays(-1), CreatedAt = DateTimeOffset.UtcNow.AddDays(-2) });
        await db.SaveChangesAsync();
        var service = new FinancialService(db);
        await service.RecordLateTransferAsync("admin", "p-late-plan", "late-sub-123", 500, "bank statement", default);
        await service.ResolveLateTransferAsync("admin", "p-late-plan", "activate_subscription", "payment verified", default);
        Assert.Single(await db.UserSubscriptions.ToListAsync());
        Assert.Single(await db.SubscriptionPurchases.ToListAsync());
        Assert.Empty(await db.WalletTransactions.ToListAsync());
    }

    private static StudyAIDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        return new StudyAIDbContext(options);
    }
}
