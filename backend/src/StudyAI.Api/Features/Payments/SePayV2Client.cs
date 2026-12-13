using System.Net;
using System.Net.Http.Headers;

namespace StudyAI.Features.Payments;

/// <summary>Read-only SePay LIVE API transport. Never place the token in a URL or error message.</summary>
public sealed class SePayV2Client(HttpClient http)
{
    public async Task<SePayV2Page> GetPageAsync(string token, Guid bankAccountId, Guid? sinceId,
        DateTimeOffset from, int page, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(token) || bankAccountId == Guid.Empty || page < 1)
            throw new ArgumentException("Invalid SePay polling configuration.");

        var date = Uri.EscapeDataString(from.ToOffset(TimeSpan.FromHours(7)).ToString("yyyy-MM-dd HH:mm:ss", System.Globalization.CultureInfo.InvariantCulture));
        var url = $"https://userapi.sepay.vn/v2/transactions?bank_account_id={bankAccountId:D}&transfer_type=in&transaction_date_from={date}&transaction_date_sort=asc&timestamp_format=iso8601&per_page=100&page={page}";
        if (sinceId is { } id) url += $"&since_id={id:D}";
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        using var response = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        if (response.StatusCode == HttpStatusCode.TooManyRequests)
        {
            var delay = response.Headers.RetryAfter?.Delta ?? TimeSpan.FromMinutes(1);
            if (response.Headers.RetryAfter?.Date is { } dateHeader)
                delay = dateHeader - DateTimeOffset.UtcNow;
            throw new SePayRateLimitException(delay > TimeSpan.Zero ? delay : TimeSpan.FromMinutes(1));
        }
        if (!response.IsSuccessStatusCode)
            throw new HttpRequestException($"SePay API returned HTTP {(int)response.StatusCode}.", null, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        return SePayV2Page.Parse(body, page);
    }
}

public sealed class SePayRateLimitException(TimeSpan retryAfter) : Exception("SePay API rate limit reached.")
{
    public TimeSpan RetryAfter { get; } = retryAfter;
}
