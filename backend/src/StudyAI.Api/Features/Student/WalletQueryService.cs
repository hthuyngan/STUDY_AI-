using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Models;

namespace StudyAI.Features.Student;

public interface IWalletQueryService
{
    Task<object> GetWalletSummaryAsync(string userId, CancellationToken ct);
    Task<object> GetTransactionsAsync(string userId, int page, int pageSize, CancellationToken ct);
}

public sealed class WalletQueryService(StudyAIDbContext db) : IWalletQueryService
{
    public async Task<object> GetWalletSummaryAsync(string userId, CancellationToken ct)
    {
        var wallet = await db.Wallets.SingleOrDefaultAsync(x => x.UserId == userId, ct);
        if (wallet is null)
        {
            wallet = new Wallet
            {
                Id = $"wal_{Guid.NewGuid():N}",
                UserId = userId,
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow
            };
            db.Wallets.Add(wallet);
            await db.SaveChangesAsync(ct);
        }

        var credit = await db.WalletTransactions.Where(x => x.WalletId == wallet.Id && x.Type == "credit").SumAsync(x => (decimal?)x.AmountVnd, ct) ?? 0m;
        var debit = await db.WalletTransactions.Where(x => x.WalletId == wallet.Id && x.Type == "debit").SumAsync(x => (decimal?)x.AmountVnd, ct) ?? 0m;
        return new { wallet.Id, balanceVnd = wallet.BalanceVnd, totalDepositedVnd = credit, totalSpentVnd = debit, currency = "VND" };
    }

    public async Task<object> GetTransactionsAsync(string userId, int page, int pageSize, CancellationToken ct)
    {
        var wallet = await db.Wallets.AsNoTracking().SingleOrDefaultAsync(x => x.UserId == userId, ct);
        if (wallet is null) return new { items = Array.Empty<WalletTransaction>(), page, pageSize, total = 0 };
        var query = db.WalletTransactions.AsNoTracking().Where(x => x.WalletId == wallet.Id);
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return new { items, page, pageSize, total };
    }
}
