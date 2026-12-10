namespace StudyAI.Models;

public sealed class Wallet
{
    public string Id { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public decimal BalanceVnd { get; set; }
    public decimal TotalDepositedVnd { get; set; }
    public decimal TotalSpentVnd { get; set; }
    public byte[] RowVersion { get; set; } = [];
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class WalletTransaction
{
    public long Id { get; set; }
    public string WalletId { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public decimal AmountVnd { get; set; }
    public decimal BalanceAfterVnd { get; set; }
    public string Reference { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

public sealed class PaymentOrder
{
    public string Id { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public string Purpose { get; set; } = "wallet_topup";
    public string IdempotencyKey { get; set; } = string.Empty;
    public decimal AmountVnd { get; set; }
    public string? PlanIdSnapshot { get; set; }
    public int? DurationDaysSnapshot { get; set; }
    public string? BenefitsJsonSnapshot { get; set; }
    public string? PaymentSnapshot { get; set; }
    public string BankBinSnapshot { get; set; } = string.Empty;
    public string AccountNumberSnapshot { get; set; } = string.Empty;
    public string AccountHolderSnapshot { get; set; } = string.Empty;
    public string TransferReference { get; set; } = string.Empty;
    public string Status { get; set; } = "pending_payment";
    public string? BankTransactionReference { get; set; }
    public string? ReviewNote { get; set; }
    public string? ReviewedBy { get; set; }
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? ReviewedAt { get; set; }
    public byte[] RowVersion { get; set; } = [];
    public string? LateTransferReference { get; set; }
    public decimal? LateTransferAmountVnd { get; set; }
    public string? LateTransferEvidence { get; set; }
    public string? LateTransferResolution { get; set; }
    public string? LateTransferResolvedBy { get; set; }
    public DateTimeOffset? LateTransferRecordedAt { get; set; }
    public DateTimeOffset? LateTransferResolvedAt { get; set; }
}

public sealed class SubscriptionPurchase
{
    public string Id { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public string PlanId { get; set; } = string.Empty;
    public string PaymentOrderId { get; set; } = string.Empty;
    public string PaymentMethod { get; set; } = string.Empty;
    public decimal AmountVnd { get; set; }
    public int DurationDays { get; set; }
    public string BenefitsJson { get; set; } = "[]";
    public string SubscriptionId { get; set; } = string.Empty;
    public DateTimeOffset PurchasedAt { get; set; }
}

public sealed class BankAccountConfig
{
    public int Id { get; set; }
    public string BankBin { get; set; } = string.Empty;
    public string AccountNumber { get; set; } = string.Empty;
    public string AccountHolder { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class FinancialAuditLog
{
    public long Id { get; set; }
    public string ActorId { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string EntityId { get; set; } = string.Empty;
    public string? Detail { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

/// <summary>Student enrollment and immutable tuition snapshot. Tuition remains held until settlement or refund.</summary>
public sealed class CourseEnrollment
{
    public long Id { get; set; }
    public string CourseId { get; set; } = string.Empty;
    public string StudentId { get; set; } = string.Empty;
    public string TeacherId { get; set; } = string.Empty;
    public decimal TuitionVnd { get; set; }
    public string Status { get; set; } = "active"; // active | settled | refunded
    public DateTimeOffset EnrolledAt { get; set; }
    public DateTimeOffset? ResolvedAt { get; set; }
}

/// <summary>Withdrawal request reserves funds until a payout has a definitive outcome.</summary>
public sealed class WalletWithdrawal
{
    public string Id { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public decimal AmountVnd { get; set; }
    public string BankName { get; set; } = string.Empty;
    public string AccountNumber { get; set; } = string.Empty;
    public string AccountHolder { get; set; } = string.Empty;
    public string Status { get; set; } = "processing"; // processing | succeeded | failed | unknown
    public string IdempotencyKey { get; set; } = string.Empty;
    public string ProviderReference { get; set; } = string.Empty;
    public string? ResolutionNote { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? ResolvedAt { get; set; }
}
