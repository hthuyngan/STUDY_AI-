using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Data;
using StudyAI.Features.Payments;
using StudyAI.Models;

namespace StudyAI.IntegrationTests;

public sealed class FinancialConcurrencyIntegrationTests(StudyAIApiFixture fixture) : IClassFixture<StudyAIApiFixture>
{
    [Fact]
    public async Task ConcurrentWalletDebitsCannotSpendTheSameBalanceTwice()
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection");
        DatabaseSafetyGuard.EnsureSafeTestDatabase(connection, nameof(FinancialConcurrencyIntegrationTests));
        using (var seedScope = fixture.Services.CreateScope())
        {
            var db = seedScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var userId = $"paytest_{Guid.NewGuid():N}";
            db.Users.Add(new User { Id = userId, Role = "learner" });
            db.Wallets.Add(new Wallet { Id = $"wal_{Guid.NewGuid():N}", UserId = userId, BalanceVnd = 100, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow });
            await db.SaveChangesAsync();

            var results = await Task.WhenAll(
                TryDebitAsync(fixture, userId, $"debit_{Guid.NewGuid():N}"),
                TryDebitAsync(fixture, userId, $"debit_{Guid.NewGuid():N}"));

            Assert.Single(results, x => x);
            Assert.Single(results, x => !x);
            Assert.Equal(20m, await db.Wallets.AsNoTracking().Where(x => x.UserId == userId).Select(x => x.BalanceVnd).SingleAsync());
            Assert.Equal(1, await db.WalletTransactions.CountAsync(x => x.UserId == userId && x.Type == "debit"));
        }
    }

    [Fact]
    public async Task ConcurrentTopUpConfirmationCreditsWalletExactlyOnce()
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection");
        DatabaseSafetyGuard.EnsureSafeTestDatabase(connection, nameof(FinancialConcurrencyIntegrationTests));
        var userId = $"paytest_{Guid.NewGuid():N}";
        var orderId = $"pay_{Guid.NewGuid():N}";
        using (var seedScope = fixture.Services.CreateScope())
        {
            var db = seedScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            db.Users.Add(new User { Id = userId, Role = "learner" });
            db.Wallets.Add(new Wallet { Id = $"wal_{Guid.NewGuid():N}", UserId = userId, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow });
            db.PaymentOrders.Add(new PaymentOrder
            {
                Id = orderId, UserId = userId, Purpose = "wallet_topup", AmountVnd = 500,
                IdempotencyKey = $"idem_{Guid.NewGuid():N}", TransferReference = $"ST{Guid.NewGuid():N}"[..18],
                Status = "awaiting_verification", ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(20), CreatedAt = DateTimeOffset.UtcNow,
            });
            await db.SaveChangesAsync();
        }

        var results = await Task.WhenAll(
            TryConfirmAsync(fixture, orderId, "BANK-CONFIRM-ONCE"),
            TryConfirmAsync(fixture, orderId, "BANK-CONFIRM-ONCE"));

        Assert.All(results, result => Assert.True(result));
        using var verifyScope = fixture.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        Assert.Equal(500m, await verifyDb.Wallets.AsNoTracking().Where(x => x.UserId == userId).Select(x => x.BalanceVnd).SingleAsync());
        Assert.Single(await verifyDb.WalletTransactions.Where(x => x.UserId == userId && x.Reference == orderId).ToListAsync());
        Assert.Equal("confirmed", await verifyDb.PaymentOrders.Where(x => x.Id == orderId).Select(x => x.Status).SingleAsync());
    }

    [Fact]
    public async Task ConcurrentSubscriptionConfirmationActivatesOnePurchase()
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection");
        DatabaseSafetyGuard.EnsureSafeTestDatabase(connection, nameof(FinancialConcurrencyIntegrationTests));
        var userId = $"paytest_{Guid.NewGuid():N}";
        var planId = $"plan_{Guid.NewGuid():N}"[..24];
        var orderId = $"pay_{Guid.NewGuid():N}";
        using (var seedScope = fixture.Services.CreateScope())
        {
            var db = seedScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            db.Users.Add(new User { Id = userId, Role = "learner" });
            db.SubscriptionPlans.Add(new SubscriptionPlan { Id = planId, Name = "Concurrency plan", PriceVndMonthly = 500, DailyAiRequestLimit = 20, BenefitsJson = "[]", IsActive = true });
            db.PaymentOrders.Add(new PaymentOrder
            {
                Id = orderId, UserId = userId, Purpose = "subscription", PlanIdSnapshot = planId,
                DurationDaysSnapshot = 30, BenefitsJsonSnapshot = "[]", AmountVnd = 500,
                IdempotencyKey = $"idem_{Guid.NewGuid():N}", TransferReference = $"ST{Guid.NewGuid():N}"[..18],
                Status = "awaiting_verification", ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(20), CreatedAt = DateTimeOffset.UtcNow,
            });
            await db.SaveChangesAsync();
        }

        var results = await Task.WhenAll(
            TryConfirmAsync(fixture, orderId, "BANK-SUB-CONFIRM-ONCE"),
            TryConfirmAsync(fixture, orderId, "BANK-SUB-CONFIRM-ONCE"));

        Assert.All(results, result => Assert.True(result));
        using var verifyScope = fixture.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        Assert.Single(await verifyDb.UserSubscriptions.Where(x => x.UserId == userId && x.Status == "active").ToListAsync());
        Assert.Single(await verifyDb.SubscriptionPurchases.Where(x => x.PaymentOrderId == orderId).ToListAsync());
        Assert.Empty(await verifyDb.WalletTransactions.Where(x => x.UserId == userId).ToListAsync());
    }

    [Fact]
    public async Task ConcurrentOrdersCannotConfirmWithSameBankReference()
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection");
        DatabaseSafetyGuard.EnsureSafeTestDatabase(connection, nameof(FinancialConcurrencyIntegrationTests));
        var userA = $"paytest_{Guid.NewGuid():N}"; var userB = $"paytest_{Guid.NewGuid():N}";
        var orderA = $"pay_{Guid.NewGuid():N}"; var orderB = $"pay_{Guid.NewGuid():N}";
        using (var seedScope = fixture.Services.CreateScope())
        {
            var db = seedScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            db.Users.AddRange(new User { Id = userA, Role = "learner" }, new User { Id = userB, Role = "learner" });
            db.PaymentOrders.AddRange(
                NewReportedTopUp(orderA, userA), NewReportedTopUp(orderB, userB));
            await db.SaveChangesAsync();
        }

        var results = await Task.WhenAll(
            TryConfirmAsync(fixture, orderA, "BANK-REUSED-ONCE"),
            TryConfirmAsync(fixture, orderB, "BANK-REUSED-ONCE"));

        Assert.Single(results, success => success);
        Assert.Single(results, success => !success);
        using var verifyScope = fixture.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        Assert.Equal(1, await verifyDb.PaymentOrders.CountAsync(x => x.BankTransactionReference == "BANKREUSEDONCE"));
        Assert.Equal(500m, await verifyDb.Wallets.AsNoTracking().Where(x => x.UserId == userA || x.UserId == userB).SumAsync(x => x.BalanceVnd));
    }

    [Fact]
    public async Task FailedSubscriptionConfirmationRollsBackOrderAndAuditChanges()
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection");
        DatabaseSafetyGuard.EnsureSafeTestDatabase(connection, nameof(FinancialConcurrencyIntegrationTests));
        var userId = $"paytest_{Guid.NewGuid():N}";
        var orderId = $"pay_{Guid.NewGuid():N}";
        using (var seedScope = fixture.Services.CreateScope())
        {
            var db = seedScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            db.Users.Add(new User { Id = userId, Role = "learner" });
            db.PaymentOrders.Add(new PaymentOrder
            {
                Id = orderId, UserId = userId, Purpose = "subscription", PlanIdSnapshot = $"missing_{Guid.NewGuid():N}"[..20],
                AmountVnd = 500, DurationDaysSnapshot = 30, BenefitsJsonSnapshot = "[]",
                IdempotencyKey = $"idem_{Guid.NewGuid():N}", TransferReference = $"ST{Guid.NewGuid():N}"[..18],
                Status = "awaiting_verification", ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(20), CreatedAt = DateTimeOffset.UtcNow,
            });
            await db.SaveChangesAsync();
        }

        using (var actionScope = fixture.Services.CreateScope())
        {
            var service = new FinancialService(actionScope.ServiceProvider.GetRequiredService<StudyAIDbContext>());
            await Assert.ThrowsAsync<InvalidOperationException>(() => service.ReviewAsync("admin-test", orderId, true, "BANK-ROLLBACK-01", 500m, "rollback test", default));
        }

        using var verifyScope = fixture.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        var persisted = await verifyDb.PaymentOrders.AsNoTracking().SingleAsync(x => x.Id == orderId);
        Assert.Equal("awaiting_verification", persisted.Status);
        Assert.Null(persisted.BankTransactionReference);
        Assert.Empty(await verifyDb.FinancialAuditLogs.Where(x => x.EntityId == orderId).ToListAsync());
        Assert.Empty(await verifyDb.SubscriptionPurchases.Where(x => x.PaymentOrderId == orderId).ToListAsync());
    }

    private static PaymentOrder NewReportedTopUp(string orderId, string userId) => new()
    {
        Id = orderId, UserId = userId, Purpose = "wallet_topup", AmountVnd = 500,
        IdempotencyKey = $"idem_{Guid.NewGuid():N}", TransferReference = $"ST{Guid.NewGuid():N}"[..18],
        Status = "awaiting_verification", ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(20), CreatedAt = DateTimeOffset.UtcNow,
    };

    private static async Task<bool> TryConfirmAsync(StudyAIApiFixture fixture, string orderId, string bankReference)
    {
        using var scope = fixture.Services.CreateScope();
        var service = new FinancialService(scope.ServiceProvider.GetRequiredService<StudyAIDbContext>());
        try
        {
            await service.ReviewAsync("admin-test", orderId, true, bankReference, 500m, "SQL concurrency test", default);
            return true;
        }
        catch (InvalidOperationException) { return false; }
        catch (DbUpdateException) { return false; }
    }

    private static async Task<bool> TryDebitAsync(StudyAIApiFixture fixture, string userId, string reference)
    {
        using var scope = fixture.Services.CreateScope();
        var service = new FinancialService(scope.ServiceProvider.GetRequiredService<StudyAIDbContext>());
        try
        {
            await service.DebitAsync(userId, 80, reference, "concurrency integration test", default);
            return true;
        }
        catch (InvalidOperationException)
        {
            return false;
        }
    }
}
