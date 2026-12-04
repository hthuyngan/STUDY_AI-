using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace StudyAI.Features.Payments;

public sealed class PaymentExpiryWorker(
    IServiceScopeFactory scopeFactory,
    ILogger<PaymentExpiryWorker> logger) : BackgroundService
{
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(30);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(PollInterval);
        do
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                var financial = scope.ServiceProvider.GetRequiredService<FinancialService>();
                int expired;
                do
                {
                    expired = await financial.ExpirePendingOrdersAsync(stoppingToken);
                } while (expired == 100 && !stoppingToken.IsCancellationRequested);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception exception)
            {
                logger.LogError(exception, "Payment order expiration batch failed.");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
