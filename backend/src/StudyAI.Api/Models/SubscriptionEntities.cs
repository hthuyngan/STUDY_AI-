namespace StudyAI.Models;

public sealed class SubscriptionPlan
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public long PriceVndMonthly { get; set; }
    public int DailyAiRequestLimit { get; set; }
    public string BenefitsJson { get; set; } = "[]";
    public bool IsActive { get; set; } = true;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class UserSubscription
{
    public string Id { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public string PlanId { get; set; } = "free";
    public DateTimeOffset StartsAt { get; set; }
    public DateTimeOffset? ExpiresAt { get; set; }
    public string Status { get; set; } = "active";
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();
    public string? PurchaseId { get; set; }
    public string? BenefitsSnapshotJson { get; set; }
}

public sealed class SubscriptionRequest
{
    public string Id { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public string PlanId { get; set; } = string.Empty;
    public string Status { get; set; } = "pending";
    public string? ReviewedBy { get; set; }
    public string? ReviewNote { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? ReviewedAt { get; set; }
}

public sealed class SubscriptionHistory
{
    public long Id { get; set; }
    public string UserId { get; set; } = string.Empty;
    public string? FromPlanId { get; set; }
    public string ToPlanId { get; set; } = string.Empty;
    public string ActorId { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public DateTimeOffset CreatedAt { get; set; }
}
