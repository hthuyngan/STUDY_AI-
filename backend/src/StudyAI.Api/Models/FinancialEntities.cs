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
