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
