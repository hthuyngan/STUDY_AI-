using System.Globalization;
using Microsoft.EntityFrameworkCore;
using StudyAI.Data;

namespace StudyAI.Features.Payments;

/// <summary>Polls only when explicitly configured; a failed sweep never advances the cursor.</summary>
public sealed class SePayPollingWorker(
    IServiceScopeFactory scopes,
    IHttpClientFactory clients,
    IConfiguration config,
    ILogger<SePayPollingWorker> logger,
    SePayRuntimeConfigProvider? runtimeConfig = null) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try { await PollAsync(stoppingToken); }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
            catch (Exception ex) { logger.LogWarning("SePay polling stopped: {ErrorType}", ex.GetType().Name); }

            var wakeToken = runtimeConfig?.GetWakeToken() ?? CancellationToken.None;
            using var linked = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken, wakeToken);
            try { await Task.Delay(TimeSpan.FromSeconds(30), linked.Token); }
            catch (OperationCanceledException) when (!stoppingToken.IsCancellationRequested) { }
        }
    }

    private SePayRuntimeSettings ResolveSettings()
    {
        if (runtimeConfig is not null)
            return runtimeConfig.GetCurrent();

        var section = config.GetSection("PaymentProviders:SePay:Polling");
        var enabled = section.GetValue<bool>("Enabled");
        var token = section["ApiToken"];
        var accountNumber = config["PaymentProviders:SePay:ExpectedAccountNumber"] ?? string.Empty;
        _ = Guid.TryParse(section["BankAccountId"], out var accountId);
        var hasStart = DateTimeOffset.TryParse(section["StartFrom"], CultureInfo.InvariantCulture, DateTimeStyles.None, out var start);
        return new SePayRuntimeSettings(
            Enabled: enabled,
            ApiToken: string.IsNullOrWhiteSpace(token) ? null : token.Trim(),
            BankAccountId: accountId,
            ExpectedAccountNumber: accountNumber.Trim(),
            BankBin: string.Empty,
            BankName: string.Empty,
            AccountHolder: string.Empty,
            StartFrom: hasStart ? start : DateTimeOffset.UtcNow,
            TokenDecryptionFailed: false,
            UpdatedAt: null);
    }

    public async Task PollAsync(CancellationToken ct)
    {
        var settings = ResolveSettings();
        if (settings.TokenDecryptionFailed || !settings.Enabled) return;
        var token = settings.ApiToken;
        var accountNumber = settings.ExpectedAccountNumber;
        var accountId = settings.BankAccountId;
        var start = settings.StartFrom;
        const int interval = 1; // Well below SePay's documented 3 requests/second cap.
        if (string.IsNullOrWhiteSpace(token) || string.IsNullOrWhiteSpace(accountNumber) ||
            accountId == Guid.Empty || start == default || start > DateTimeOffset.UtcNow)
            return;

        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        var bank = await scope.ServiceProvider.GetRequiredService<IPaymentsQueryService>().GetBankAccountAsync(ct);
        if (!SePayConfigurationReadiness.MatchesReceivingAccount(bank, accountNumber)) return;

        var store = new SePayPollingStateStore(db);
        var state = await store.LoadAsync(accountId, start, ct);
        if (!state.SweepInProgress && state.LastError is null && state.LastSuccessAt is not null &&
            !await db.PaymentOrders.AnyAsync(x => x.Status == "pending_payment" || x.Status == "awaiting_verification" ||
            ((x.Status == "expired" || x.Status == "cancelled") && x.CreatedAt >= start) ||
            x.LateTransferResolution == "reconciliation_required", ct)) return;

        var client = new SePayV2Client(clients.CreateClient());
        var initialCursor = state.Cursor;
        Guid? candidate = null;
        for (var page = 1; ; page++)
        {
            var now = DateTimeOffset.UtcNow;
            if (state.NextRequestAt > now)
                await Task.Delay(state.NextRequestAt - now, ct);
            now = DateTimeOffset.UtcNow;
            state.NextRequestAt = DateTimeOffset.UtcNow.AddSeconds(interval);
            state.SweepInProgress = true;
            await store.SaveAsync(state, ct); // Keep the active sweep durable before the request.
            SePayV2Page response;
            try { response = await client.GetPageAsync(token, accountId, initialCursor, start, page, ct); }
            catch (SePayAuthException)
            {
                state.LastError = "invalid_token";
                await store.SaveAsync(state, ct);
                return;
            }
            catch (SePayRateLimitException ex)
            {
                state.NextRequestAt = DateTimeOffset.UtcNow.Add(ex.RetryAfter);
                state.LastError = "rate_limited";
                await store.SaveAsync(state, ct);
                return;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                state.LastError = "provider_error";
                await store.SaveAsync(state, ct);
                return;
            }
            try
            {
                foreach (var transaction in response.Data!)
                {
                    await using var transactionScope = scopes.CreateAsyncScope();
                    var settlement = await transactionScope.ServiceProvider.GetRequiredService<FinancialService>()
                        .ProcessSePayV2Async(transaction, accountId, accountNumber, ct);
                    if (settlement.Outcome == "transfer_time_in_future")
                    {
                        // Keep the same cursor and durable in-progress sweep until this bank timestamp is current.
                        state.LastError = settlement.Outcome;
                        await store.SaveAsync(state, ct);
                        return;
                    }
                    candidate = transaction.Id;
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                state.LastError = "settlement_error";
                await store.SaveAsync(state, ct);
                throw;
            }
            if (response.Meta!.Pagination!.HasMore == true) continue;
            state.Cursor = candidate ?? state.Cursor;
            state.SweepInProgress = false;
            state.LastSuccessAt = DateTimeOffset.UtcNow;
            state.LastError = null;
            await store.SaveAsync(state, ct);
            return;
        }
    }
}
