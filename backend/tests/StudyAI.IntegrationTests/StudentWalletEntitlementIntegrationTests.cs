using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Features.Payments;
using StudyAI.Models;
using StudyAI.Data;

namespace StudyAI.IntegrationTests;

public sealed class StudentWalletEntitlementIntegrationTests(StudyAIApiFixture fixture) : IClassFixture<StudyAIApiFixture>
{
    [Fact]
    public async Task WalletPurchaseIsIdempotentAndEntitlementUsesCurrentAiQuotaContract()
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection");
        DatabaseSafetyGuard.EnsureSafeTestDatabase(connection, nameof(StudentWalletEntitlementIntegrationTests));
        var userId = $"paytest_{Guid.NewGuid():N}";
        var planId = $"plan_{Guid.NewGuid():N}"[..24];
        var key = Guid.NewGuid().ToString("N");
        using (var seed = fixture.Services.CreateScope())
        {
            var db = seed.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            db.Users.Add(new User { Id = userId, Role = "learner" });
            db.SubscriptionPlans.Add(new SubscriptionPlan { Id = planId, Name = "Wallet QA plan", PriceVndMonthly = 500, DailyAiRequestLimit = 20, BenefitsJson = "[]", IsActive = true });
            db.Wallets.Add(new Wallet { Id = $"wal_{Guid.NewGuid():N}", UserId = userId, BalanceVnd = 1000, TotalDepositedVnd = 1000, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow });
            await db.SaveChangesAsync();
        }

        SubscriptionPurchase purchase;
        using (var scope = fixture.Services.CreateScope())
        {
            var service = new FinancialService(scope.ServiceProvider.GetRequiredService<StudyAIDbContext>());
            purchase = await service.BuyWithWalletAsync(userId, planId, key, default);
        }
        using (var scope = fixture.Services.CreateScope())
        {
            var service = new FinancialService(scope.ServiceProvider.GetRequiredService<StudyAIDbContext>());
            var replay = await service.BuyWithWalletAsync(userId, planId, key, default);
            Assert.Equal(purchase.Id, replay.Id);
        }

        using (var verify = fixture.Services.CreateScope())
        {
            var db = verify.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var wallet = await db.Wallets.AsNoTracking().SingleAsync(x => x.UserId == userId);
            Assert.Equal(500m, wallet.BalanceVnd);
            Assert.Equal(500m, wallet.TotalSpentVnd);
            Assert.Single(await db.WalletTransactions.Where(x => x.UserId == userId && x.Type == "debit").ToListAsync());
            Assert.Single(await db.SubscriptionPurchases.Where(x => x.UserId == userId && x.PaymentOrderId == purchase.PaymentOrderId).ToListAsync());
            Assert.Single(await db.UserSubscriptions.Where(x => x.UserId == userId && x.Status == "active").ToListAsync());
            db.AiUsageLogs.AddRange(
                new AiUsageLog { Id = $"usage_{Guid.NewGuid():N}", UserId = userId, Status = "success", CreatedAt = DateTimeOffset.UtcNow },
                new AiUsageLog { Id = $"usage_{Guid.NewGuid():N}", UserId = userId, Status = "failed", CreatedAt = DateTimeOffset.UtcNow });
            await db.SaveChangesAsync();
        }

        using (var scope = fixture.Services.CreateScope())
        {
            var service = new FinancialService(scope.ServiceProvider.GetRequiredService<StudyAIDbContext>());
            var result = await service.CurrentSubscriptionAsync(userId, default);
            Assert.NotNull(result);
            var data = result.GetType();
            var plan = data.GetProperty("plan")!.GetValue(result)!;
            Assert.Equal(20, (int)plan.GetType().GetProperty("DailyAiRequestLimit")!.GetValue(plan)!);
            Assert.Equal(1, (int)data.GetProperty("used")!.GetValue(result)!);
            Assert.Equal(19, (int)data.GetProperty("remainingAiRequests")!.GetValue(result)!);
        }
    }
}
