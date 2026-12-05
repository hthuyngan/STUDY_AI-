using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyAI.Data;

namespace StudyAI.Features.Payments;

public sealed class RefundRequest
{
    [MaxLength(64)]
    public string Id { get; set; } = $"ref_{Guid.NewGuid():N}";

    [Required, MaxLength(64)]
    public string UserId { get; set; } = string.Empty;

    [Required, MaxLength(64)]
    public string PaymentOrderId { get; set; } = string.Empty;

    public long AmountVnd { get; set; }

    [Required, MaxLength(32)]
    public string Destination { get; set; } = "wallet"; // wallet | bank_manual

    [Required, MaxLength(500)]
    public string Reason { get; set; } = string.Empty;

    [Required, MaxLength(32)]
    public string Status { get; set; } = "pending_policy_gate";

    [Required, MaxLength(128)]
    public string IdempotencyKey { get; set; } = string.Empty;

    [MaxLength(64)]
    public string? ReviewerId { get; set; }

    [MaxLength(500)]
    public string? ReviewNote { get; set; }

    [MaxLength(128)]
    public string? BankRefundEvidenceRef { get; set; }

    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    [Timestamp]
    public byte[] RowVersion { get; set; } = [];
}

public sealed record CreateRefundRequestDto(
    string PaymentOrderId,
    long AmountVnd,
    string Destination,
    string Reason);

public sealed record RejectRefundRequestDto(string Reason);

public sealed class RefundService(StudyAIDbContext db)
{
    public async Task<RefundRequest> CreateRequestAsync(
        string userId,
        CreateRefundRequestDto dto,
        string idempotencyKey,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(idempotencyKey) || idempotencyKey.Length > 128)
            throw new ArgumentException("Idempotency-Key is invalid.");
        if (string.IsNullOrWhiteSpace(dto.PaymentOrderId))
            throw new ArgumentException("PaymentOrderId is required.");
        if (dto.AmountVnd <= 0)
            throw new ArgumentOutOfRangeException(nameof(dto.AmountVnd), "Refund amount must be positive.");
        if (dto.Destination is not ("wallet" or "bank_manual"))
            throw new ArgumentException("Destination must be 'wallet' or 'bank_manual'.");
        if (string.IsNullOrWhiteSpace(dto.Reason) || dto.Reason.Trim().Length < 5)
            throw new ArgumentException("Reason must be at least 5 characters.");

        var existing = await db.RefundRequests.SingleOrDefaultAsync(
            x => x.UserId == userId && x.IdempotencyKey == idempotencyKey, ct);
        if (existing != null)
        {
            if (existing.PaymentOrderId != dto.PaymentOrderId || existing.AmountVnd != dto.AmountVnd)
                throw new InvalidOperationException("Idempotency-Key was already used for a different refund request.");
            return existing;
        }

        var order = await db.PaymentOrders.SingleOrDefaultAsync(
            x => x.Id == dto.PaymentOrderId && x.UserId == userId, ct)
            ?? throw new KeyNotFoundException("Payment order not found.");

        if (order.Status != "confirmed")
            throw new InvalidOperationException("Only confirmed payment orders can be requested for refund.");

        var alreadyRequested = await db.RefundRequests
            .Where(x => x.PaymentOrderId == order.Id && x.Status != "rejected")
            .SumAsync(x => (long?)x.AmountVnd, ct) ?? 0L;

        if (alreadyRequested + dto.AmountVnd > order.AmountVnd)
            throw new InvalidOperationException("Requested refund exceeds remaining refundable order amount.");

        var req = new RefundRequest
        {
            UserId = userId,
            PaymentOrderId = order.Id,
            AmountVnd = dto.AmountVnd,
            Destination = dto.Destination,
            Reason = dto.Reason.Trim(),
            Status = "pending_policy_gate",
            IdempotencyKey = idempotencyKey,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };
        db.RefundRequests.Add(req);
        await db.SaveChangesAsync(ct);
        return req;
    }

    public Task<List<RefundRequest>> GetMyRequestsAsync(string userId, CancellationToken ct) =>
        db.RefundRequests.AsNoTracking()
            .Where(x => x.UserId == userId)
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync(ct);

    public Task<List<RefundRequest>> GetAllRequestsAsync(CancellationToken ct) =>
        db.RefundRequests.AsNoTracking()
            .OrderByDescending(x => x.CreatedAt)
            .Take(200)
            .ToListAsync(ct);

    public Task<RefundRequest> ExecuteGatedRefundAsync(string adminId, string refundId, CancellationToken ct)
    {
        // Safely gated: monetary execution is disabled until owner refund policy and authorization rules are defined.
        throw new InvalidOperationException("Refund monetary execution is gated until owner refund policy and authorization rules are defined.");
    }

    public async Task<RefundRequest> RejectRequestAsync(string adminId, string refundId, string reason, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(reason))
            throw new ArgumentException("Rejection reason is required.");

        var req = await db.RefundRequests.SingleOrDefaultAsync(x => x.Id == refundId, ct)
            ?? throw new KeyNotFoundException("Refund request not found.");

        if (req.Status == "completed")
            throw new InvalidOperationException("Completed refund cannot be rejected.");

        req.Status = "rejected";
        req.ReviewerId = adminId;
        req.ReviewNote = reason.Trim();
        req.UpdatedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(ct);
        return req;
    }
}

[ApiController]
[Authorize]
public sealed class RefundsController(RefundService refunds) : ControllerBase
{
    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "";

    [HttpPost("api/v1/refunds")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> Create(CreateRefundRequestDto body, CancellationToken ct)
    {
        if (!Request.Headers.TryGetValue("Idempotency-Key", out var key))
            return BadRequest(new { detail = "Idempotency-Key header is required." });
        try
        {
            return Ok(await refunds.CreateRequestAsync(UserId, body, key.ToString(), ct));
        }
        catch (ArgumentOutOfRangeException ex) { return BadRequest(new { detail = ex.Message }); }
        catch (ArgumentException ex) { return BadRequest(new { detail = ex.Message }); }
        catch (KeyNotFoundException ex) { return NotFound(new { detail = ex.Message }); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    [HttpGet("api/v1/refunds")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> Mine(CancellationToken ct) =>
        Ok(await refunds.GetMyRequestsAsync(UserId, ct));

    [HttpGet("api/v1/admin/refunds")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> AdminList(CancellationToken ct) =>
        Ok(await refunds.GetAllRequestsAsync(ct));

    [HttpPost("api/v1/admin/refunds/{id}/execute")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> ExecuteGated(string id, CancellationToken ct)
    {
        try
        {
            return Ok(await refunds.ExecuteGatedRefundAsync(UserId, id, ct));
        }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    [HttpPost("api/v1/admin/refunds/{id}/reject")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Reject(string id, RejectRefundRequestDto body, CancellationToken ct)
    {
        try
        {
            return Ok(await refunds.RejectRequestAsync(UserId, id, body.Reason, ct));
        }
        catch (ArgumentException ex) { return BadRequest(new { detail = ex.Message }); }
        catch (KeyNotFoundException ex) { return NotFound(new { detail = ex.Message }); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }
}
