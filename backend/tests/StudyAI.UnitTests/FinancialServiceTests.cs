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

    private static StudyAIDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        return new StudyAIDbContext(options);
    }
}
