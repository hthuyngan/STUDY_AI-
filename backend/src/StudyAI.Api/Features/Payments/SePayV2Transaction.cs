using System.Globalization;
using System.Text.Json.Serialization;

namespace StudyAI.Features.Payments;

/// <summary>A transaction returned by SePay API v2. This is not a webhook DTO: its ID is a UUID.</summary>
public sealed record SePayV2Transaction(
    [property: JsonPropertyName("id")] Guid Id,
    [property: JsonPropertyName("transaction_date")] string? TransactionDate,
    [property: JsonPropertyName("account_number")] string? AccountNumber,
    [property: JsonPropertyName("transfer_type")] string? TransferType,
    [property: JsonPropertyName("amount_in")] decimal AmountIn,
    [property: JsonPropertyName("transaction_content")] string? Content,
    [property: JsonPropertyName("reference_number")] string? ReferenceNumber,
    [property: JsonPropertyName("code")] string? Code,
    [property: JsonPropertyName("bank_brand_name")] string? BankBrandName,
    [property: JsonPropertyName("bank_account_id")] Guid BankAccountId)
{
    /// <summary>Reject ambiguous timestamps and incomplete or non-incoming records before financial use.</summary>
    public bool TryValidate(Guid expectedBankAccountId, string expectedAccountNumber, out DateTimeOffset occurredAt)
    {
        occurredAt = default;
        if (Id == Guid.Empty || BankAccountId == Guid.Empty || BankAccountId != expectedBankAccountId ||
            string.IsNullOrWhiteSpace(expectedAccountNumber) ||
            !string.Equals(AccountNumber?.Trim(), expectedAccountNumber.Trim(), StringComparison.Ordinal) ||
            !string.Equals(TransferType, "in", StringComparison.OrdinalIgnoreCase) ||
            AmountIn < 1 || AmountIn != decimal.Truncate(AmountIn) ||
            string.IsNullOrWhiteSpace(Content) || string.IsNullOrWhiteSpace(ReferenceNumber) ||
            string.IsNullOrWhiteSpace(TransactionDate)) return false;

        // SePay v2 timestamp_format=iso8601 promises an explicit UTC offset.
        var timestamp = TransactionDate.Trim();
        if (!(timestamp.EndsWith('Z') || (timestamp.Length >= 6 &&
              (timestamp[^6] == '+' || timestamp[^6] == '-') && timestamp[^3] == ':')))
            return false;
        return DateTimeOffset.TryParse(timestamp, CultureInfo.InvariantCulture,
            DateTimeStyles.None, out occurredAt);
    }
}
