using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;

namespace StudyAI.Features.Payments;

public sealed record SePayBankAccountItem(
    Guid Id,
    string AccountNumber,
    string AccountHolderName,
    string BankShortName,
    string BankFullName,
    string BankBin,
    bool Active);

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
        if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden)
            throw new SePayAuthException("API Token SePay không hợp lệ hoặc đã hết hiệu lực.");
        if (!response.IsSuccessStatusCode)
            throw new HttpRequestException($"SePay API returned HTTP {(int)response.StatusCode}.", null, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        return SePayV2Page.Parse(body, page);
    }

    public async Task<IReadOnlyList<SePayBankAccountItem>> GetBankAccountsAsync(string token, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(token))
            throw new ArgumentException("API Token SePay không được để trống.");

        const string url = "https://userapi.sepay.vn/v2/bank-accounts?page=1&per_page=50";
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token.Trim());
        using var response = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        if (response.StatusCode == HttpStatusCode.TooManyRequests)
        {
            var delay = response.Headers.RetryAfter?.Delta ?? TimeSpan.FromMinutes(1);
            if (response.Headers.RetryAfter?.Date is { } dateHeader)
                delay = dateHeader - DateTimeOffset.UtcNow;
            throw new SePayRateLimitException(delay > TimeSpan.Zero ? delay : TimeSpan.FromMinutes(1));
        }
        if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden)
            throw new SePayAuthException("API Token SePay không hợp lệ hoặc đã hết hiệu lực.");
        if (!response.IsSuccessStatusCode)
            throw new HttpRequestException($"SePay API returned HTTP {(int)response.StatusCode}.", null, response.StatusCode);

        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        return ParseBankAccounts(body);
    }

    public static IReadOnlyList<SePayBankAccountItem> ParseBankAccounts(string body)
    {
        using var doc = JsonDocument.Parse(body);
        var root = doc.RootElement;
        if (root.ValueKind != JsonValueKind.Object)
            throw new InvalidDataException("Phản hồi danh sách tài khoản từ SePay không hợp lệ.");

        if (root.TryGetProperty("status", out var statusEl) &&
            statusEl.ValueKind == JsonValueKind.String &&
            !string.Equals(statusEl.GetString(), "success", StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("SePay trả về trạng thái không thành công.");

        if (!root.TryGetProperty("data", out var dataEl) || dataEl.ValueKind != JsonValueKind.Array)
            throw new InvalidDataException("Thiếu danh sách tài khoản ngân hàng từ SePay.");

        var list = new List<SePayBankAccountItem>();
        foreach (var item in dataEl.EnumerateArray())
        {
            if (item.ValueKind != JsonValueKind.Object) continue;
            if (!item.TryGetProperty("id", out var idEl) || !Guid.TryParse(idEl.GetString(), out var id) || id == Guid.Empty)
                continue;

            var accountNumber = ReadString(item, "account_number");
            if (string.IsNullOrWhiteSpace(accountNumber)) continue;

            var holder = ReadString(item, "account_holder_name");
            var shortName = ReadString(item, "bank_short_name");
            var fullName = ReadString(item, "bank_full_name");
            var bin = ReadString(item, "bank_bin");
            var active = true;
            if (item.TryGetProperty("active", out var activeEl))
            {
                active = activeEl.ValueKind switch
                {
                    JsonValueKind.True => true,
                    JsonValueKind.False => false,
                    JsonValueKind.Number => activeEl.TryGetInt32(out var num) && num != 0,
                    JsonValueKind.String => activeEl.GetString() is "1" or "true" or "True",
                    _ => true
                };
            }

            list.Add(new SePayBankAccountItem(id, accountNumber, holder, shortName, fullName, bin, active));
        }

        return list;
    }

    private static string ReadString(JsonElement obj, string prop) =>
        obj.TryGetProperty(prop, out var el) && el.ValueKind == JsonValueKind.String
            ? (el.GetString()?.Trim() ?? string.Empty)
            : string.Empty;
}

public sealed class SePayRateLimitException(TimeSpan retryAfter) : Exception("SePay API rate limit reached.")
{
    public TimeSpan RetryAfter { get; } = retryAfter;
}

public sealed class SePayAuthException(string message) : Exception(message);
