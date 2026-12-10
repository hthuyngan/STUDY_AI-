using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace StudyAI.Features.Payments;

[ApiController, Route("api/v1/payments")]
[Authorize]
public sealed class PaymentsController(IPaymentsQueryService queries, FinancialService financial) : ControllerBase
{
    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "";

    [HttpPost("orders")]
    [Authorize(Roles = "learner,teacher")]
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
    [Authorize(Roles = "learner,teacher")]
    public async Task<IActionResult> BuySubscription(BuySubscriptionRequest body, CancellationToken ct)
    {
        if (!Request.Headers.TryGetValue("Idempotency-Key", out var key)) return BadRequest(new { detail = "Idempotency-Key header is required." });
        try { return Ok(await financial.BuyWithWalletAsync(UserId, body.PlanId, key.ToString(), ct)); }
        catch (KeyNotFoundException ex) { return NotFound(new { detail = ex.Message }); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    [HttpGet("orders")]
    [Authorize(Roles = "learner,teacher")]
    public async Task<IActionResult> Mine(CancellationToken ct) =>
        Ok(await queries.GetMyOrdersAsync(UserId, ct));

    [HttpGet("orders/{id}")]
    [Authorize(Roles = "learner,teacher")]
    public async Task<IActionResult> MineById(string id, CancellationToken ct)
    {
        var order = await queries.GetMyOrderByIdAsync(UserId, id, ct);
        return order == null ? NotFound() : Ok(order);
    }

    [HttpGet("orders/{id}/vietqr")]
    [Authorize(Roles = "learner,teacher")]
    public async Task<IActionResult> VietQr(string id, CancellationToken ct)
    {
        var order = await queries.GetMyOrderForVietQrAsync(UserId, id, ct);
        if (order == null) return NotFound();
        var payload = $"https://img.vietqr.io/image/{Uri.EscapeDataString(order.BankBinSnapshot)}-{Uri.EscapeDataString(order.AccountNumberSnapshot)}-compact2.png?amount={order.AmountVnd:0}&addInfo={Uri.EscapeDataString(order.TransferReference)}&accountName={Uri.EscapeDataString(order.AccountHolderSnapshot)}";
        return Ok(new { order.Id, order.AmountVnd, order.TransferReference, order.ExpiresAt, bankBin = order.BankBinSnapshot, accountNumber = order.AccountNumberSnapshot, accountHolder = order.AccountHolderSnapshot, qrImageUrl = payload });
    }

    [HttpPost("orders/{id}/report-transfer")]
    [Authorize(Roles = "learner,teacher")]
    public async Task<IActionResult> Report(string id, CancellationToken ct)
    {
        try { return Ok(await financial.ReportTransferAsync(UserId, id, ct)); }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    [HttpPost("orders/{id}/cancel")]
    [Authorize(Roles = "learner,teacher")]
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
        var (items, total) = await queries.GetAdminOrdersAsync(status, q, page, pageSize, ct);
        return Ok(new { items, total, page, pageSize });
    }

    [HttpGet("admin/late-transfers")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> LateTransfers(CancellationToken ct) =>
        Ok(await queries.GetLateTransfersAsync(ct));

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
    public async Task<IActionResult> Audit([FromQuery] string? entityId, CancellationToken ct) =>
        Ok(await queries.GetAuditLogsAsync(entityId, ct));

    [HttpGet("admin/bank-account")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> BankAccount(CancellationToken ct) =>
        Ok(await queries.GetBankAccountAsync(ct));

    [HttpPut("admin/bank-account")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> BankAccount(UpdateBankAccountRequest body, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(body.BankBin) || body.BankBin.Length > 16 ||
            string.IsNullOrWhiteSpace(body.AccountNumber) || body.AccountNumber.Length > 32 ||
            string.IsNullOrWhiteSpace(body.AccountHolder) || body.AccountHolder.Length > 128)
            return BadRequest(new { detail = "Thông tin tài khoản ngân hàng không hợp lệ." });
        return Ok(await queries.UpdateBankAccountAsync(UserId, body.BankBin, body.AccountNumber, body.AccountHolder, body.IsActive, ct));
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
