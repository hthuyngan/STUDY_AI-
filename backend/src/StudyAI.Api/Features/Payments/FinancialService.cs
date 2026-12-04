using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Models;

namespace StudyAI.Features.Payments;

public sealed class FinancialService(StudyAIDbContext db)
{
    public async Task<Wallet> GetOrCreateWalletAsync(string userId, CancellationToken ct)
    {
        var wallet = await db.Wallets.SingleOrDefaultAsync(x => x.UserId == userId, ct);
        if (wallet != null) return wallet;
        wallet = new Wallet { Id = $"wal_{Guid.NewGuid():N}", UserId = userId, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow };
        db.Wallets.Add(wallet);
        return wallet;
    }

    public async Task<PaymentOrder> CreateTopUpAsync(string userId, decimal amount, string idempotencyKey, CancellationToken ct)
    {
        ValidateAmount(amount);
        ValidateIdempotencyKey(idempotencyKey);
        return await InTransactionAsync(async () =>
        {
            var existing = await db.PaymentOrders.SingleOrDefaultAsync(x => x.UserId == userId && x.IdempotencyKey == idempotencyKey, ct);
            if (existing != null) return existing;
            var bank = await db.BankAccountConfigs.AsNoTracking().SingleOrDefaultAsync(x => x.Id == 1 && x.IsActive, ct)
                ?? throw new InvalidOperationException("Bank transfer details are not configured.");
            var now = DateTimeOffset.UtcNow;
            var id = $"pay_{Guid.NewGuid():N}";
            var order = new PaymentOrder
            {
                Id = id, UserId = userId, Purpose = "wallet_topup", AmountVnd = amount,
                IdempotencyKey = idempotencyKey,
                TransferReference = $"ST{Guid.NewGuid():N}"[..18].ToUpperInvariant(),
                Status = "pending_payment", ExpiresAt = now.AddMinutes(30), CreatedAt = now,
                BankBinSnapshot = bank.BankBin, AccountNumberSnapshot = bank.AccountNumber,
                AccountHolderSnapshot = bank.AccountHolder
            };
            db.PaymentOrders.Add(order);
            return order;
        }, ct);
    }

    public async Task<PaymentOrder> ReportTransferAsync(string userId, string id, CancellationToken ct) =>
        await InTransactionAsync(async () =>
        {
            var order = await db.PaymentOrders.SingleOrDefaultAsync(x => x.Id == id && x.UserId == userId, ct)
                ?? throw new KeyNotFoundException();
            if (order.Status == "awaiting_verification") return order;
            if (order.Status != "pending_payment" || order.ExpiresAt <= DateTimeOffset.UtcNow) throw new InvalidOperationException("This order cannot be reported.");
            order.Status = "awaiting_verification";
            return order;
        }, ct);

    public async Task<PaymentOrder> CancelAsync(string userId, string id, CancellationToken ct) =>
        await InTransactionAsync(async () =>
        {
            var order = await db.PaymentOrders.SingleOrDefaultAsync(x => x.Id == id && x.UserId == userId, ct)
                ?? throw new KeyNotFoundException();
            if (order.Status == "cancelled") return order;
            if (order.Status != "pending_payment") throw new InvalidOperationException("This order cannot be cancelled.");
            order.Status = "cancelled";
            return order;
        }, ct);

    public async Task<PaymentOrder> ReviewAsync(string adminId, string id, bool confirm, string? bankReference, string? note, CancellationToken ct) =>
        await InTransactionAsync(async () =>
        {
            var order = await db.PaymentOrders.SingleOrDefaultAsync(x => x.Id == id, ct)
                ?? throw new KeyNotFoundException();
            if (order.Status == (confirm ? "confirmed" : "rejected"))
            {
                if (confirm && !string.Equals(order.BankTransactionReference, bankReference?.Trim(), StringComparison.Ordinal))
                    throw new InvalidOperationException("This payment was already confirmed with a different bank reference.");
                return order;
            }
            if (order.Status != "awaiting_verification") throw new InvalidOperationException("Only reported transfers can be reviewed.");
            if (confirm && string.IsNullOrWhiteSpace(bankReference)) throw new ArgumentException("A bank transaction reference is required.");
            var now = DateTimeOffset.UtcNow;
            if (confirm)
            {
                var wallet = await GetOrCreateWalletAsync(order.UserId, ct);
                wallet.BalanceVnd += order.AmountVnd;
                wallet.TotalDepositedVnd += order.AmountVnd;
                wallet.UpdatedAt = now;
                db.WalletTransactions.Add(new WalletTransaction
                {
                    WalletId = wallet.Id, UserId = wallet.UserId, Type = "credit", AmountVnd = order.AmountVnd,
                    BalanceAfterVnd = wallet.BalanceVnd, Reference = order.Id, Description = "Verified VietQR wallet top-up", CreatedAt = now
                });
                order.BankTransactionReference = bankReference!.Trim();
                order.Status = "confirmed";
            }
            else order.Status = "rejected";
            order.ReviewedBy = adminId; order.ReviewedAt = now; order.ReviewNote = note;
            db.FinancialAuditLogs.Add(new FinancialAuditLog { ActorId = adminId, Action = confirm ? "payment.confirm" : "payment.reject", EntityId = id, Detail = note, CreatedAt = now });
            return order;
        }, ct);

    public async Task<bool> SpendAsync(string userId, decimal amount, string reference, string description, CancellationToken ct)
    {
        ValidateAmount(amount);
        return await InTransactionAsync(async () =>
        {
            var wallet = await GetOrCreateWalletAsync(userId, ct);
            await db.Entry(wallet).ReloadAsync(ct);
            if (await db.WalletTransactions.AnyAsync(x => x.Reference == reference, ct)) return true;
            if (wallet.BalanceVnd < amount) return false;
            wallet.BalanceVnd -= amount;
            wallet.TotalSpentVnd += amount;
            wallet.UpdatedAt = DateTimeOffset.UtcNow;
            db.WalletTransactions.Add(new WalletTransaction { WalletId = wallet.Id, UserId = userId, Type = "debit", AmountVnd = amount, BalanceAfterVnd = wallet.BalanceVnd, Reference = reference, Description = description, CreatedAt = wallet.UpdatedAt });
            return true;
        }, ct);
    }

    public async Task<object> ReconcileAsync(CancellationToken ct)
    {
        var results = await db.Wallets.AsNoTracking().Select(w => new
        {
            w.Id, w.UserId, balance = w.BalanceVnd,
            ledger = db.WalletTransactions.Where(t => t.WalletId == w.Id).Sum(t => t.Type == "credit" ? t.AmountVnd : -t.AmountVnd)
        }).ToListAsync(ct);
        return new { count = results.Count, discrepancies = results.Where(x => x.balance != x.ledger).ToArray() };
    }

    private static void ValidateAmount(decimal amount)
    {
        if (amount < 1 || amount != decimal.Truncate(amount) || amount > 100_000_000m)
            throw new ArgumentOutOfRangeException(nameof(amount), "Amount must be a whole VND value between 1 and 100,000,000.");
    }

    private static void ValidateIdempotencyKey(string key)
    {
        if (string.IsNullOrWhiteSpace(key) || key.Length > 128 || key.Any(ch => !char.IsAsciiLetterOrDigit(ch) && ch is not '-' and not '_'))
            throw new ArgumentException("An idempotency key of at most 128 letters, digits, '-' or '_' is required.", nameof(key));
    }

    private async Task<T> InTransactionAsync<T>(Func<Task<T>> action, CancellationToken ct)
    {
        var strategy = db.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, ct);
            var result = await action();
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return result;
        });
    }
}
