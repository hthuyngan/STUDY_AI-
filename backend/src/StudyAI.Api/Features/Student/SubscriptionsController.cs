using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Models;

namespace StudyAI.Features.Student;

[ApiController, Route("api/v1/subscriptions"), Authorize]
public sealed class SubscriptionsController(StudyAIDbContext db) : ControllerBase
{
    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "";
    private bool IsAdmin => User.IsInRole("admin");

    [HttpGet("plans")]
    public async Task<IActionResult> Plans(CancellationToken ct) => Ok(await db.SubscriptionPlans.AsNoTracking().Where(p => p.IsActive).OrderBy(p => p.PriceVndMonthly).ToListAsync(ct));

    [HttpGet("me")]
    public async Task<IActionResult> Me(CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var plan = await db.UserSubscriptions.AsNoTracking().Where(s => s.UserId == UserId && s.Status == "active" && s.StartsAt <= now && (s.ExpiresAt == null || s.ExpiresAt > now)).OrderByDescending(s => s.StartsAt).Select(s => s.PlanId).FirstOrDefaultAsync(ct) ?? "free";
        var definition = await db.SubscriptionPlans.AsNoTracking().FirstAsync(p => p.Id == plan, ct);
        var start = DateTimeOffset.UtcNow.Date;
        var used = await db.AiUsageLogs.AsNoTracking().CountAsync(x => x.UserId == UserId && x.CreatedAt >= start && (x.Status == "success" || x.Status == "reserved"), ct);
        return Ok(new { plan = definition, used, remaining = Math.Max(0, definition.DailyAiRequestLimit - used), subscription = await db.UserSubscriptions.AsNoTracking().Where(s => s.UserId == UserId && s.Status == "active" && s.StartsAt <= now && (s.ExpiresAt == null || s.ExpiresAt > now)).OrderByDescending(s => s.StartsAt).FirstOrDefaultAsync(ct), requests = await db.SubscriptionRequests.AsNoTracking().Where(x => x.UserId == UserId).OrderByDescending(x => x.CreatedAt).Take(20).ToListAsync(ct), history = await db.SubscriptionHistories.AsNoTracking().Where(x => x.UserId == UserId).OrderByDescending(x => x.CreatedAt).Take(50).ToListAsync(ct) });
    }

    [HttpPost("requests")]
    public async Task<IActionResult> RequestPlan([FromBody] PlanRequest body, CancellationToken ct)
    {
        if (IsAdmin) return BadRequest(new { detail = "Quản trị viên không gửi yêu cầu nâng cấp cho tài khoản học sinh." });
        if (!await db.SubscriptionPlans.AnyAsync(p => p.Id == body.PlanId && p.IsActive && p.Id != "free", ct)) return BadRequest(new { detail = "Gói không hợp lệ hoặc đã ngừng hoạt động." });
        if (await db.SubscriptionRequests.AnyAsync(x => x.UserId == UserId && x.Status == "pending", ct)) return Conflict(new { detail = "Bạn đã có yêu cầu đang chờ xử lý." });
        var entity = new SubscriptionRequest { Id = $"sreq_{Guid.NewGuid():N}", UserId = UserId, PlanId = body.PlanId, CreatedAt = DateTimeOffset.UtcNow };
        db.SubscriptionRequests.Add(entity); await db.SaveChangesAsync(ct); return Ok(entity);
    }

    [HttpGet("admin")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Admin(CancellationToken ct) => Ok(new { plans = await db.SubscriptionPlans.AsNoTracking().OrderBy(x => x.PriceVndMonthly).ToListAsync(ct), subscriptions = await db.UserSubscriptions.AsNoTracking().OrderByDescending(x => x.StartsAt).Take(500).ToListAsync(ct), requests = await db.SubscriptionRequests.AsNoTracking().Where(x => x.Status == "pending").OrderBy(x => x.CreatedAt).ToListAsync(ct), usageToday = await db.AiUsageLogs.AsNoTracking().CountAsync(x => x.CreatedAt >= DateTimeOffset.UtcNow.Date && x.Status == "success", ct) });

    [HttpPut("admin/plans/{id}")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> UpdatePlan(string id, PlanUpdate body, CancellationToken ct)
    {
        var p = await db.SubscriptionPlans.FirstOrDefaultAsync(x => x.Id == id, ct); if (p == null) return NotFound();
        if (body.PriceVndMonthly < 0 || body.DailyAiRequestLimit < 1 || body.DailyAiRequestLimit > 10000) return BadRequest(new { detail = "Giá hoặc quota ngoài phạm vi hợp lệ." });
        p.PriceVndMonthly = body.PriceVndMonthly; p.DailyAiRequestLimit = body.DailyAiRequestLimit; p.BenefitsJson = JsonSerializer.Serialize(body.Benefits ?? []); p.IsActive = body.IsActive; p.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(ct); return Ok(p);
    }

    [HttpPost("admin/requests/{id}/review")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Review(string id, ReviewRequest body, CancellationToken ct)
    {
        var req = await db.SubscriptionRequests.FirstOrDefaultAsync(x => x.Id == id, ct); if (req == null) return NotFound(); if (req.Status != "pending") return Conflict(new { detail = "Yêu cầu đã được xử lý." });
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        req.Status = body.Approve ? "approved" : "rejected"; req.ReviewedBy = UserId; req.ReviewedAt = DateTimeOffset.UtcNow; req.ReviewNote = body.Note;
        if (body.Approve) await Grant(req.UserId, req.PlanId, UserId, 30, ct);
        await db.SaveChangesAsync(ct); await tx.CommitAsync(ct); return Ok(req);
    }

    private async Task Grant(string user, string plan, string actor, int days, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var current = await db.UserSubscriptions.Where(x => x.UserId == user && x.Status == "active").ToListAsync(ct);
        foreach (var old in current) old.Status = "replaced";
        db.UserSubscriptions.Add(new UserSubscription { Id = $"sub_{Guid.NewGuid():N}", UserId = user, PlanId = plan, StartsAt = now, ExpiresAt = now.AddDays(Math.Clamp(days, 1, 366)), Status = "active" });
        db.SubscriptionHistories.Add(new SubscriptionHistory { UserId = user, FromPlanId = current.OrderByDescending(x => x.StartsAt).FirstOrDefault()?.PlanId ?? "free", ToPlanId = plan, ActorId = actor, Action = "grant", CreatedAt = now });
    }

    public sealed record PlanRequest(string PlanId);
    public sealed record PlanUpdate(long PriceVndMonthly, int DailyAiRequestLimit, string[]? Benefits, bool IsActive);
    public sealed record ReviewRequest(bool Approve, string? Note);
}
