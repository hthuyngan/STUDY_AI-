using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using StudyAI.Data;
using StudyAI.Models;
using StudyAI.Features.Payments;

namespace StudyAI.Features.Student;

[ApiController, Route("api/v1/subscriptions"), Authorize]
public sealed class SubscriptionsController(StudyAIDbContext db, FinancialService financial) : ControllerBase
{
    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "";

    [HttpGet("plans")]
    public async Task<IActionResult> Plans(CancellationToken ct) => Ok(await db.SubscriptionPlans.AsNoTracking().Where(p => p.IsActive).OrderBy(p => p.PriceVndMonthly).ToListAsync(ct));

    [HttpGet("plans/{id}")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> Plan(string id, CancellationToken ct)
    {
        var plan = await db.SubscriptionPlans.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id && x.IsActive, ct);
        return plan == null ? NotFound() : Ok(plan);
    }

    [HttpGet("purchases")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> Purchases(CancellationToken ct) =>
        Ok(await db.SubscriptionPurchases.AsNoTracking().Where(x => x.UserId == UserId).OrderByDescending(x => x.PurchasedAt).Take(100).ToListAsync(ct));

    [HttpGet("entitlement")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> Entitlement(CancellationToken ct) => Ok(await financial.CurrentSubscriptionAsync(UserId, ct));

    [HttpGet("me")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> Me(CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(UserId)) return Unauthorized();
        var now = DateTimeOffset.UtcNow;
        var subscription = await StudentSubscriptionEntitlement.Current(db, UserId, now).FirstOrDefaultAsync(ct);
        var plan = await StudentSubscriptionEntitlement.GetPlanAsync(db, subscription?.PlanId, ct);
        var start = new DateTimeOffset(now.UtcDateTime.Date, TimeSpan.Zero);
        var used = await StudentSubscriptionEntitlement.CountedUsage(db.AiUsageLogs)
            .CountAsync(x => x.UserId == UserId && x.CreatedAt >= start, ct);
        var requests = await db.SubscriptionRequests.AsNoTracking().Where(x => x.UserId == UserId)
            .OrderByDescending(x => x.CreatedAt).Take(20).ToListAsync(ct);
        var history = await db.SubscriptionHistories.AsNoTracking().Where(x => x.UserId == UserId)
            .OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id).Take(50).ToListAsync(ct);
        return Ok(new
        {
            plan, used, remaining = Math.Max(0, plan.DailyAiRequestLimit - used),
            subscription = plan.Id == subscription?.PlanId ? subscription : null,
            requests, history
        });
    }

    [HttpPost("purchases/wallet")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> PurchaseWithWallet(PurchaseRequest body, CancellationToken ct)
    {
        if (!Request.Headers.TryGetValue("Idempotency-Key", out var key)) return BadRequest(new { detail = "Idempotency-Key header is required." });
        try { return Ok(await financial.BuyWithWalletAsync(UserId, body.PlanId, key.ToString(), ct)); }
        catch (KeyNotFoundException ex) { return NotFound(new { detail = ex.Message }); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    [HttpPost("requests")]
    [Authorize(Roles = "learner")]
    public Task<IActionResult> RequestPlan([FromBody] PlanRequest body, CancellationToken ct) => WriteAsync(async () =>
    {
        if (string.IsNullOrWhiteSpace(UserId)) return Unauthorized();
        if (!await IsActivePlanAsync(body.PlanId, ct)) return BadRequest(new { detail = "Gói không hợp lệ hoặc đã ngừng hoạt động." });
        if (await db.SubscriptionRequests.AnyAsync(x => x.UserId == UserId && x.Status == "pending", ct)) return Conflict(new { detail = "Bạn đã có yêu cầu đang chờ xử lý." });
        var entity = new SubscriptionRequest { Id = $"sreq_{Guid.NewGuid():N}", UserId = UserId, PlanId = body.PlanId, CreatedAt = DateTimeOffset.UtcNow };
        db.SubscriptionRequests.Add(entity);
        return Ok(entity);
    }, ct);

    [HttpGet("admin")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Admin(CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var dayStart = new DateTimeOffset(now.UtcDateTime.Date, TimeSpan.Zero);
        var plans = await db.SubscriptionPlans.AsNoTracking().OrderBy(x => x.PriceVndMonthly).ToListAsync(ct);
        var subscriptions = await db.UserSubscriptions.AsNoTracking()
            .OrderByDescending(x => x.StartsAt).ThenByDescending(x => x.Id).Take(500).ToListAsync(ct);
        var requests = await db.SubscriptionRequests.AsNoTracking().Where(x => x.Status == "pending")
            .OrderBy(x => x.CreatedAt).ToListAsync(ct);
        var activePaid = await db.UserSubscriptions.Where(s => s.Status == "active" && s.StartsAt <= now &&
                (s.ExpiresAt == null || s.ExpiresAt > now) &&
                db.SubscriptionPlans.Any(p => p.Id == s.PlanId && p.Id != "free" && p.IsActive))
            .Select(s => s.UserId).Distinct().CountAsync(ct);
        var history = await db.SubscriptionHistories.AsNoTracking().OrderByDescending(x => x.CreatedAt)
            .ThenByDescending(x => x.Id).Take(50).ToListAsync(ct);
        var usageToday = await db.AiUsageLogs.CountAsync(x => x.CreatedAt >= dayStart && x.Status == "success", ct);
        return Ok(new { plans, subscriptions, requests, history, usageToday, activePaid });
    }

    [HttpPut("admin/plans/{id}")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> UpdatePlan(string id, PlanUpdate body, CancellationToken ct)
    {
        var p = await db.SubscriptionPlans.FirstOrDefaultAsync(x => x.Id == id, ct); if (p == null) return NotFound();
        if ((id == "free" && (!body.IsActive || body.PriceVndMonthly != 0)) || body.PriceVndMonthly < 0 || body.DailyAiRequestLimit < 1 || body.DailyAiRequestLimit > 10000) return BadRequest(new { detail = "Giá hoặc quota ngoài phạm vi hợp lệ." });
        p.PriceVndMonthly = body.PriceVndMonthly; p.DailyAiRequestLimit = body.DailyAiRequestLimit; p.BenefitsJson = JsonSerializer.Serialize(body.Benefits ?? []); p.IsActive = body.IsActive; p.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(ct); return Ok(p);
    }

    [HttpPost("admin/requests/{id}/review")]
    [Authorize(Roles = "admin")]
    public Task<IActionResult> Review(string id, ReviewRequest body, CancellationToken ct) => WriteAsync(async () =>
    {
        if (body.Note?.Length > 500) return BadRequest(new { detail = "Ghi chú vượt quá 500 ký tự." });
        var request = await db.SubscriptionRequests.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (request == null) return NotFound();
        if (request.Status != "pending")
            return request.Status == (body.Approve ? "approved" : "rejected") ? Ok(request) : Conflict();
        if (body.Approve)
        {
            if (!await IsActivePlanAsync(request.PlanId, ct) || !await IsLearnerAsync(request.UserId, ct))
                return Conflict(new { detail = "Học sinh hoặc gói không còn hợp lệ." });
            await ChangeAsync(request.UserId, "grant", request.PlanId, 30, null, ct);
        }
        request.Status = body.Approve ? "approved" : "rejected";
        request.ReviewedBy = UserId;
        request.ReviewedAt = DateTimeOffset.UtcNow;
        request.ReviewNote = body.Note;
        return Ok(request);
    }, ct);

    [HttpPost("admin/users/{userId}/subscription")]
    [Authorize(Roles = "admin")]
    public Task<IActionResult> Change(string userId, LifecycleRequest body, CancellationToken ct) => WriteAsync(async () =>
    {
        if (body.Action is not ("grant" or "renew" or "cancel"))
            return BadRequest(new { detail = "Thao tác không hợp lệ." });
        if (body.Action != "cancel" && (body.Days is < 1 or > 366))
            return BadRequest(new { detail = "Thời hạn phải từ 1 đến 366 ngày." });
        if (!await IsLearnerAsync(userId, ct)) return NotFound();
        if (body.Action == "grant" && !await IsActivePlanAsync(body.PlanId, ct))
            return BadRequest(new { detail = "Gói không hợp lệ hoặc đã ngừng hoạt động." });

        var subscription = await ChangeAsync(userId, body.Action, body.PlanId, body.Days, body.RowVersion, ct);
        return subscription == null
            ? Conflict(new { detail = "Gói đã thay đổi hoặc không thể thực hiện thao tác. Hãy tải lại dữ liệu." })
            : Ok(subscription);
    }, ct);

    private Task<bool> IsActivePlanAsync(string? planId, CancellationToken ct) =>
        db.SubscriptionPlans.AnyAsync(p => p.Id == planId && p.Id != "free" && p.IsActive, ct);

    private Task<bool> IsLearnerAsync(string userId, CancellationToken ct) =>
        db.Users.AnyAsync(u => u.Id == userId && u.Role == "learner" && !u.IsDeleted, ct);

    private async Task<UserSubscription?> ChangeAsync(
        string userId, string action, string? planId, int days, byte[]? rowVersion, CancellationToken ct)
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
                    Id = $"sub_{Guid.NewGuid():N}", UserId = userId, PlanId = planId!,
                    StartsAt = now, ExpiresAt = now.AddDays(days), Status = "active"
                };
                db.UserSubscriptions.Add(result);
                if (current != null) action = "switch";
            }
        }

        db.SubscriptionHistories.Add(new SubscriptionHistory
        {
            UserId = userId, FromPlanId = fromPlan, ToPlanId = action == "cancel" ? "free" : result.PlanId,
            ActorId = UserId, Action = action, CreatedAt = now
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
            return Conflict(new { detail = "Dữ liệu vừa thay đổi. Hãy tải lại và thử lại." });
        }
    }

    public sealed record LifecycleRequest(string Action, string? PlanId, int Days, byte[]? RowVersion);
    public sealed record PlanRequest(string PlanId);
    public sealed record PlanUpdate(long PriceVndMonthly, int DailyAiRequestLimit, string[]? Benefits, bool IsActive);
    public sealed record ReviewRequest(bool Approve, string? Note);
    public sealed record PurchaseRequest(string PlanId);
}
