using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StudyAI.Features.Payments;

namespace StudyAI.Features.Student;

[ApiController, Route("api/v1/subscriptions"), Authorize]
public sealed class SubscriptionsController(ISubscriptionsService service, FinancialService financial) : ControllerBase
{
    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "";

    [HttpGet("plans")]
    public async Task<IActionResult> Plans(CancellationToken ct) => Ok(await service.GetActivePlansAsync(ct));

    [HttpGet("plans/{id}")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> Plan(string id, CancellationToken ct)
    {
        var plan = await service.GetActivePlanAsync(id, ct);
        return plan == null ? NotFound() : Ok(plan);
    }

    [HttpGet("purchases")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> Purchases([FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default) => Ok(await service.GetPurchasesAsync(UserId, page, pageSize, ct));

    [HttpGet("entitlement")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> Entitlement(CancellationToken ct) => Ok(await financial.CurrentSubscriptionAsync(UserId, ct));

    [HttpGet("me")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> Me([FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(UserId)) return Unauthorized();
        return Ok(await service.GetMeAsync(UserId, page, pageSize, ct));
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
    public async Task<IActionResult> RequestPlan([FromBody] PlanRequest body, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(UserId)) return Unauthorized();
        return await service.RequestPlanAsync(UserId, body.PlanId, ct);
    }

    [HttpGet("admin")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Admin([FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default) => Ok(await service.GetAdminOverviewAsync(page, pageSize, ct));

    [HttpPost("admin/plans")]
    [Authorize(Roles = "admin")]
    public Task<IActionResult> CreatePlan(PlanCreate body, CancellationToken ct) => service.CreatePlanAsync(body, ct);

    [HttpPut("admin/plans/{id}")]
    [Authorize(Roles = "admin")]
    public Task<IActionResult> UpdatePlan(string id, PlanUpdate body, CancellationToken ct) => service.UpdatePlanAsync(id, body, ct);

    [HttpPost("admin/requests/{id}/review")]
    [Authorize(Roles = "admin")]
    public Task<IActionResult> Review(string id, ReviewRequest body, CancellationToken ct) => service.ReviewRequestAsync(UserId, id, body, ct);

    [HttpPost("admin/users/{userId}/subscription")]
    [Authorize(Roles = "admin")]
    public Task<IActionResult> Change(string userId, LifecycleRequest body, CancellationToken ct) => service.ChangeSubscriptionAsync(UserId, userId, body, ct);

    public sealed record LifecycleRequest(string Action, string? PlanId, int Days, byte[]? RowVersion);
    public sealed record PlanRequest(string PlanId);
    public sealed record PlanCreate(string Id, string Name, long PriceVndMonthly, int DailyAiRequestLimit, string[]? Benefits, bool IsActive = true);
    public sealed record PlanUpdate(long PriceVndMonthly, int DailyAiRequestLimit, string[]? Benefits, bool IsActive, string? Name = null);
    public sealed record ReviewRequest(bool Approve, string? Note);
    public sealed record PurchaseRequest(string PlanId);
}
