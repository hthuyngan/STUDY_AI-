using Microsoft.EntityFrameworkCore;
using StudyAI.Models;

namespace StudyAI.Features.Student;

internal static class StudentSubscriptionEntitlement
{
    public static IQueryable<UserSubscription> Current(IApplicationDbContext db, string userId, DateTimeOffset now) =>
        db.UserSubscriptions.AsNoTracking()
            .Where(s => s.UserId == userId && s.Status == "active" && s.StartsAt <= now &&
                (s.ExpiresAt == null || s.ExpiresAt > now))
            .OrderByDescending(s => s.StartsAt).ThenByDescending(s => s.Id);

    public static Task<SubscriptionPlan> GetPlanAsync(IApplicationDbContext db, string? planId, CancellationToken ct) =>
        db.SubscriptionPlans.AsNoTracking()
            .Where(p => p.IsActive && (p.Id == planId || p.Id == "free"))
            .OrderByDescending(p => p.Id == planId)
            .FirstAsync(ct);

    public static IQueryable<AiUsageLog> CountedUsage(IQueryable<AiUsageLog> usage) =>
        usage.Where(l => l.Status == "success" || l.Status == "reserved");
}
