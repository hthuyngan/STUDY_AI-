using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Models;

namespace StudyAI.Features.Student;

public interface ISubscriptionsService
{
    Task<List<SubscriptionPlan>> GetActivePlansAsync(CancellationToken ct);
    Task<SubscriptionPlan?> GetActivePlanAsync(string id, CancellationToken ct);
    Task<object> GetPurchasesAsync(string userId, int page, int pageSize, CancellationToken ct);
    Task<object> GetMeAsync(string userId, int page, int pageSize, CancellationToken ct);
    Task<IActionResult> RequestPlanAsync(string userId, string planId, CancellationToken ct);
    Task<object> GetAdminOverviewAsync(int page, int pageSize, CancellationToken ct);
    Task<IActionResult> CreatePlanAsync(SubscriptionsController.PlanCreate body, CancellationToken ct);
    Task<IActionResult> UpdatePlanAsync(string id, SubscriptionsController.PlanUpdate body, CancellationToken ct);
    Task<IActionResult> ReviewRequestAsync(string actorId, string id, SubscriptionsController.ReviewRequest body, CancellationToken ct);
    Task<IActionResult> ChangeSubscriptionAsync(string actorId, string userId, SubscriptionsController.LifecycleRequest body, CancellationToken ct);
}

public sealed class SubscriptionsService(StudyAIDbContext db) : ISubscriptionsService
{
    public Task<List<SubscriptionPlan>> GetActivePlansAsync(CancellationToken ct) =>
        db.SubscriptionPlans.AsNoTracking().Where(p => p.IsActive).OrderBy(p => p.PriceVndMonthly).ToListAsync(ct);

    public Task<SubscriptionPlan?> GetActivePlanAsync(string id, CancellationToken ct) =>
        db.SubscriptionPlans.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id && x.IsActive, ct);

    public async Task<object> GetPurchasesAsync(string userId, int page, int pageSize, CancellationToken ct)
    {
        page = Math.Max(1, page); pageSize = Math.Clamp(pageSize, 1, 100);
        var query = db.SubscriptionPurchases.AsNoTracking().Where(x => x.UserId == userId);
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(x => x.PurchasedAt).ThenByDescending(x => x.Id)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return new { items, page, pageSize, total, totalPages = (int)Math.Ceiling(total / (double)pageSize) };
    }

    public async Task<object> GetMeAsync(string userId, int page, int pageSize, CancellationToken ct)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var now = DateTimeOffset.UtcNow;
        var subscription = await StudentSubscriptionEntitlement.Current(db, userId, now).FirstOrDefaultAsync(ct);
        var plan = await StudentSubscriptionEntitlement.GetPlanAsync(db, subscription?.PlanId, ct);
        var start = new DateTimeOffset(now.UtcDateTime.Date, TimeSpan.Zero);
        var used = await StudentSubscriptionEntitlement.CountedUsage(db.AiUsageLogs)
            .CountAsync(x => x.UserId == userId && x.CreatedAt >= start, ct);
        var requestsQuery = db.SubscriptionRequests.AsNoTracking().Where(x => x.UserId == userId);
        var requestsTotal = await requestsQuery.CountAsync(ct);
        var requests = await requestsQuery.OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        var historyQuery = db.SubscriptionHistories.AsNoTracking().Where(x => x.UserId == userId);
        var historyTotal = await historyQuery.CountAsync(ct);
        var history = await historyQuery
            .OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return new
        {
            plan,
            used,
            remaining = Math.Max(0, plan.DailyAiRequestLimit - used),
            subscription = plan.Id == subscription?.PlanId ? subscription : null,
            requests = new { items = requests, page, pageSize, total = requestsTotal, totalPages = (int)Math.Ceiling(requestsTotal / (double)pageSize) },
            history = new { items = history, page, pageSize, total = historyTotal, totalPages = (int)Math.Ceiling(historyTotal / (double)pageSize) }
        };
    }

    public Task<IActionResult> RequestPlanAsync(string userId, string planId, CancellationToken ct) => WriteAsync(async () =>
    {
        if (!await IsActivePlanAsync(planId, ct)) return new BadRequestObjectResult(new { detail = "Gói không hợp lệ hoặc đã ngừng hoạt động." });
        if (await db.SubscriptionRequests.AnyAsync(x => x.UserId == userId && x.Status == "pending", ct)) return new ConflictObjectResult(new { detail = "Bạn đã có yêu cầu đang chờ xử lý." });
        var entity = new SubscriptionRequest { Id = $"sreq_{Guid.NewGuid():N}", UserId = userId, PlanId = planId, CreatedAt = DateTimeOffset.UtcNow };
        db.SubscriptionRequests.Add(entity);
        return new OkObjectResult(entity);
    }, ct);

    public async Task<object> GetAdminOverviewAsync(int page, int pageSize, CancellationToken ct)
    {
        page = Math.Max(1, page); pageSize = Math.Clamp(pageSize, 1, 100);
        var now = DateTimeOffset.UtcNow;
        var dayStart = new DateTimeOffset(now.UtcDateTime.Date, TimeSpan.Zero);
        var plans = await db.SubscriptionPlans.AsNoTracking().OrderBy(x => x.PriceVndMonthly).ToListAsync(ct);
        var subscriptionQuery = db.UserSubscriptions.AsNoTracking();
        var subscriptionTotal = await subscriptionQuery.CountAsync(ct);
        var subscriptions = await subscriptionQuery.OrderByDescending(x => x.StartsAt).ThenByDescending(x => x.Id)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        var requestsQuery = db.SubscriptionRequests.AsNoTracking().Where(x => x.Status == "pending");
        var requestsTotal = await requestsQuery.CountAsync(ct);
        var requests = await requestsQuery.OrderBy(x => x.CreatedAt).ThenBy(x => x.Id)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        var activePaid = await db.UserSubscriptions.Where(s => s.Status == "active" && s.StartsAt <= now &&
                (s.ExpiresAt == null || s.ExpiresAt > now) &&
                db.SubscriptionPlans.Any(p => p.Id == s.PlanId && p.Id != "free" && p.IsActive))
            .Select(s => s.UserId).Distinct().CountAsync(ct);
        var historyQuery = db.SubscriptionHistories.AsNoTracking();
        var historyTotal = await historyQuery.CountAsync(ct);
        var history = await historyQuery.OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        var usageToday = await db.AiUsageLogs.CountAsync(x => x.CreatedAt >= dayStart && x.Status == "success", ct);
        return new { plans, subscriptions, subscriptionPage = page, subscriptionPageSize = pageSize, subscriptionTotal, subscriptionTotalPages = (int)Math.Ceiling(subscriptionTotal / (double)pageSize), requests, requestPage = page, requestPageSize = pageSize, requestsTotal, requestTotalPages = (int)Math.Ceiling(requestsTotal / (double)pageSize), history, historyPage = page, historyPageSize = pageSize, historyTotal, historyTotalPages = (int)Math.Ceiling(historyTotal / (double)pageSize), usageToday, activePaid };
    }

    public async Task<IActionResult> CreatePlanAsync(SubscriptionsController.PlanCreate body, CancellationToken ct)
    {
        var id = (body.Id ?? "").Trim().ToLowerInvariant();
        var name = (body.Name ?? "").Trim();
        if (string.IsNullOrWhiteSpace(id) || id.Length > 50 || !id.All(c => char.IsLetterOrDigit(c) || c == '_' || c == '-'))
            return new BadRequestObjectResult(new { detail = "Mã gói không hợp lệ." });
        if (string.IsNullOrWhiteSpace(name) || name.Length > 120)
            return new BadRequestObjectResult(new { detail = "Tên gói không hợp lệ." });
        if (body.PriceVndMonthly < 0 || body.DailyAiRequestLimit < 1 || body.DailyAiRequestLimit > 10000)
            return new BadRequestObjectResult(new { detail = "Giá hoặc quota ngoài phạm vi hợp lệ." });
        if (await db.SubscriptionPlans.AnyAsync(x => x.Id == id, ct))
            return new ConflictObjectResult(new { detail = $"Gói '{id}' đã tồn tại." });

        var plan = new SubscriptionPlan
        {
            Id = id,
            Name = name,
            PriceVndMonthly = body.PriceVndMonthly,
            DailyAiRequestLimit = body.DailyAiRequestLimit,
            BenefitsJson = JsonSerializer.Serialize(body.Benefits ?? []),
            IsActive = body.IsActive,
            UpdatedAt = DateTimeOffset.UtcNow
        };
        db.SubscriptionPlans.Add(plan);
        await db.SaveChangesAsync(ct);
        return new ObjectResult(plan) { StatusCode = 201 };
    }

    public async Task<IActionResult> UpdatePlanAsync(string id, SubscriptionsController.PlanUpdate body, CancellationToken ct)
    {
        var p = await db.SubscriptionPlans.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (p == null) return new NotFoundResult();
        if ((id == "free" && (!body.IsActive || body.PriceVndMonthly != 0)) || body.PriceVndMonthly < 0 || body.DailyAiRequestLimit < 1 || body.DailyAiRequestLimit > 10000)
            return new BadRequestObjectResult(new { detail = "Giá hoặc quota ngoài phạm vi hợp lệ." });
        if (body.Name != null)
        {
            var trimmedName = body.Name.Trim();
            if (string.IsNullOrWhiteSpace(trimmedName) || trimmedName.Length > 120)
                return new BadRequestObjectResult(new { detail = "Tên gói không hợp lệ." });
            p.Name = trimmedName;
        }
        p.PriceVndMonthly = body.PriceVndMonthly;
        p.DailyAiRequestLimit = body.DailyAiRequestLimit;
        p.BenefitsJson = JsonSerializer.Serialize(body.Benefits ?? []);
        p.IsActive = body.IsActive;
        p.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(ct);
        return new OkObjectResult(p);
    }

    public Task<IActionResult> ReviewRequestAsync(string actorId, string id, SubscriptionsController.ReviewRequest body, CancellationToken ct) => WriteAsync(async () =>
    {
        if (body.Note?.Length > 500) return new BadRequestObjectResult(new { detail = "Ghi chú vượt quá 500 ký tự." });
        var request = await db.SubscriptionRequests.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (request == null) return new NotFoundResult();
        if (request.Status != "pending")
            return request.Status == (body.Approve ? "approved" : "rejected") ? new OkObjectResult(request) : new ConflictResult();
        if (body.Approve)
        {
            if (!await IsActivePlanAsync(request.PlanId, ct) || !await IsLearnerAsync(request.UserId, ct))
                return new ConflictObjectResult(new { detail = "Học sinh hoặc gói không còn hợp lệ." });
            await ChangeAsync(actorId, request.UserId, "grant", request.PlanId, 30, null, ct);
        }
        request.Status = body.Approve ? "approved" : "rejected";
        request.ReviewedBy = actorId;
        request.ReviewedAt = DateTimeOffset.UtcNow;
        request.ReviewNote = body.Note;
        return new OkObjectResult(request);
    }, ct);

    public Task<IActionResult> ChangeSubscriptionAsync(string actorId, string userId, SubscriptionsController.LifecycleRequest body, CancellationToken ct) => WriteAsync(async () =>
    {
        if (body.Action is not ("grant" or "renew" or "cancel"))
            return new BadRequestObjectResult(new { detail = "Thao tác không hợp lệ." });
        if (body.Action != "cancel" && (body.Days is < 1 or > 366))
            return new BadRequestObjectResult(new { detail = "Thời hạn phải từ 1 đến 366 ngày." });
        if (!await IsLearnerAsync(userId, ct)) return new NotFoundResult();
        if (body.Action == "grant" && !await IsActivePlanAsync(body.PlanId, ct))
            return new BadRequestObjectResult(new { detail = "Gói không hợp lệ hoặc đã ngừng hoạt động." });

        var subscription = await ChangeAsync(actorId, userId, body.Action, body.PlanId, body.Days, body.RowVersion, ct);
        return subscription == null
            ? new ConflictObjectResult(new { detail = "Gói đã thay đổi hoặc không thể thực hiện thao tác. Hãy tải lại dữ liệu." })
            : new OkObjectResult(subscription);
    }, ct);

    private Task<bool> IsActivePlanAsync(string? planId, CancellationToken ct) =>
        db.SubscriptionPlans.AnyAsync(p => p.Id == planId && p.Id != "free" && p.IsActive, ct);

    private Task<bool> IsLearnerAsync(string userId, CancellationToken ct) =>
        db.Users.AnyAsync(u => u.Id == userId && u.Role == "learner" && !u.IsDeleted, ct);

    private async Task<UserSubscription?> ChangeAsync(
        string actorId, string userId, string action, string? planId, int days, byte[]? rowVersion, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var active = await db.UserSubscriptions.Where(x => x.UserId == userId && x.Status == "active")
            .OrderByDescending(x => x.StartsAt).ThenByDescending(x => x.Id).ToListAsync(ct);
        var current = active.FirstOrDefault(x => x.StartsAt <= now && (x.ExpiresAt == null || x.ExpiresAt > now));
        if (action != "grant" && (current?.RowVersion == null || rowVersion == null || !current.RowVersion.SequenceEqual(rowVersion)))
            return null;
        if (action == "grant" && current != null && current.PlanId == planId) return current;
        if (action == "renew" && (current?.ExpiresAt == null || !await IsActivePlanAsync(current.PlanId, ct)))
            return null;

        var fromPlan = current?.PlanId ?? "free";
        UserSubscription result;
        if (action == "renew")
        {
            result = current!;
            result.ExpiresAt = result.ExpiresAt!.Value.AddDays(days);
        }
        else
        {
            foreach (var previous in active)
                previous.Status = previous.ExpiresAt <= now ? "expired" : action == "cancel" ? "cancelled" : "replaced";

            if (action == "cancel")
            {
                result = current!;
            }
            else
            {
                result = new UserSubscription
                {
                    Id = $"sub_{Guid.NewGuid():N}",
                    UserId = userId,
                    PlanId = planId!,
                    StartsAt = now,
                    ExpiresAt = now.AddDays(days),
                    Status = "active"
                };
                db.UserSubscriptions.Add(result);
                if (current != null) action = "switch";
            }
        }

        db.SubscriptionHistories.Add(new SubscriptionHistory
        {
            UserId = userId,
            FromPlanId = fromPlan,
            ToPlanId = action == "cancel" ? "free" : result.PlanId,
            ActorId = actorId,
            Action = action,
            CreatedAt = now
        });
        return result;
    }

    private async Task<IActionResult> WriteAsync(Func<Task<IActionResult>> write, CancellationToken ct)
    {
        try
        {
            return await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
            {
                db.ChangeTracker.Clear();
                await using var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, ct);
                var response = await write();
                if (response is OkObjectResult)
                {
                    await db.SaveChangesAsync(ct);
                    await transaction.CommitAsync(ct);
                }
                return response;
            });
        }
        catch (DbUpdateConcurrencyException)
        {
            return new ConflictObjectResult(new { detail = "Dữ liệu vừa thay đổi. Hãy tải lại và thử lại." });
        }
    }
}
