using StudyAI.Models;

namespace StudyAI.Features.Payments;

public static class SePayConfigurationReadiness
{
    public static bool IsReady(bool enabled, string? apiKey, string? expectedAccountNumber) =>
        enabled && !string.IsNullOrWhiteSpace(apiKey) && !string.IsNullOrWhiteSpace(expectedAccountNumber);

    public static bool MatchesReceivingAccount(BankAccountConfig? bank, string? expectedAccountNumber) =>
        bank is { IsActive: true } && !string.IsNullOrWhiteSpace(expectedAccountNumber) &&
        string.Equals(bank.AccountNumber?.Trim(), expectedAccountNumber.Trim(), StringComparison.OrdinalIgnoreCase);
}

public interface IPaymentProviderAdapter
{
    string Mode { get; }
    PaymentInstructions CreateInstructions(PaymentOrder order);
}

public sealed record PaymentInstructions(
    string OrderId,
    decimal AmountVnd,
    string TransferReference,
    DateTimeOffset ExpiresAt,
    string Mode,
    bool Simulated,
    string? BankBin = null,
    string? AccountNumber = null,
    string? AccountHolder = null,
    string? QrImageUrl = null,
    string? Instructions = null);

public sealed class DemoPaymentProviderAdapter : IPaymentProviderAdapter
{
    public string Mode => "demo";

    public PaymentInstructions CreateInstructions(PaymentOrder order)
    {
        if (order.PaymentSnapshot != "{\"mode\":\"demo\"}")
            throw new InvalidOperationException("This order is not a simulated Demo payment.");

        return new(order.Id, order.AmountVnd, order.TransferReference, order.ExpiresAt,
            Mode, true, Instructions: "Đây là thanh toán mô phỏng. Không chuyển tiền thật.");
    }
}

public sealed class VietQrPaymentProviderAdapter : IPaymentProviderAdapter
{
    public string Mode => "live";

    public PaymentInstructions CreateInstructions(PaymentOrder order)
    {
        if (order.PaymentSnapshot == "{\"mode\":\"demo\"}")
            throw new InvalidOperationException("A Demo order cannot be sent to the LIVE payment provider.");

        var transferContent = order.TransferReference.StartsWith("SEVQR", StringComparison.OrdinalIgnoreCase)
            ? order.TransferReference : $"SEVQR {order.TransferReference}";
        var payload = $"https://img.vietqr.io/image/{Uri.EscapeDataString(order.BankBinSnapshot)}-{Uri.EscapeDataString(order.AccountNumberSnapshot)}-compact2.png?amount={order.AmountVnd:0}&addInfo={Uri.EscapeDataString(transferContent)}&accountName={Uri.EscapeDataString(order.AccountHolderSnapshot)}";
        return new(order.Id, order.AmountVnd, transferContent, order.ExpiresAt,
            Mode, false, order.BankBinSnapshot, order.AccountNumberSnapshot,
            order.AccountHolderSnapshot, payload);
    }
}

public static class PaymentProviderAdapterFactory
{
    private static readonly IPaymentProviderAdapter Demo = new DemoPaymentProviderAdapter();
    private static readonly IPaymentProviderAdapter Live = new VietQrPaymentProviderAdapter();

    public static IPaymentProviderAdapter For(PaymentOrder order) =>
        order.PaymentSnapshot == "{\"mode\":\"demo\"}" ? Demo : Live;
}

public sealed record SePayWebhookPayload(
    long Id,
    string Gateway,
    string TransactionDate,
    string AccountNumber,
    string? SubAccount,
    string? Code,
    string Content,
    string TransferType,
    decimal TransferAmount,
    decimal Accumulated,
    string? ReferenceCode,
    string? Description);

public static class SePayWebhookSecurity
{
    public static bool VerifyApiKey(string? authorizationHeader, string? configuredApiKey)
    {
        if (string.IsNullOrWhiteSpace(authorizationHeader) || string.IsNullOrWhiteSpace(configuredApiKey))
            return false;

        const string prefix = "Apikey ";
        if (!authorizationHeader.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
            return false;

        var provided = authorizationHeader[prefix.Length..].Trim();
        var expected = configuredApiKey.Trim();
        var providedBytes = System.Text.Encoding.UTF8.GetBytes(provided);
        var expectedBytes = System.Text.Encoding.UTF8.GetBytes(expected);
        return providedBytes.Length == expectedBytes.Length &&
               System.Security.Cryptography.CryptographicOperations.FixedTimeEquals(providedBytes, expectedBytes);
    }

    public static string? ExtractTransferReference(SePayWebhookPayload payload)
    {
        // SePay may populate Code independently of the complete transfer content.
        // Prefer the full new reference, while retaining support for existing ST orders.
        var text = $"{payload.Content} {payload.Description}".ToUpperInvariant();
        var newReference = System.Text.RegularExpressions.Regex.Match(text, @"(?<![A-Z0-9])(SEVQRST[A-Z0-9]{10,20})(?![A-Z0-9])");
        if (newReference.Success) return newReference.Groups[1].Value;
        if (!string.IsNullOrWhiteSpace(payload.Code))
        {
            var code = new string(payload.Code.Trim().Where(char.IsLetterOrDigit).Select(char.ToUpperInvariant).ToArray());
            if (System.Text.RegularExpressions.Regex.IsMatch(code, @"^(?:SEVQR)?ST[A-Z0-9]{10,20}$")) return code;
        }
        var match = System.Text.RegularExpressions.Regex.Match(text, @"(?<![A-Z0-9])(ST[A-Z0-9]{10,20})(?![A-Z0-9])");
        return match.Success ? match.Groups[1].Value : null;
    }
}
