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

    private SePayRuntimeSettings ResolveSePaySettings()
    {
        var provider = HttpContext.RequestServices.GetService<SePayRuntimeConfigProvider>();
        if (provider is not null) return provider.GetCurrent();

        var config = HttpContext.RequestServices.GetService<IConfiguration>();
        if (config is null) return SePayRuntimeSettings.Empty;
        var section = config.GetSection("PaymentProviders:SePay:Polling");
        var enabled = section.GetValue<bool>("Enabled");
        var token = section["ApiToken"];
        var expected = config["PaymentProviders:SePay:ExpectedAccountNumber"] ?? string.Empty;
        _ = Guid.TryParse(section["BankAccountId"], out var accountId);
        var hasStart = DateTimeOffset.TryParse(section["StartFrom"], System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out var start);
        return new SePayRuntimeSettings(
            enabled,
            string.IsNullOrWhiteSpace(token) ? null : token.Trim(),
            accountId,
            expected.Trim(),
            string.Empty,
            string.Empty,
            string.Empty,
            hasStart ? start : DateTimeOffset.UtcNow,
            false,
            null);
    }

    private async Task<bool> IsReceivingAccountReadyAsync(CancellationToken ct)
    {
        var expected = ResolveSePaySettings().ExpectedAccountNumber;
        return SePayConfigurationReadiness.MatchesReceivingAccount(await queries.GetBankAccountAsync(ct), expected);
    }

    private async Task<bool> IsSePayConfiguredAsync(CancellationToken ct)
    {
        if (!HttpContext.RequestServices.GetServices<IHostedService>().OfType<SePayPollingWorker>().Any()) return false;
        var settings = ResolveSePaySettings();
        if (settings.TokenDecryptionFailed || !settings.Enabled || !settings.IsConnected ||
            settings.StartFrom == default || settings.StartFrom > DateTimeOffset.UtcNow)
            return false;
        try
        {
            var db = HttpContext.RequestServices.GetRequiredService<StudyAI.Data.StudyAIDbContext>();
            var state = await new SePayPollingStateStore(db).LoadAsync(settings.BankAccountId, settings.StartFrom, ct);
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
        var settings = ResolveSePaySettings();
        var bank = await queries.GetBankAccountAsync(ct);
        var ready = await IsSePayConfiguredAsync(ct);
        SePayPollingState? state = null;
        if (settings.BankAccountId != Guid.Empty && settings.StartFrom != default)
        {
            try { state = await new SePayPollingStateStore(HttpContext.RequestServices.GetRequiredService<StudyAI.Data.StudyAIDbContext>()).LoadAsync(settings.BankAccountId, settings.StartFrom, ct); }
            catch (InvalidOperationException) { }
            catch (System.Text.Json.JsonException) { }
        }
        var account = string.IsNullOrWhiteSpace(settings.ExpectedAccountNumber) ? bank?.AccountNumber : settings.ExpectedAccountNumber;
        var masked = string.IsNullOrWhiteSpace(account) || account.Length <= 4 ? "" : $"{new string('*', account.Length - 4)}{account[^4..]}";
        return Ok(new
        {
            provider = "sepay_polling",
            connected = settings.IsConnected,
            pollingEnabled = settings.Enabled,
            tokenConfigured = settings.HasToken,
            tokenDecryptionFailed = settings.TokenDecryptionFailed,
            bankAccountId = settings.BankAccountId == Guid.Empty ? (Guid?)null : settings.BankAccountId,
            bankName = !string.IsNullOrWhiteSpace(settings.BankName) ? settings.BankName : null,
            bankBin = !string.IsNullOrWhiteSpace(settings.BankBin) ? settings.BankBin : bank?.BankBin,
            accountHolder = !string.IsNullOrWhiteSpace(settings.AccountHolder) ? settings.AccountHolder : bank?.AccountHolder,
            expectedAccountMasked = masked,
            liveTopUpConfirmation = ready,
            livePayoutEnabled = false,
            lastSuccessAt = state?.LastSuccessAt,
            lastError = state?.LastError,
            nextRequestAt = state?.NextRequestAt
        });
    }

    [HttpPost("admin/sepay/test-connection")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> TestSePayConnection([FromBody] SePayTestConnectionRequest? body, CancellationToken ct)
    {
        if (!IsLocalRequest()) return StatusCode(StatusCodes.Status403Forbidden, new { detail = "Cấu hình SePay chỉ được phép thực hiện từ máy Local." });
        var provider = HttpContext.RequestServices.GetRequiredService<SePayRuntimeConfigProvider>();
        var token = !string.IsNullOrWhiteSpace(body?.ApiToken) ? body.ApiToken.Trim() : provider.GetCurrent().ApiToken;
        if (string.IsNullOrWhiteSpace(token))
            return BadRequest(new { detail = "Vui lòng nhập API Token SePay LIVE." });

        try
        {
            var client = new SePayV2Client(HttpContext.RequestServices.GetRequiredService<IHttpClientFactory>().CreateClient());
            var accounts = await client.GetBankAccountsAsync(token, ct);
            return Ok(new { ok = true, accounts });
        }
        catch (SePayAuthException ex)
        {
            return Unauthorized(new { code = "invalid_token", detail = ex.Message });
        }
        catch (SePayRateLimitException)
        {
            return StatusCode(StatusCodes.Status429TooManyRequests, new { code = "rate_limited", detail = "SePay đang giới hạn tần suất truy vấn. Vui lòng thử lại sau ít phút." });
        }
        catch (Exception ex) when (ex is HttpRequestException or InvalidDataException or TaskCanceledException)
        {
            return StatusCode(StatusCodes.Status502BadGateway, new { code = "provider_error", detail = "Không kết nối được tới SePay API. Kiểm tra lại kết nối Internet và thử lại." });
        }
    }

    [HttpPut("admin/sepay/config")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> SaveSePayConfig([FromBody] SePaySaveConfigRequest body, CancellationToken ct)
    {
        if (!IsLocalRequest()) return StatusCode(StatusCodes.Status403Forbidden, new { detail = "Cấu hình SePay chỉ được phép thực hiện từ máy Local." });
        if (body.BankAccountId == Guid.Empty) return BadRequest(new { detail = "Vui lòng chọn tài khoản ngân hàng nhận tiền." });
        if (string.IsNullOrWhiteSpace(body.AccountNumber) || string.IsNullOrWhiteSpace(body.BankBin) || string.IsNullOrWhiteSpace(body.AccountHolder))
            return BadRequest(new { detail = "Cần đầy đủ mã BIN ngân hàng, số tài khoản và tên chủ tài khoản." });

        var provider = HttpContext.RequestServices.GetRequiredService<SePayRuntimeConfigProvider>();
        var current = provider.GetCurrent();
        var effectiveToken = !string.IsNullOrWhiteSpace(body.ApiToken) ? body.ApiToken.Trim() : current.ApiToken;
        if (string.IsNullOrWhiteSpace(effectiveToken))
            return BadRequest(new { detail = "Vui lòng nhập API Token SePay LIVE." });

        // Always validate token before replacing active configuration.
        try
        {
            var client = new SePayV2Client(HttpContext.RequestServices.GetRequiredService<IHttpClientFactory>().CreateClient());
            var accounts = await client.GetBankAccountsAsync(effectiveToken, ct);
            if (!accounts.Any(a => a.Id == body.BankAccountId))
                return BadRequest(new { detail = "Tài khoản ngân hàng đã chọn không thuộc API Token SePay này." });
        }
        catch (SePayAuthException ex)
        {
            return Unauthorized(new { code = "invalid_token", detail = ex.Message });
        }
        catch (SePayRateLimitException)
        {
            return StatusCode(StatusCodes.Status429TooManyRequests, new { code = "rate_limited", detail = "SePay đang giới hạn tần suất truy vấn. Vui lòng thử lại sau ít phút." });
        }
        catch (Exception ex) when (ex is HttpRequestException or InvalidDataException or TaskCanceledException)
        {
            return StatusCode(StatusCodes.Status502BadGateway, new { code = "provider_error", detail = "Không xác thực được API Token với SePay. Cấu hình hiện tại được giữ nguyên." });
        }

        var db = HttpContext.RequestServices.GetRequiredService<StudyAI.Data.StudyAIDbContext>();
        var bankConfig = await db.BankAccountConfigs.SingleOrDefaultAsync(x => x.Id == 1, ct);
        if (bankConfig is null)
        {
            db.BankAccountConfigs.Add(new StudyAI.Models.BankAccountConfig
            {
                Id = 1,
                BankBin = body.BankBin.Trim(),
                AccountNumber = body.AccountNumber.Trim(),
                AccountHolder = body.AccountHolder.Trim(),
                IsActive = true,
                UpdatedAt = DateTimeOffset.UtcNow
            });
        }
        else
        {
            bankConfig.BankBin = body.BankBin.Trim();
            bankConfig.AccountNumber = body.AccountNumber.Trim();
            bankConfig.AccountHolder = body.AccountHolder.Trim();
            bankConfig.IsActive = true;
            bankConfig.UpdatedAt = DateTimeOffset.UtcNow;
        }
        db.FinancialAuditLogs.Add(new StudyAI.Models.FinancialAuditLog
        {
            ActorId = UserId,
            Action = "sepay.config.updated",
            EntityId = body.BankAccountId.ToString("D"),
            Detail = $"enabled={body.Enabled};bankBin={body.BankBin.Trim()}",
            CreatedAt = DateTimeOffset.UtcNow
        });
        if (!current.IsConnected || current.BankAccountId != body.BankAccountId)
        {
            var oldCheckpoint = await db.SystemSettings.SingleOrDefaultAsync(x => x.Id == SePayPollingStateStore.SettingId, ct);
            if (oldCheckpoint is not null)
                db.SystemSettings.Remove(oldCheckpoint);
        }
        await db.SaveChangesAsync(ct);

        provider.SaveAndActivate(
            body.ApiToken,
            body.BankAccountId,
            body.AccountNumber,
            body.BankBin,
            body.BankName ?? string.Empty,
            body.AccountHolder,
            body.Enabled);

        return await AdminProviderStatus(ct);
    }

    [HttpPost("admin/sepay/toggle")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> ToggleSePayPolling([FromBody] SePayToggleRequest body, CancellationToken ct)
    {
        if (!IsLocalRequest()) return StatusCode(StatusCodes.Status403Forbidden, new { detail = "Cấu hình SePay chỉ được phép thực hiện từ máy Local." });
        var provider = HttpContext.RequestServices.GetRequiredService<SePayRuntimeConfigProvider>();
        try
        {
            provider.SetEnabled(body.Enabled);
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { detail = ex.Message });
        }

        var db = HttpContext.RequestServices.GetRequiredService<StudyAI.Data.StudyAIDbContext>();
        db.FinancialAuditLogs.Add(new StudyAI.Models.FinancialAuditLog
        {
            ActorId = UserId,
            Action = body.Enabled ? "sepay.polling.enabled" : "sepay.polling.paused",
            EntityId = "sepay_polling",
            Detail = $"enabled={body.Enabled}",
            CreatedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync(ct);
        return await AdminProviderStatus(ct);
    }

    [HttpDelete("admin/sepay/connection")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> DisconnectSePay(CancellationToken ct)
    {
        if (!IsLocalRequest()) return StatusCode(StatusCodes.Status403Forbidden, new { detail = "Cấu hình SePay chỉ được phép thực hiện từ máy Local." });
        var provider = HttpContext.RequestServices.GetRequiredService<SePayRuntimeConfigProvider>();
        provider.Disconnect();

        var db = HttpContext.RequestServices.GetRequiredService<StudyAI.Data.StudyAIDbContext>();
        var oldCheckpoint = await db.SystemSettings.SingleOrDefaultAsync(x => x.Id == SePayPollingStateStore.SettingId, ct);
        if (oldCheckpoint is not null)
            db.SystemSettings.Remove(oldCheckpoint);
        db.FinancialAuditLogs.Add(new StudyAI.Models.FinancialAuditLog
        {
            ActorId = UserId,
            Action = "sepay.connection.disconnected",
            EntityId = "sepay_polling",
            Detail = "Disconnected local SePay configuration.",
            CreatedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync(ct);
        return await AdminProviderStatus(ct);
    }

    private bool IsLocalRequest()
    {
        var remoteIp = HttpContext.Connection.RemoteIpAddress;
        return remoteIp is null || System.Net.IPAddress.IsLoopback(remoteIp);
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
    public sealed record SePayTestConnectionRequest(string? ApiToken);
    public sealed record SePaySaveConfigRequest(string? ApiToken, Guid BankAccountId, string AccountNumber, string BankBin, string? BankName, string AccountHolder, bool Enabled = true);
    public sealed record SePayToggleRequest(bool Enabled);
}
