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
                if (!await IsSePayConfiguredAsync(ct)) return StatusCode(StatusCodes.Status503ServiceUnavailable, new { code = "live_payments_unavailable", detail = "Thanh toán LIVE chưa được cấu hình xác nhận qua SePay." });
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
            if (!await IsSePayConfiguredAsync(ct)) return StatusCode(StatusCodes.Status503ServiceUnavailable, new { code = "live_payments_unavailable", detail = "Nạp tiền LIVE chưa được cấu hình xác nhận qua SePay." });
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
    public async Task<IActionResult> Mode(CancellationToken ct)
    {
        var isDemo = IsDemoEnvironment() && IsDemoDatabase();
        var sePayReady = await IsSePayConfiguredAsync(ct);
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

    private async Task<bool> IsReceivingAccountReadyAsync(CancellationToken ct)
    {
        var expected = HttpContext.RequestServices.GetService<IConfiguration>()?["PaymentProviders:SePay:ExpectedAccountNumber"];
        return SePayConfigurationReadiness.MatchesReceivingAccount(await queries.GetBankAccountAsync(ct), expected);
    }

    private async Task<bool> IsSePayConfiguredAsync(CancellationToken ct)
    {
        if (!HttpContext.RequestServices.GetServices<IHostedService>().OfType<SePayPollingWorker>().Any()) return false;
        var config = HttpContext.RequestServices.GetRequiredService<IConfiguration>();
        var section = config.GetSection("PaymentProviders:SePay:Polling");
        if (!section.GetValue<bool>("Enabled") || string.IsNullOrWhiteSpace(section["ApiToken"]) ||
            string.IsNullOrWhiteSpace(config["PaymentProviders:SePay:ExpectedAccountNumber"]) ||
            !Guid.TryParse(section["BankAccountId"], out var accountId) || accountId == Guid.Empty ||
            !DateTimeOffset.TryParse(section["StartFrom"], out var start) ||
            start > DateTimeOffset.UtcNow) return false;
        try
        {
            var db = HttpContext.RequestServices.GetRequiredService<StudyAI.Data.StudyAIDbContext>();
            var state = await new SePayPollingStateStore(db).LoadAsync(accountId, start, ct);
            return state.LastError is null && state.LastSuccessAt is { } success &&
                success <= DateTimeOffset.UtcNow &&
                await IsReceivingAccountReadyAsync(ct);
        }
        catch (InvalidOperationException) { return false; }
        catch (System.Text.Json.JsonException) { return false; }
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
    public async Task<IActionResult> AdminProviderStatus(CancellationToken ct)
    {
        var config = HttpContext.RequestServices.GetRequiredService<IConfiguration>();
        var polling = config.GetSection("PaymentProviders:SePay:Polling");
        var account = config["PaymentProviders:SePay:ExpectedAccountNumber"];
        var ready = await IsSePayConfiguredAsync(ct);
        SePayPollingState? state = null;
        if (Guid.TryParse(polling["BankAccountId"], out var id) && DateTimeOffset.TryParse(polling["StartFrom"], out var start))
        {
            try { state = await new SePayPollingStateStore(HttpContext.RequestServices.GetRequiredService<StudyAI.Data.StudyAIDbContext>()).LoadAsync(id, start, ct); }
            catch (InvalidOperationException) { }
            catch (System.Text.Json.JsonException) { }
        }
        var masked = string.IsNullOrWhiteSpace(account) || account.Length <= 4 ? "" : $"{new string('*', account.Length - 4)}{account[^4..]}";
        return Ok(new { provider = "sepay_polling", pollingEnabled = polling.GetValue<bool>("Enabled"),
            tokenConfigured = !string.IsNullOrWhiteSpace(polling["ApiToken"]), expectedAccountMasked = masked,
            liveTopUpConfirmation = ready, livePayoutEnabled = false, lastSuccessAt = state?.LastSuccessAt,
            lastError = state?.LastError, nextRequestAt = state?.NextRequestAt });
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
