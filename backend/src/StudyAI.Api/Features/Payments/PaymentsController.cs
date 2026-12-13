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
                if (IsDemoEnvironment()) return Conflict(new { code = "demo_wallet_purchase_required", detail = "Trong Demo, hãy mua gói bằng số dư ví mô phỏng." });
                if (!IsSePayConfigured()) return StatusCode(StatusCodes.Status503ServiceUnavailable, new { code = "live_payments_unavailable", detail = "Thanh toán LIVE chưa được cấu hình xác nhận qua SePay." });
                if (!await IsReceivingAccountReadyAsync(ct)) return StatusCode(StatusCodes.Status503ServiceUnavailable, new { code = "receiving_account_mismatch", detail = "Tài khoản nhận tiền chưa khớp với cấu hình SePay." });
                if (string.IsNullOrWhiteSpace(body.PlanId)) return BadRequest(new { detail = "planId is required." });
                return Ok(await financial.CreateSubscriptionOrderAsync(UserId, body.PlanId, key.ToString(), ct));
            }
            if (body.Purpose != "wallet_topup") return BadRequest(new { detail = "Purpose is invalid." });
            if (IsDemoEnvironment())
            {
                if (!IsDemoDatabase()) return NotFound();
                return Ok(await financial.CreateDemoTopUpAsync(UserId, body.AmountVnd, key.ToString(), ct));
            }
            if (!IsSePayConfigured()) return StatusCode(StatusCodes.Status503ServiceUnavailable, new { code = "live_payments_unavailable", detail = "Nạp tiền LIVE chưa được cấu hình xác nhận qua SePay." });
            if (!await IsReceivingAccountReadyAsync(ct)) return StatusCode(StatusCodes.Status503ServiceUnavailable, new { code = "receiving_account_mismatch", detail = "Tài khoản nhận tiền chưa khớp với cấu hình SePay." });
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
        try { return Ok(PaymentProviderAdapterFactory.For(order).CreateInstructions(order)); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    [HttpPost("orders/{id}/demo-confirm")]
    [Authorize(Roles = "learner,teacher")]
    public async Task<IActionResult> ConfirmDemo(string id, CancellationToken ct)
    {
        if (!IsDemoEnvironment() || !IsDemoDatabase()) return NotFound();
        try
        {
            return Ok(await financial.ConfirmDemoTopUpAsync(UserId, id, ct));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    [HttpGet("withdrawals")]
    [Authorize(Roles = "learner,teacher")]
    public async Task<IActionResult> MyWithdrawals(CancellationToken ct)
    {
        if (!IsDemoEnvironment() || !IsDemoDatabase()) return StatusCode(StatusCodes.Status503ServiceUnavailable, new { code = "demo_only", detail = "Rút tiền mô phỏng chỉ khả dụng trên Demo." });
        return Ok(await financial.GetMyWithdrawalsAsync(UserId, ct));
    }

    [HttpGet("mode")]
    [Authorize(Roles = "learner,teacher")]
    public IActionResult Mode()
    {
        var isDemo = IsDemoEnvironment() && IsDemoDatabase();
        var sePayReady = IsSePayConfigured();
        return Ok(new
        {
            mode = isDemo ? "demo" : "live",
            provider = isDemo ? "demo" : (sePayReady ? "sepay" : "vietqr_instruction_only"),
            withdrawalsEnabled = isDemo,
            topUpsEnabled = isDemo || sePayReady,
            livePayoutEnabled = false,
            liveTopUpConfirmation = !isDemo && sePayReady
        });
    }

    [HttpPost("webhooks/sepay")]
    [AllowAnonymous]
    public async Task<IActionResult> SePayWebhook([FromBody] SePayWebhookPayload payload, CancellationToken ct)
    {
        var config = HttpContext.RequestServices.GetService<IConfiguration>();
        var enabled = config?.GetValue<bool>("PaymentProviders:SePay:Enabled") ?? false;
        var apiKey = config?["PaymentProviders:SePay:ApiKey"];
        var expectedAccount = config?["PaymentProviders:SePay:ExpectedAccountNumber"];
        if (!SePayConfigurationReadiness.IsReady(enabled, apiKey, expectedAccount))
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new { success = false, detail = "SePay webhook is not enabled." });

        var authHeader = Request.Headers.Authorization.ToString();
        if (!SePayWebhookSecurity.VerifyApiKey(authHeader, apiKey))
            return Unauthorized(new { success = false, detail = "Invalid SePay webhook credentials." });

        try
        {
            var (outcome, orderId) = await financial.ProcessSePayWebhookAsync(payload, expectedAccount, ct);
            return Ok(new { success = true, outcome, orderId });
        }
        catch (ArgumentOutOfRangeException ex) { return BadRequest(new { success = false, detail = ex.Message }); }
        catch (InvalidOperationException ex) { return Conflict(new { success = false, detail = ex.Message }); }
    }

    private async Task<bool> IsReceivingAccountReadyAsync(CancellationToken ct)
    {
        var expected = HttpContext.RequestServices.GetService<IConfiguration>()?["PaymentProviders:SePay:ExpectedAccountNumber"];
        return SePayConfigurationReadiness.MatchesReceivingAccount(await queries.GetBankAccountAsync(ct), expected);
    }

    private bool IsSePayConfigured()
    {
        var config = HttpContext.RequestServices.GetService<IConfiguration>();
        return SePayConfigurationReadiness.IsReady(
            config?.GetValue<bool>("PaymentProviders:SePay:Enabled") ?? false,
            config?["PaymentProviders:SePay:ApiKey"],
            config?["PaymentProviders:SePay:ExpectedAccountNumber"]);
    }

    [HttpPost("withdrawals")]
    [Authorize(Roles = "learner,teacher")]
    public async Task<IActionResult> RequestWithdrawal(WithdrawalRequest body, CancellationToken ct)
    {
        if (!Request.Headers.TryGetValue("Idempotency-Key", out var key)) return BadRequest(new { detail = "Idempotency-Key header is required." });
        if (!IsDemoEnvironment() || !IsDemoDatabase()) return StatusCode(StatusCodes.Status503ServiceUnavailable, new { code = "live_payout_unavailable", detail = "Rút tiền đang tắt ngoài Demo; chưa có nhà cung cấp chi trả LIVE." });
        try { return Ok(await financial.RequestDemoWithdrawalAsync(UserId, body.AmountVnd, body.BankName, body.AccountNumber, body.AccountHolder, key.ToString(), ct)); }
        catch (ArgumentOutOfRangeException ex) { return BadRequest(new { detail = ex.Message }); }
        catch (ArgumentException ex) { return BadRequest(new { detail = ex.Message }); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    [HttpPost("withdrawals/{id}/demo-outcome")]
    [Authorize(Roles = "learner,teacher")]
    public async Task<IActionResult> ResolveDemoWithdrawal(string id, DemoPayoutResolution body, CancellationToken ct)
    {
        if (!IsDemoEnvironment() || !IsDemoDatabase()) return NotFound();
        try { return Ok(await financial.ResolveDemoWithdrawalAsync(UserId, id, body.Outcome, ct)); }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (ArgumentException ex) { return BadRequest(new { detail = ex.Message }); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    private bool IsDemoEnvironment()
    {
        var env = HttpContext.RequestServices.GetService<IHostEnvironment>();
        return env?.IsEnvironment("Demo") == true || env?.IsEnvironment("Testing") == true;
    }

    private bool IsDemoDatabase()
    {
        var env = HttpContext.RequestServices.GetService<IHostEnvironment>();
        var configuration = HttpContext.RequestServices.GetService<IConfiguration>();
        var conn = configuration?.GetConnectionString("DefaultConnection");
        try
        {
            if (env?.IsEnvironment("Demo") == true)
            {
                var database = StudyAI.Data.DatabaseSafetyGuard.EnsureSafeDatabaseForEnvironment(
                    conn, "Demo", "Demo Payment Endpoint");
                return string.Equals(database, StudyAI.Data.DatabaseSafetyGuard.DemoDatabaseName, StringComparison.OrdinalIgnoreCase);
            }
            if (env?.IsEnvironment("Testing") == true)
            {
                var database = StudyAI.Data.DatabaseSafetyGuard.EnsureSafeDatabaseForEnvironment(
                    conn, "Testing", "Testing Demo Payment Endpoint");
                return StudyAI.Data.DatabaseSafetyGuard.IsAuthorizedTestDatabase(database);
            }
            return false;
        }
        catch (InvalidOperationException) { return false; }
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

    [HttpGet("admin/audit")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> Audit([FromQuery] string? entityId, CancellationToken ct) =>
        Ok(await queries.GetAuditLogsAsync(entityId, ct));

    [HttpGet("admin/withdrawals")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> AdminWithdrawals(CancellationToken ct) =>
        Ok(await financial.GetAllWithdrawalsForAdminAsync(ct));

    [HttpGet("admin/provider-status")]
    [Authorize(Roles = "admin")]
    public IActionResult AdminProviderStatus()
    {
        var config = HttpContext.RequestServices.GetService<IConfiguration>();
        var sePayEnabled = config?.GetValue<bool>("PaymentProviders:SePay:Enabled") ?? false;
        var hasKey = !string.IsNullOrWhiteSpace(config?["PaymentProviders:SePay:ApiKey"]);
        var acc = config?["PaymentProviders:SePay:ExpectedAccountNumber"];
        var hasExpectedAccount = !string.IsNullOrWhiteSpace(acc);
        var sePayReady = SePayConfigurationReadiness.IsReady(sePayEnabled, config?["PaymentProviders:SePay:ApiKey"], acc);
        var maskedAcc = string.IsNullOrWhiteSpace(acc) || acc.Length <= 4 ? (acc ?? "") : $"{new string('*', acc.Length - 4)}{acc[^4..]}";
        return Ok(new
        {
            provider = sePayReady ? "sepay" : "vietqr_instruction_only",
            sePayEnabled,
            webhookConfigured = hasKey && hasExpectedAccount,
            expectedAccountConfigured = hasExpectedAccount,
            expectedAccountMasked = maskedAcc,
            liveTopUpConfirmation = sePayReady,
            livePayoutEnabled = false
        });
    }

    [HttpGet("admin/bank-account")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> BankAccount(CancellationToken ct) =>
        Ok(await queries.GetBankAccountAsync(ct));

    [HttpGet("admin/reconciliation")]
    [Authorize(Roles = "admin")]
    public Task<object> Reconcile(CancellationToken ct) => financial.ReconcileAsync(ct);

    public sealed record CreateOrderRequest(string Purpose, decimal AmountVnd, string? PlanId);
    public sealed record BuySubscriptionRequest(string PlanId);
    public sealed record WithdrawalRequest(decimal AmountVnd, string BankName, string AccountNumber, string AccountHolder);
    public sealed record DemoPayoutResolution(string Outcome);
}
