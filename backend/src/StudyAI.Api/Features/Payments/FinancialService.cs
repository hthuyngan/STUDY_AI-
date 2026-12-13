using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Models;
using System.Text.Json;

namespace StudyAI.Features.Payments;

public sealed class FinancialService(StudyAIDbContext db)
{
    public Task<List<WalletWithdrawal>> GetMyWithdrawalsAsync(string userId, CancellationToken ct) =>
        db.WalletWithdrawals.AsNoTracking().Where(x => x.UserId == userId).OrderByDescending(x => x.CreatedAt).Take(100).ToListAsync(ct);

    public async Task<IReadOnlyList<object>> GetAllWithdrawalsForAdminAsync(CancellationToken ct)
    {
        var rows = await db.WalletWithdrawals.AsNoTracking().OrderByDescending(x => x.CreatedAt).Take(200).ToListAsync(ct);
        return rows.Select(x => new
        {
            x.Id,
            x.UserId,
            x.AmountVnd,
            x.BankName,
            accountNumberMasked = x.AccountNumber.Length <= 4 ? x.AccountNumber : $"{new string('*', x.AccountNumber.Length - 4)}{x.AccountNumber[^4..]}",
            x.Status,
            x.ProviderReference,
            x.ResolutionNote,
            x.CreatedAt,
            x.ResolvedAt
        }).ToList();
    }

    public async Task<WalletWithdrawal> RequestDemoWithdrawalAsync(string userId, decimal amount, string bankName, string accountNumber, string accountHolder, string idempotencyKey, CancellationToken ct)
    {
        ValidateAmount(amount);
        ValidateIdempotencyKey(idempotencyKey);
        if (string.IsNullOrWhiteSpace(bankName) || bankName.Length > 80 || string.IsNullOrWhiteSpace(accountNumber) || accountNumber.Length > 40 || string.IsNullOrWhiteSpace(accountHolder) || accountHolder.Length > 120)
            throw new ArgumentException("Bank, account number, and account holder are required.");
        return await InTransactionAsync(async () =>
        {
            var existing = await db.WalletWithdrawals.SingleOrDefaultAsync(x => x.UserId == userId && x.IdempotencyKey == idempotencyKey, ct);
            if (existing is not null)
            {
                if (existing.AmountVnd != amount || existing.BankName != bankName || existing.AccountNumber != accountNumber || existing.AccountHolder != accountHolder)
                    throw new InvalidOperationException("The idempotency key was already used for a different withdrawal.");
                return existing;
            }
            var wallet = await GetOrCreateWalletAsync(userId, ct);
            await ReloadIfPersistedAsync(wallet, ct);
            if (wallet.BalanceVnd < amount) throw new InvalidOperationException("Insufficient wallet balance.");
            var now = DateTimeOffset.UtcNow;
            var withdrawal = new WalletWithdrawal { Id = $"wd_{Guid.NewGuid():N}", UserId = userId, AmountVnd = amount, BankName = bankName.Trim(), AccountNumber = accountNumber.Trim(), AccountHolder = accountHolder.Trim(), Status = "processing", IdempotencyKey = idempotencyKey, ProviderReference = $"DEMO-{Guid.NewGuid():N}", CreatedAt = now };
            wallet.BalanceVnd -= amount;
            wallet.TotalSpentVnd += amount;
            wallet.UpdatedAt = now;
            db.WalletTransactions.Add(new WalletTransaction { WalletId = wallet.Id, UserId = userId, Type = "debit", AmountVnd = amount, BalanceAfterVnd = wallet.BalanceVnd, Reference = $"{withdrawal.Id}:hold", Description = "Demo withdrawal funds held", CreatedAt = now });
            db.WalletWithdrawals.Add(withdrawal);
            db.FinancialAuditLogs.Add(new FinancialAuditLog { ActorId = userId, Action = "withdrawal.demo_requested", EntityId = withdrawal.Id, Detail = "simulation=true; payout status processing", CreatedAt = now });
            return withdrawal;
        }, ct);
    }

    public async Task<WalletWithdrawal> ResolveDemoWithdrawalAsync(string userId, string id, string outcome, CancellationToken ct) =>
        await InTransactionAsync(async () =>
        {
            if (outcome is not ("succeeded" or "failed" or "unknown")) throw new ArgumentException("Outcome must be succeeded, failed, or unknown.");
            var withdrawal = await db.WalletWithdrawals.SingleOrDefaultAsync(x => x.Id == id && x.UserId == userId, ct) ?? throw new KeyNotFoundException();
            if (withdrawal.Status == outcome) return withdrawal;
            if (withdrawal.Status is not ("processing" or "unknown")) throw new InvalidOperationException("A resolved withdrawal cannot be changed.");
            var now = DateTimeOffset.UtcNow;
            withdrawal.Status = outcome;
            withdrawal.ResolvedAt = outcome == "unknown" ? null : now;
            withdrawal.ResolutionNote = outcome == "unknown" ? "Payout result is not confirmed; reserved funds remain held." : "Simulated Demo payout outcome.";
            if (outcome == "failed")
            {
                var wallet = await GetOrCreateWalletAsync(withdrawal.UserId, ct);
                await ReloadIfPersistedAsync(wallet, ct);
                wallet.BalanceVnd += withdrawal.AmountVnd;
                wallet.TotalSpentVnd -= withdrawal.AmountVnd;
                wallet.UpdatedAt = now;
                db.WalletTransactions.Add(new WalletTransaction { WalletId = wallet.Id, UserId = wallet.UserId, Type = "credit", AmountVnd = withdrawal.AmountVnd, BalanceAfterVnd = wallet.BalanceVnd, Reference = $"{withdrawal.Id}:refund", Description = "Demo withdrawal failed; held funds released", CreatedAt = now });
            }
            db.FinancialAuditLogs.Add(new FinancialAuditLog { ActorId = userId, Action = $"withdrawal.demo_{outcome}", EntityId = id, Detail = "simulation=true", CreatedAt = now });
            return withdrawal;
        }, ct);

    public async Task<Wallet> GetOrCreateWalletAsync(string userId, CancellationToken ct)
    {
        var local = db.Wallets.Local.FirstOrDefault(x => x.UserId == userId);
        if (local != null) return local;
        var wallet = await db.Wallets.SingleOrDefaultAsync(x => x.UserId == userId, ct);
        if (wallet != null) return wallet;
        wallet = new Wallet { Id = $"wal_{Guid.NewGuid():N}", UserId = userId, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow };
        db.Wallets.Add(wallet);
        return wallet;
    }

    private async Task ReloadIfPersistedAsync(Wallet wallet, CancellationToken ct)
    {
        if (db.Entry(wallet).State == EntityState.Unchanged && db.Database.IsRelational())
            await db.Entry(wallet).ReloadAsync(ct);
    }

    public async Task<PaymentOrder> CreateTopUpAsync(string userId, decimal amount, string idempotencyKey, CancellationToken ct)
    {
        ValidateAmount(amount);
        ValidateIdempotencyKey(idempotencyKey);
        return await InTransactionAsync(async () =>
        {
            var existing = await db.PaymentOrders.SingleOrDefaultAsync(x => x.UserId == userId && x.IdempotencyKey == idempotencyKey, ct);
            if (existing != null)
            {
                if (existing.Purpose != "wallet_topup" || existing.AmountVnd != amount)
                    throw new InvalidOperationException("The idempotency key was already used for a different request.");
                return existing;
            }
            var bank = await db.BankAccountConfigs.AsNoTracking().SingleOrDefaultAsync(x => x.Id == 1 && x.IsActive, ct)
                ?? throw new InvalidOperationException("Bank transfer details are not configured.");
            var now = DateTimeOffset.UtcNow;
            var id = $"pay_{Guid.NewGuid():N}";
            var order = new PaymentOrder
            {
                Id = id, UserId = userId, Purpose = "wallet_topup", AmountVnd = amount,
                IdempotencyKey = idempotencyKey,
                TransferReference = NewTransferReference(),
                Status = "pending_payment", ExpiresAt = now.AddMinutes(30), CreatedAt = now,
                BankBinSnapshot = bank.BankBin, AccountNumberSnapshot = bank.AccountNumber,
                AccountHolderSnapshot = bank.AccountHolder
            };
            db.PaymentOrders.Add(order);
            return order;
        }, ct);
    }

    public async Task<PaymentOrder> CreateDemoTopUpAsync(string userId, decimal amount, string idempotencyKey, CancellationToken ct)
    {
        ValidateAmount(amount);
        ValidateIdempotencyKey(idempotencyKey);
        return await InTransactionAsync(async () =>
        {
            var existing = await db.PaymentOrders.SingleOrDefaultAsync(x => x.UserId == userId && x.IdempotencyKey == idempotencyKey, ct);
            if (existing is not null)
            {
                if (existing.Purpose != "wallet_topup" || existing.AmountVnd != amount || existing.PaymentSnapshot != "{\"mode\":\"demo\"}")
                    throw new InvalidOperationException("The idempotency key was already used for a different request.");
                return existing;
            }
            var now = DateTimeOffset.UtcNow;
            var order = new PaymentOrder
            {
                Id = $"pay_{Guid.NewGuid():N}", UserId = userId, Purpose = "wallet_topup", AmountVnd = amount,
                IdempotencyKey = idempotencyKey, TransferReference = $"DM{Guid.NewGuid():N}"[..18].ToUpperInvariant(),
                Status = "pending_payment", ExpiresAt = now.AddMinutes(30), CreatedAt = now,
                BankBinSnapshot = "DEMO", AccountNumberSnapshot = "00000000", AccountHolderSnapshot = "AITUTOR DEMO",
                PaymentSnapshot = "{\"mode\":\"demo\"}"
            };
            db.PaymentOrders.Add(order);
            db.FinancialAuditLogs.Add(new FinancialAuditLog { ActorId = userId, Action = "payment.demo_order.created", EntityId = order.Id, Detail = $"amount={amount};simulation=true", CreatedAt = now });
            return order;
        }, ct);
    }

    public async Task<PaymentOrder> ConfirmDemoTopUpAsync(string userId, string id, CancellationToken ct) =>
        await InTransactionAsync(async () =>
        {
            var order = await db.PaymentOrders.SingleOrDefaultAsync(x => x.Id == id && x.UserId == userId, ct) ?? throw new KeyNotFoundException();
            if (order.Purpose != "wallet_topup" || order.PaymentSnapshot != "{\"mode\":\"demo\"}")
                throw new InvalidOperationException("This order is not a simulated Demo payment.");
            if (order.Status == "confirmed") return order;
            EvaluateExpiry(order);
            if (order.Status != "pending_payment") throw new InvalidOperationException("This order cannot be simulated as paid.");
            var now = DateTimeOffset.UtcNow;
            var wallet = await GetOrCreateWalletAsync(userId, ct);
            await ReloadIfPersistedAsync(wallet, ct);
            wallet.BalanceVnd += order.AmountVnd;
            wallet.TotalDepositedVnd += order.AmountVnd;
            wallet.UpdatedAt = now;
            order.Status = "confirmed";
            order.BankTransactionReference = $"DEMO-{order.Id}";
            order.ReviewedAt = now;
            db.WalletTransactions.Add(new WalletTransaction { WalletId = wallet.Id, UserId = userId, Type = "credit", AmountVnd = order.AmountVnd, BalanceAfterVnd = wallet.BalanceVnd, Reference = order.Id, Description = "Simulated Demo wallet top-up", CreatedAt = now });
            db.FinancialAuditLogs.Add(new FinancialAuditLog { ActorId = userId, Action = "payment.demo_order.confirmed", EntityId = order.Id, Detail = "simulation=true;no bank interaction", CreatedAt = now });
            return order;
        }, ct);

    public async Task<PaymentOrder> CreateSubscriptionOrderAsync(string userId, string planId, string idempotencyKey, CancellationToken ct)
    {
        ValidateIdempotencyKey(idempotencyKey);
        return await InTransactionAsync(async () =>
        {
            var existing = await db.PaymentOrders.SingleOrDefaultAsync(x => x.UserId == userId && x.IdempotencyKey == idempotencyKey, ct);
            if (existing != null)
            {
                if (existing.Purpose != "subscription" || existing.PlanIdSnapshot != planId)
                    throw new InvalidOperationException("The idempotency key was already used for a different request.");
                return existing;
            }
            var plan = await db.SubscriptionPlans.SingleOrDefaultAsync(x => x.Id == planId && x.IsActive && x.Id != "free", ct)
                ?? throw new KeyNotFoundException("Package unavailable.");
            if (plan.PriceVndMonthly <= 0) throw new InvalidOperationException("Package has no configured price.");
            if (await HasActiveSubscriptionAsync(userId, ct)) throw new InvalidOperationException("An active subscription exists. Renewal or plan changes require an explicit policy.");
            var bank = await db.BankAccountConfigs.AsNoTracking().SingleOrDefaultAsync(x => x.Id == 1 && x.IsActive, ct)
                ?? throw new InvalidOperationException("Bank transfer details are not configured.");
            var now = DateTimeOffset.UtcNow;
            var order = NewOrder(userId, idempotencyKey, "subscription", plan.PriceVndMonthly, bank, now);
            order.PlanIdSnapshot = plan.Id;
            order.DurationDaysSnapshot = 30;
            order.BenefitsJsonSnapshot = plan.BenefitsJson;
            order.PaymentSnapshot = JsonSerializer.Serialize(new { planId = plan.Id, plan.Name, plan.DailyAiRequestLimit, plan.BenefitsJson });
            db.PaymentOrders.Add(order);
            return order;
        }, ct);
    }

    public Task<WalletTransaction> CreditAsync(string userId, decimal amount, string reference, string description, CancellationToken ct) =>
        MoveWalletAsync(userId, amount, reference, description, true, ct);

    public async Task<WalletTransaction> DebitAsync(string userId, decimal amount, string reference, string description, CancellationToken ct)
    {
        var result = await MoveWalletAsync(userId, amount, reference, description, false, ct);
        return result;
    }

    private async Task<WalletTransaction> MoveWalletAsync(string userId, decimal amount, string reference, string description, bool credit, CancellationToken ct)
    {
        ValidateAmount(amount);
        if (string.IsNullOrWhiteSpace(reference) || reference.Length > 96) throw new ArgumentException("A unique ledger reference is required.");
        return await InTransactionAsync(async () =>
        {
            var prior = db.WalletTransactions.Local.FirstOrDefault(x => x.Reference == reference)
                ?? await db.WalletTransactions.SingleOrDefaultAsync(x => x.Reference == reference, ct);
            if (prior != null)
            {
                if (prior.UserId != userId || prior.AmountVnd != amount || prior.Type != (credit ? "credit" : "debit"))
                    throw new InvalidOperationException("The idempotency reference conflicts with a different wallet operation.");
                return prior;
            }
            var wallet = await GetOrCreateWalletAsync(userId, ct);
            await ReloadIfPersistedAsync(wallet, ct);
            if (!credit && wallet.BalanceVnd < amount) throw new InvalidOperationException("Insufficient wallet balance.");
            wallet.BalanceVnd += credit ? amount : -amount;
            if (credit) wallet.TotalDepositedVnd += amount; else wallet.TotalSpentVnd += amount;
            wallet.UpdatedAt = DateTimeOffset.UtcNow;
            var entry = new WalletTransaction { WalletId = wallet.Id, UserId = userId, Type = credit ? "credit" : "debit", AmountVnd = amount, BalanceAfterVnd = wallet.BalanceVnd, Reference = reference, Description = description, CreatedAt = wallet.UpdatedAt };
            db.WalletTransactions.Add(entry);
            return entry;
        }, ct);
    }

    public async Task<SubscriptionPurchase> BuyWithWalletAsync(string userId, string planId, string idempotencyKey, CancellationToken ct)
    {
        ValidateIdempotencyKey(idempotencyKey);
        return await InTransactionAsync(async () =>
        {
            var hash = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes($"{userId}:{idempotencyKey}")))[..32].ToLowerInvariant();
            var refId = $"wsub_{hash}";
            var existing = await db.SubscriptionPurchases.SingleOrDefaultAsync(x => x.PaymentOrderId == refId, ct);
            if (existing != null)
            {
                if (existing.UserId != userId || existing.PlanId != planId)
                    throw new InvalidOperationException("The idempotency key was already used for a different request.");
                return existing;
            }
            var plan = await db.SubscriptionPlans.SingleOrDefaultAsync(x => x.Id == planId && x.IsActive && x.Id != "free", ct)
                ?? throw new KeyNotFoundException("Package unavailable.");
            if (plan.PriceVndMonthly <= 0) throw new InvalidOperationException("Package has no configured price.");
            if (await HasActiveSubscriptionAsync(userId, ct)) throw new InvalidOperationException("An active subscription exists. Renewal or plan changes require an explicit policy.");
            var wallet = await GetOrCreateWalletAsync(userId, ct);
            await ReloadIfPersistedAsync(wallet, ct);
            if (wallet.BalanceVnd < plan.PriceVndMonthly) throw new InvalidOperationException("Insufficient wallet balance.");
            var now = DateTimeOffset.UtcNow;
            var purchaseId = $"purchase_{Guid.NewGuid():N}";
            wallet.BalanceVnd -= plan.PriceVndMonthly;
            wallet.TotalSpentVnd += plan.PriceVndMonthly;
            wallet.UpdatedAt = now;
            db.WalletTransactions.Add(new WalletTransaction
            {
                WalletId = wallet.Id, UserId = userId, Type = "debit", AmountVnd = plan.PriceVndMonthly,
                BalanceAfterVnd = wallet.BalanceVnd, Reference = refId, Description = $"Subscription {plan.Id}", CreatedAt = now
            });
            return ActivateSubscription(userId, plan, purchaseId, refId, "wallet", now);
        }, ct);
    }

    public async Task<PaymentOrder> ReportTransferAsync(string userId, string id, CancellationToken ct) =>
        await InTransactionAsync(async () =>
        {
            var order = await db.PaymentOrders.SingleOrDefaultAsync(x => x.Id == id && x.UserId == userId, ct)
                ?? throw new KeyNotFoundException();
            EvaluateExpiry(order);
            if (order.Status == "awaiting_verification") return order;
            if (order.Status != "pending_payment") throw new InvalidOperationException("This order cannot be reported.");
            order.Status = "awaiting_verification";
            return order;
        }, ct);

    public async Task<PaymentOrder> CancelAsync(string userId, string id, CancellationToken ct) =>
        await InTransactionAsync(async () =>
        {
            var order = await db.PaymentOrders.SingleOrDefaultAsync(x => x.Id == id && x.UserId == userId, ct)
                ?? throw new KeyNotFoundException();
            EvaluateExpiry(order);
            if (order.Status == "cancelled") return order;
            if (order.Status != "pending_payment") throw new InvalidOperationException("This order cannot be cancelled.");
            order.Status = "cancelled";
            return order;
        }, ct);

    public async Task<object?> CurrentSubscriptionAsync(string userId, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var subscription = await StudentSubscriptionEntitlement.Current(db, userId, now).AsNoTracking().FirstOrDefaultAsync(ct);
        var plan = await StudentSubscriptionEntitlement.GetPlanAsync(db, subscription?.PlanId, ct);
        var dayStart = new DateTimeOffset(now.UtcDateTime.Date, TimeSpan.Zero);
        var used = await StudentSubscriptionEntitlement.CountedUsage(db.AiUsageLogs)
            .CountAsync(x => x.UserId == userId && x.CreatedAt >= dayStart, ct);
        return new { plan, subscription, used, remainingAiRequests = Math.Max(0, plan.DailyAiRequestLimit - used) };
    }

    public async Task<PaymentOrder> ReviewAsync(string adminId, string id, bool confirm, string? bankReference, decimal? receivedAmount, string? note, CancellationToken ct) =>
        await InTransactionAsync(async () =>
        {
            var order = await db.PaymentOrders.SingleOrDefaultAsync(x => x.Id == id, ct)
                ?? throw new KeyNotFoundException();
            if (order.Status == (confirm ? "confirmed" : "rejected"))
            {
                if (confirm && !string.Equals(order.BankTransactionReference, bankReference is null ? null : NormalizeReference(bankReference), StringComparison.Ordinal))
                    throw new InvalidOperationException("This payment was already confirmed with a different bank reference.");
                return order;
            }
            EvaluateExpiry(order);
            if (order.Status != "awaiting_verification") throw new InvalidOperationException("Only reported transfers can be reviewed.");
            if (confirm && string.IsNullOrWhiteSpace(bankReference)) throw new ArgumentException("A bank transaction reference is required.");
            if (confirm && receivedAmount != order.AmountVnd) throw new ArgumentException("Received amount must exactly match the order amount. Record mismatches through late-transfer reconciliation.");
            var now = DateTimeOffset.UtcNow;
            if (confirm)
            {
                var normalizedReference = NormalizeReference(bankReference!);
                if (await db.PaymentOrders.AnyAsync(x => x.Id != order.Id && x.BankTransactionReference == normalizedReference, ct))
                    throw new InvalidOperationException("Bank transaction reference has already been used.");
                order.BankTransactionReference = normalizedReference;
                if (order.Purpose == "wallet_topup")
                {
                    var wallet = await GetOrCreateWalletAsync(order.UserId, ct);
                    await ReloadIfPersistedAsync(wallet, ct);
                    wallet.BalanceVnd += order.AmountVnd;
                    wallet.TotalDepositedVnd += order.AmountVnd;
                    wallet.UpdatedAt = now;
                    db.WalletTransactions.Add(new WalletTransaction
                    {
                        WalletId = wallet.Id, UserId = wallet.UserId, Type = "credit", AmountVnd = order.AmountVnd,
                        BalanceAfterVnd = wallet.BalanceVnd, Reference = order.Id, Description = "Verified VietQR wallet top-up", CreatedAt = now
                    });
                }
                else if (order.Purpose == "subscription")
                {
                    var plan = await db.SubscriptionPlans.SingleOrDefaultAsync(x => x.Id == order.PlanIdSnapshot, ct)
                        ?? throw new InvalidOperationException("Purchased package is no longer available for activation.");
                    if (await HasActiveSubscriptionAsync(order.UserId, ct))
                        throw new InvalidOperationException("An active subscription exists. Admin reconciliation is required before activation.");
                    if (await db.SubscriptionPurchases.AnyAsync(x => x.PaymentOrderId == order.Id, ct))
                        throw new InvalidOperationException("Subscription purchase already exists.");
                    var purchaseId = $"purchase_{Guid.NewGuid():N}";
                    ActivateSubscription(order.UserId, plan, purchaseId, order.Id, "vietqr", now, order.AmountVnd, order.DurationDaysSnapshot ?? 30, order.BenefitsJsonSnapshot);
                }
                order.Status = "confirmed";
            }
            else order.Status = "rejected";
            order.ReviewedBy = adminId; order.ReviewedAt = now; order.ReviewNote = note;
            db.FinancialAuditLogs.Add(new FinancialAuditLog { ActorId = adminId, Action = confirm ? "payment.confirm" : "payment.reject", EntityId = id, Detail = note, CreatedAt = now });
            return order;
        }, ct);

    public async Task<PaymentOrder> RecordLateTransferAsync(string adminId, string id, string bankReference, decimal amount, string evidence, CancellationToken ct) =>
        await InTransactionAsync(async () =>
        {
            var order = await db.PaymentOrders.SingleOrDefaultAsync(x => x.Id == id, ct) ?? throw new KeyNotFoundException();
            if (order.Status is not ("expired" or "cancelled")) throw new InvalidOperationException("Only expired or cancelled orders use late reconciliation.");
            ValidateAmount(amount);
            if (string.IsNullOrWhiteSpace(evidence) || evidence.Length > 1000) throw new ArgumentException("Transfer evidence is required.");
            if (!string.IsNullOrWhiteSpace(order.LateTransferReference)) throw new InvalidOperationException("Late transfer evidence already exists.");
            order.LateTransferReference = NormalizeReference(bankReference);
            if (await db.PaymentOrders.AnyAsync(x => x.Id != order.Id && x.BankTransactionReference == order.LateTransferReference, ct))
                throw new InvalidOperationException("Bank transaction reference has already been used.");
            order.BankTransactionReference = order.LateTransferReference;
            order.LateTransferAmountVnd = amount;
            order.LateTransferEvidence = evidence.Trim();
            order.LateTransferResolution = "reconciliation_required";
            order.LateTransferResolvedBy = adminId;
            order.LateTransferRecordedAt = DateTimeOffset.UtcNow;
            db.FinancialAuditLogs.Add(new FinancialAuditLog { ActorId = adminId, Action = "payment.late_transfer.record", EntityId = id, CreatedAt = order.LateTransferRecordedAt.Value });
            return order;
        }, ct);

    public async Task<PaymentOrder> ResolveLateTransferAsync(string adminId, string id, string resolution, string note, CancellationToken ct) =>
        await InTransactionAsync(async () =>
        {
            var order = await db.PaymentOrders.SingleOrDefaultAsync(x => x.Id == id, ct) ?? throw new KeyNotFoundException();
            if (order.LateTransferResolution != "reconciliation_required" || order.LateTransferReference == null)
                throw new InvalidOperationException("Order has no unresolved late transfer.");
            if (resolution is not ("activate_subscription" or "credit_wallet" or "manual_refund_required" or "reject"))
                throw new ArgumentException("Unsupported late transfer resolution.");
            var now = DateTimeOffset.UtcNow;
            var amount = order.LateTransferAmountVnd!.Value;
            if (resolution == "credit_wallet")
            {
                if (order.Purpose == "subscription")
                    throw new InvalidOperationException("Late subscription transfer requires an explicit subscription decision. No wallet credit was made.");
                if (amount != order.AmountVnd)
                    throw new InvalidOperationException("Transfer amount differs from the order amount. Resolve as manual_refund_required or reject.");
                var wallet = await GetOrCreateWalletAsync(order.UserId, ct);
                await ReloadIfPersistedAsync(wallet, ct);
                wallet.BalanceVnd += amount;
                wallet.TotalDepositedVnd += amount;
                wallet.UpdatedAt = now;
                db.WalletTransactions.Add(new WalletTransaction { WalletId = wallet.Id, UserId = wallet.UserId, Type = "credit", AmountVnd = amount, BalanceAfterVnd = wallet.BalanceVnd, Reference = $"late:{order.Id}", Description = "Admin-approved late transfer", CreatedAt = now });
                order.Status = "confirmed";
            }
            if (resolution == "activate_subscription")
            {
                if (order.Purpose != "subscription" || amount != order.AmountVnd)
                    throw new InvalidOperationException("Only an exact-amount late subscription payment can activate.");
                if (await HasActiveSubscriptionAsync(order.UserId, ct))
                    throw new InvalidOperationException("An active subscription exists. Keep the transfer under manual reconciliation.");
                var plan = await db.SubscriptionPlans.SingleOrDefaultAsync(x => x.Id == order.PlanIdSnapshot, ct)
                    ?? throw new InvalidOperationException("Snapshotted subscription package is unavailable.");
                if (await db.SubscriptionPurchases.AnyAsync(x => x.PaymentOrderId == order.Id, ct))
                    throw new InvalidOperationException("Subscription purchase already exists.");
                var purchaseId = $"purchase_{Guid.NewGuid():N}";
                ActivateSubscription(order.UserId, plan, purchaseId, order.Id, "vietqr_late", now, order.AmountVnd, order.DurationDaysSnapshot ?? 30, order.BenefitsJsonSnapshot);
                order.Status = "confirmed";
            }
            order.LateTransferResolution = resolution;
            order.LateTransferResolvedBy = adminId;
            order.LateTransferResolvedAt = now;
            order.ReviewNote = note;
            db.FinancialAuditLogs.Add(new FinancialAuditLog { ActorId = adminId, Action = $"payment.late_transfer.{resolution}", EntityId = id, Detail = note, CreatedAt = now });
            return order;
        }, ct);

    public async Task<int> ExpirePendingOrdersAsync(CancellationToken ct) =>
        await InTransactionAsync(async () =>
        {
            var now = DateTimeOffset.UtcNow;
            var expiredIds = await db.PaymentOrders.AsNoTracking()
                .Where(x => x.Status == "pending_payment" && x.ExpiresAt <= now)
                .OrderBy(x => x.ExpiresAt).Select(x => x.Id).Take(100).ToListAsync(ct);
            if (expiredIds.Count == 0) return 0;
            if (!db.Database.IsRelational())
            {
                var candidates = await db.PaymentOrders.Where(x => expiredIds.Contains(x.Id) && x.Status == "pending_payment" && x.ExpiresAt <= now).ToListAsync(ct);
                foreach (var candidate in candidates) candidate.Status = "expired";
                return candidates.Count;
            }
            return await db.PaymentOrders.Where(x => expiredIds.Contains(x.Id) && x.Status == "pending_payment" && x.ExpiresAt <= now)
                .ExecuteUpdateAsync(update => update.SetProperty(x => x.Status, "expired"), ct);
        }, ct);

    private async Task<bool> HasActiveSubscriptionAsync(string userId, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        return await db.UserSubscriptions.AnyAsync(x => x.UserId == userId && x.Status == "active" && x.StartsAt <= now && (x.ExpiresAt == null || x.ExpiresAt > now), ct);
    }

    private SubscriptionPurchase ActivateSubscription(string userId, SubscriptionPlan plan, string purchaseId, string orderRef, string method, DateTimeOffset now, decimal? amount = null, int durationDays = 30, string? benefitsJson = null)
    {
        var benefits = benefitsJson ?? plan.BenefitsJson;
        var subscriptionId = $"sub_{Guid.NewGuid():N}";
        var purchase = new SubscriptionPurchase
        {
            Id = purchaseId, UserId = userId, PlanId = plan.Id, PaymentOrderId = orderRef, PaymentMethod = method,
            AmountVnd = amount ?? plan.PriceVndMonthly, DurationDays = durationDays, BenefitsJson = benefits,
            SubscriptionId = subscriptionId, PurchasedAt = now
        };
        db.SubscriptionPurchases.Add(purchase);
        db.UserSubscriptions.Add(new UserSubscription
        {
            Id = subscriptionId, UserId = userId, PlanId = plan.Id, StartsAt = now,
            ExpiresAt = now.AddDays(durationDays), Status = "active", PurchaseId = purchase.Id, BenefitsSnapshotJson = benefits
        });
        db.SubscriptionHistories.Add(new SubscriptionHistory { UserId = userId, FromPlanId = "free", ToPlanId = plan.Id, ActorId = "payment", Action = "purchase", CreatedAt = now });
        db.FinancialAuditLogs.Add(new FinancialAuditLog { ActorId = method == "wallet" ? userId : "payment", Action = "subscription.purchase", EntityId = purchase.Id, CreatedAt = now });
        return purchase;
    }

    private PaymentOrder NewOrder(string userId, string idempotencyKey, string purpose, decimal amount, BankAccountConfig bank, DateTimeOffset now) =>
        new()
        {
            Id = $"pay_{Guid.NewGuid():N}", UserId = userId, Purpose = purpose, AmountVnd = amount, IdempotencyKey = idempotencyKey,
            TransferReference = NewTransferReference(), Status = "pending_payment",
            ExpiresAt = now.AddMinutes(30), CreatedAt = now, BankBinSnapshot = bank.BankBin,
            AccountNumberSnapshot = bank.AccountNumber, AccountHolderSnapshot = bank.AccountHolder
        };

    private static string NewTransferReference() => $"SEVQRST{Guid.NewGuid():N}"[..23].ToUpperInvariant();

    private void EvaluateExpiry(PaymentOrder order)
    {
        if (order.Status == "pending_payment" && order.ExpiresAt <= DateTimeOffset.UtcNow) order.Status = "expired";
    }

    private static string NormalizeReference(string value)
    {
        var normalized = new string(value.Trim().Where(char.IsLetterOrDigit).Select(char.ToUpperInvariant).ToArray());
        if (normalized.Length is < 3 or > 128) throw new ArgumentException("Bank transaction reference must contain 3 to 128 letters or digits.");
        return normalized;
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

    public async Task<(string Outcome, string? OrderId)> ProcessSePayV2Async(
        SePayV2Transaction transaction, Guid expectedBankAccountId, string expectedAccountNumber, CancellationToken ct)
    {
        return await InTransactionAsync<(string Outcome, string? OrderId)>(async () =>
        {
            var now = DateTimeOffset.UtcNow;
            if (string.IsNullOrWhiteSpace(expectedAccountNumber))
                throw new InvalidOperationException("SePay expected destination account is required before polling settlement.");
            if (transaction.Id == Guid.Empty)
                return ("invalid_transaction", null);
            var bankTxRef = $"SEPAYV2-{transaction.Id:D}";
            if (transaction.AmountIn < 1 || transaction.AmountIn != decimal.Truncate(transaction.AmountIn))
            {
                db.FinancialAuditLogs.Add(new FinancialAuditLog
                {
                    ActorId = "sepay_polling", Action = "payment.polling.invalid_transaction",
                    EntityId = bankTxRef, Detail = "Invalid incoming VND amount.", CreatedAt = now
                });
                return ("invalid_transaction", null);
            }
            if (transaction.BankAccountId != expectedBankAccountId ||
                !string.Equals(transaction.AccountNumber?.Trim(), expectedAccountNumber.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                db.FinancialAuditLogs.Add(new FinancialAuditLog
                {
                    ActorId = "sepay_polling",
                    Action = "payment.polling.account_mismatch",
                    EntityId = bankTxRef,
                    Detail = $"bank_account_id_match={transaction.BankAccountId == expectedBankAccountId};amount={transaction.AmountIn}",
                    CreatedAt = now
                });
                return ("account_mismatch", null);
            }
            if (!string.Equals(transaction.TransferType, "in", StringComparison.OrdinalIgnoreCase))
                return ("ignored_non_incoming", null);
            if (!transaction.TryValidate(expectedBankAccountId, expectedAccountNumber, out var occurredAt))
            {
                db.FinancialAuditLogs.Add(new FinancialAuditLog
                {
                    ActorId = "sepay_polling", Action = "payment.polling.invalid_transaction",
                    EntityId = bankTxRef, Detail = "Required SePay transaction fields or timestamp were invalid.", CreatedAt = now
                });
                return ("invalid_transaction", null);
            }

            var alreadyProcessed = await db.PaymentOrders.SingleOrDefaultAsync(x => x.BankTransactionReference == bankTxRef, ct);
            if (alreadyProcessed is not null)
                return ("duplicate_ignored", alreadyProcessed.Id);

            var transferRef = SePayTransferReference.Extract(transaction.Content, transaction.Code);
            var legacyTransferRef = transferRef?.StartsWith("SEVQRST", StringComparison.Ordinal) == true
                ? transferRef[5..] : null;
            List<PaymentOrder> matchingOrders = transferRef is null
                ? []
                : await db.PaymentOrders.Where(x => x.TransferReference == transferRef ||
                    (legacyTransferRef != null && x.TransferReference == legacyTransferRef)).Take(2).ToListAsync(ct);
            var order = matchingOrders.Count == 1 ? matchingOrders[0] : null;
            if (order is null)
            {
                db.FinancialAuditLogs.Add(new FinancialAuditLog
                {
                    ActorId = "sepay_polling",
                    Action = matchingOrders.Count > 1 ? "payment.polling.ambiguous_order" : "payment.polling.unmatched",
                    EntityId = bankTxRef,
                    Detail = $"ref={transferRef ?? "none"};amount={transaction.AmountIn}",
                    CreatedAt = now
                });
                return ("unmatched_order", null);
            }

            if (!string.Equals(order.AccountNumberSnapshot?.Trim(), expectedAccountNumber.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                order.LateTransferReference ??= bankTxRef;
                order.LateTransferAmountVnd ??= transaction.AmountIn;
                order.LateTransferEvidence ??= $"SePay receiving account mismatch: transaction={transaction.AccountNumber}; expected={expectedAccountNumber}";
                order.LateTransferResolution ??= "reconciliation_required";
                order.LateTransferRecordedAt ??= now;
                db.FinancialAuditLogs.Add(new FinancialAuditLog
                {
                    ActorId = "sepay_polling", Action = "payment.polling.order_account_mismatch",
                    EntityId = order.Id, Detail = $"tx={bankTxRef};amount={transaction.AmountIn}", CreatedAt = now
                });
                return ("order_account_mismatch", null);
            }

            if (order.PaymentSnapshot == "{\"mode\":\"demo\"}")
                throw new InvalidOperationException("A simulated Demo order cannot be settled by a live provider.");

            EvaluateExpiry(order);
            if (order.Status == "confirmed")
            {
                db.FinancialAuditLogs.Add(new FinancialAuditLog
                {
                    ActorId = "sepay_polling", Action = "payment.polling.additional_transfer",
                    EntityId = order.Id, Detail = $"tx={bankTxRef};amount={transaction.AmountIn}", CreatedAt = now
                });
                return ("already_confirmed", order.Id);
            }

            if (occurredAt < order.CreatedAt)
            {
                db.FinancialAuditLogs.Add(new FinancialAuditLog
                {
                    ActorId = "sepay_polling", Action = "payment.polling.transfer_before_order",
                    EntityId = order.Id, Detail = $"tx={bankTxRef};occurred={occurredAt:O}", CreatedAt = now
                });
                return ("transfer_before_order", order.Id);
            }
            if (occurredAt > now)
                return ("transfer_time_in_future", order.Id);
            if (occurredAt > order.ExpiresAt &&
                order.Status is "pending_payment" or "awaiting_verification")
                order.Status = "expired";
            var timelyExpired = occurredAt >= order.CreatedAt && occurredAt <= order.ExpiresAt && order.Status == "expired";

            if (!timelyExpired && order.Status is "expired" or "cancelled")
            {
                if (string.IsNullOrWhiteSpace(order.LateTransferReference))
                {
                    order.LateTransferReference = bankTxRef;
                    order.BankTransactionReference = bankTxRef;
                    order.LateTransferAmountVnd = transaction.AmountIn;
                    order.LateTransferEvidence = $"SePay {transaction.BankBrandName ?? "bank"} ref={transaction.ReferenceNumber ?? bankTxRef}";
                    order.LateTransferResolution = "reconciliation_required";
                    order.LateTransferRecordedAt = now;
                }
                db.FinancialAuditLogs.Add(new FinancialAuditLog
                {
                    ActorId = "sepay_polling",
                    Action = "payment.polling.late_transfer",
                    EntityId = order.Id,
                    Detail = $"tx={bankTxRef};amount={transaction.AmountIn};status={order.Status}",
                    CreatedAt = now
                });
                return ("late_transfer_recorded", order.Id);
            }

            if (!timelyExpired && order.Status is not ("pending_payment" or "awaiting_verification"))
                return ("ignored_terminal_status", order.Id);

            if (transaction.AmountIn != order.AmountVnd)
            {
                order.BankTransactionReference = bankTxRef;
                order.LateTransferReference ??= bankTxRef;
                order.LateTransferAmountVnd ??= transaction.AmountIn;
                order.LateTransferEvidence ??= $"SePay amount mismatch: expected={order.AmountVnd}, received={transaction.AmountIn}";
                order.LateTransferResolution ??= "reconciliation_required";
                order.LateTransferRecordedAt ??= now;
                db.FinancialAuditLogs.Add(new FinancialAuditLog
                {
                    ActorId = "sepay_polling",
                    Action = "payment.polling.amount_mismatch",
                    EntityId = order.Id,
                    Detail = $"expected={order.AmountVnd};received={transaction.AmountIn};tx={bankTxRef}",
                    CreatedAt = now
                });
                return ("amount_mismatch", order.Id);
            }

            order.BankTransactionReference = bankTxRef;
            order.Status = "confirmed";
            order.ReviewedBy = "sepay_polling";
            order.ReviewedAt = now;
            order.ReviewNote = $"Verified via SePay polling ({transaction.BankBrandName ?? "bank"})";

            if (order.Purpose == "wallet_topup")
            {
                var wallet = await GetOrCreateWalletAsync(order.UserId, ct);
                await ReloadIfPersistedAsync(wallet, ct);
                wallet.BalanceVnd += order.AmountVnd;
                wallet.TotalDepositedVnd += order.AmountVnd;
                wallet.UpdatedAt = now;
                db.WalletTransactions.Add(new WalletTransaction
                {
                    WalletId = wallet.Id,
                    UserId = wallet.UserId,
                    Type = "credit",
                    AmountVnd = order.AmountVnd,
                    BalanceAfterVnd = wallet.BalanceVnd,
                    Reference = order.Id,
                    Description = $"Nạp ví qua SePay ({transaction.BankBrandName ?? "bank"})",
                    CreatedAt = now
                });
            }
            else if (order.Purpose == "subscription")
            {
                var plan = await db.SubscriptionPlans.SingleOrDefaultAsync(x => x.Id == order.PlanIdSnapshot, ct)
                    ?? throw new InvalidOperationException("Purchased package is no longer available.");
                if (await HasActiveSubscriptionAsync(order.UserId, ct))
                    throw new InvalidOperationException("Active subscription exists; requires manual reconciliation.");
                if (!await db.SubscriptionPurchases.AnyAsync(x => x.PaymentOrderId == order.Id, ct))
                {
                    ActivateSubscription(order.UserId, plan, $"purchase_{Guid.NewGuid():N}", order.Id, "sepay", now, order.AmountVnd, order.DurationDaysSnapshot ?? 30, order.BenefitsJsonSnapshot);
                }
            }

            db.FinancialAuditLogs.Add(new FinancialAuditLog
            {
                ActorId = "sepay_polling",
                Action = "payment.polling.sepay_confirmed",
                EntityId = order.Id,
                Detail = $"tx={bankTxRef};amount={order.AmountVnd}",
                CreatedAt = now
            });
            return ("confirmed", order.Id);
        }, ct);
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
        if (!db.Database.IsRelational())
        {
            db.ChangeTracker.Clear();
            var result = await action();
            await db.SaveChangesAsync(ct);
            return result;
        }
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
