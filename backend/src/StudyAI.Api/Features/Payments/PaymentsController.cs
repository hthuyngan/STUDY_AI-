using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Models;

namespace StudyAI.Features.Payments;

[ApiController, Route("api/v1/payments")]
[Authorize]
public sealed class PaymentsController(StudyAIDbContext db, FinancialService financial) : ControllerBase
{
    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "";

    [HttpPost("orders")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> CreateOrder(CreateOrderRequest body, CancellationToken ct)
    {
        try
        {
            if (!Request.Headers.TryGetValue("Idempotency-Key", out var key)) return BadRequest(new { detail = "Idempotency-Key header is required." });
            if (body.Purpose == "subscription")
            {
                if (string.IsNullOrWhiteSpace(body.PlanId)) return BadRequest(new { detail = "planId is required." });
                return Ok(await financial.CreateSubscriptionOrderAsync(UserId, body.PlanId, key.ToString(), ct));
            }
            if (body.Purpose != "wallet_topup") return BadRequest(new { detail = "Purpose is invalid." });
            return Ok(await financial.CreateTopUpAsync(UserId, body.AmountVnd, key.ToString(), ct));
        }
        catch (ArgumentOutOfRangeException ex) { return BadRequest(new { detail = ex.Message }); }
        catch (ArgumentException ex) { return BadRequest(new { detail = ex.Message }); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
        catch (KeyNotFoundException ex) { return NotFound(new { detail = ex.Message }); }
    }

    [HttpPost("subscriptions/wallet")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> BuySubscription(BuySubscriptionRequest body, CancellationToken ct)
    {
        if (!Request.Headers.TryGetValue("Idempotency-Key", out var key)) return BadRequest(new { detail = "Idempotency-Key header is required." });
        try { return Ok(await financial.BuyWithWalletAsync(UserId, body.PlanId, key.ToString(), ct)); }
        catch (KeyNotFoundException ex) { return NotFound(new { detail = ex.Message }); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    [HttpGet("orders")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> Mine(CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        await db.PaymentOrders.Where(x => x.UserId == UserId && x.Status == "pending_payment" && x.ExpiresAt <= now)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.Status, "expired"), ct);
        return Ok(await db.PaymentOrders.AsNoTracking().Where(x => x.UserId == UserId).OrderByDescending(x => x.CreatedAt).Take(100).ToListAsync(ct));
    }

    [HttpGet("orders/{id}")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> MineById(string id, CancellationToken ct)
    {
        var order = await db.PaymentOrders.SingleOrDefaultAsync(x => x.Id == id && x.UserId == UserId, ct);
        if (order?.Status == "pending_payment" && order.ExpiresAt <= DateTimeOffset.UtcNow) { order.Status = "expired"; await db.SaveChangesAsync(ct); }
        return order == null ? NotFound() : Ok(order);
    }

    [HttpGet("orders/{id}/vietqr")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> VietQr(string id, CancellationToken ct)
    {
        var order = await db.PaymentOrders.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id && x.UserId == UserId, ct);
        if (order == null) return NotFound();
        var payload = $"https://img.vietqr.io/image/{Uri.EscapeDataString(order.BankBinSnapshot)}-{Uri.EscapeDataString(order.AccountNumberSnapshot)}-compact2.png?amount={order.AmountVnd:0}&addInfo={Uri.EscapeDataString(order.TransferReference)}&accountName={Uri.EscapeDataString(order.AccountHolderSnapshot)}";
        return Ok(new { order.Id, order.AmountVnd, order.TransferReference, order.ExpiresAt, bankBin = order.BankBinSnapshot, accountNumber = order.AccountNumberSnapshot, accountHolder = order.AccountHolderSnapshot, qrImageUrl = payload });
    }

    [HttpPost("orders/{id}/report-transfer")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> Report(string id, CancellationToken ct)
    {
        try { return Ok(await financial.ReportTransferAsync(UserId, id, ct)); }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    [HttpPost("orders/{id}/cancel")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> Cancel(string id, CancellationToken ct)
    {
        try { return Ok(await financial.CancelAsync(UserId, id, ct)); }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    [HttpGet("admin/orders")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> AdminOrders([FromQuery] string? status, [FromQuery] string? q, [FromQuery] int page = 1, [FromQuery] int pageSize = 50, CancellationToken ct = default)
    {
        if (page < 1 || pageSize is < 1 or > 100) return BadRequest();
        var now = DateTimeOffset.UtcNow;
        await db.PaymentOrders.Where(x => x.Status == "pending_payment" && x.ExpiresAt <= now)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.Status, "expired"), ct);
        var query = db.PaymentOrders.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(x => x.Status == status);
        if (!string.IsNullOrWhiteSpace(q)) query = query.Where(x => x.Id.Contains(q) || x.UserId.Contains(q) || x.TransferReference.Contains(q));
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(x => x.CreatedAt).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return Ok(new { items, total, page, pageSize });
    }

    [HttpGet("admin/late-transfers")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> LateTransfers(CancellationToken ct) =>
        Ok(await db.PaymentOrders.AsNoTracking().Where(x => x.Status == "expired" || x.Status == "cancelled").OrderByDescending(x => x.CreatedAt).Take(500).ToListAsync(ct));

    [HttpPost("admin/orders/{id}/late-transfer")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> RecordLateTransfer(string id, LateTransferRequest body, CancellationToken ct)
    {
        try { return Ok(await financial.RecordLateTransferAsync(UserId, id, body.BankTransactionReference, body.AmountVnd, body.Evidence, ct)); }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (ArgumentException ex) { return BadRequest(new { detail = ex.Message }); }
        catch (DbUpdateException) { return Conflict(new { detail = "Bank reference has already been used." }); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    [HttpPost("admin/orders/{id}/late-transfer/resolve")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> ResolveLateTransfer(string id, ResolveLateTransferRequest body, CancellationToken ct)
    {
        try { return Ok(await financial.ResolveLateTransferAsync(UserId, id, body.Resolution, body.Note, ct)); }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (ArgumentException ex) { return BadRequest(new { detail = ex.Message }); }
        catch (DbUpdateException) { return Conflict(new { detail = "Financial reference has already been used." }); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    [HttpPost("admin/orders/{id}/review")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Review(string id, ReviewPaymentRequest body, CancellationToken ct)
    {
        try { return Ok(await financial.ReviewAsync(UserId, id, body.Confirm, body.BankTransactionReference, body.ReceivedAmountVnd, body.Note, ct)); }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (ArgumentException ex) { return BadRequest(new { detail = ex.Message }); }
        catch (DbUpdateConcurrencyException) { return Conflict(new { detail = "Order changed concurrently. Reload before reviewing." }); }
        catch (DbUpdateException) { return Conflict(new { detail = "Bank reference or financial reference has already been used." }); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    [HttpGet("admin/audit")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Audit([FromQuery] string? entityId, CancellationToken ct)
    {
        var query = db.FinancialAuditLogs.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(entityId)) query = query.Where(x => x.EntityId == entityId);
        return Ok(await query.OrderByDescending(x => x.CreatedAt).Take(500).ToListAsync(ct));
    }

    [HttpGet("admin/bank-account")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> BankAccount(CancellationToken ct) =>
        Ok(await db.BankAccountConfigs.AsNoTracking().SingleOrDefaultAsync(x => x.Id == 1, ct));

    [HttpPut("admin/bank-account")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> BankAccount(UpdateBankAccountRequest body, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(body.BankBin) || body.BankBin.Length > 16 ||
            string.IsNullOrWhiteSpace(body.AccountNumber) || body.AccountNumber.Length > 32 ||
            string.IsNullOrWhiteSpace(body.AccountHolder) || body.AccountHolder.Length > 128)
            return BadRequest(new { detail = "Thông tin tài khoản ngân hàng không hợp lệ." });
        var row = await db.BankAccountConfigs.SingleOrDefaultAsync(x => x.Id == 1, ct);
        if (row == null) { row = new BankAccountConfig { Id = 1 }; db.BankAccountConfigs.Add(row); }
        row.BankBin = body.BankBin.Trim(); row.AccountNumber = body.AccountNumber.Trim();
        row.AccountHolder = body.AccountHolder.Trim().ToUpperInvariant(); row.IsActive = body.IsActive; row.UpdatedAt = DateTimeOffset.UtcNow;
        db.FinancialAuditLogs.Add(new FinancialAuditLog { ActorId = UserId, Action = "bank_account.update", EntityId = "bank:1", CreatedAt = row.UpdatedAt });
        await db.SaveChangesAsync(ct);
        return Ok(new { row.Id, row.BankBin, row.AccountNumber, row.AccountHolder, row.IsActive, row.UpdatedAt });
    }

    [HttpGet("admin/reconciliation")]
    [Authorize(Roles = "admin")]
    public Task<object> Reconcile(CancellationToken ct) => financial.ReconcileAsync(ct);

    public sealed record CreateOrderRequest(string Purpose, decimal AmountVnd, string? PlanId);
    public sealed record BuySubscriptionRequest(string PlanId);
    public sealed record LateTransferRequest(string BankTransactionReference, decimal AmountVnd, string Evidence);
    public sealed record ResolveLateTransferRequest(string Resolution, string Note);
    public sealed record ReviewPaymentRequest(bool Confirm, string? BankTransactionReference, decimal? ReceivedAmountVnd, string? Note);
    public sealed record UpdateBankAccountRequest(string BankBin, string AccountNumber, string AccountHolder, bool IsActive);
}
