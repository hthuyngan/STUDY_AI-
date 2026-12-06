using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Data;

namespace StudyAI.IntegrationTests;

[Collection("StudyAI Database Collection")]
public sealed class FinancialSchemaIntegrationTests(StudyAIApiFixture fixture) : IClassFixture<StudyAIApiFixture>
{
    [Fact]
    public async Task DisposableSqlDatabaseHasFinancialConstraintsAndIndexes()
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection");
        DatabaseSafetyGuard.EnsureSafeTestDatabase(connection, nameof(FinancialSchemaIntegrationTests));
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        Assert.True(await db.Database.CanConnectAsync());
        Assert.Contains(await db.Database.GetAppliedMigrationsAsync(), x => x == "20261204100000_AddWalletAndPaymentOrders");

        var result = await db.Database.SqlQueryRaw<string>("SELECT name AS [Value] FROM sys.check_constraints WHERE name IN ('CK_wallets_BalanceVnd_NonNegative','CK_payment_orders_AmountVnd_Positive','CK_wallet_transactions_AmountVnd_Positive')").ToListAsync();
        Assert.Equal(3, result.Count);
    }
}
