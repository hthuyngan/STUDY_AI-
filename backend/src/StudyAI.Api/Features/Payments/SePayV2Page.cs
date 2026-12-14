using System.Text.Json;
using System.Text.Json.Serialization;

namespace StudyAI.Features.Payments;

/// <summary>A strictly validated page from SePay; incomplete pages must never advance a cursor.</summary>
public sealed class SePayV2Page
{
    [JsonPropertyName("status")] public string? Status { get; init; }
    [JsonPropertyName("data")] public List<SePayV2Transaction>? Data { get; init; }
    [JsonPropertyName("meta")] public SePayV2Meta? Meta { get; init; }

    public static SePayV2Page Parse(string json, int requestedPage)
    {
        var result = JsonSerializer.Deserialize<SePayV2Page>(json)
            ?? throw new InvalidDataException("Empty SePay response.");
        var pagination = result.Meta?.Pagination;
        var emptyFirstPage = requestedPage == 1 && result.Data is { Count: 0 } &&
            pagination is { CurrentPage: 1, LastPage: 0, HasMore: false };
        if (result.Status != "success" || result.Data is null || pagination is null ||
            (!emptyFirstPage && (
                pagination.CurrentPage != requestedPage || pagination.LastPage < requestedPage ||
                pagination.HasMore != (requestedPage < pagination.LastPage) ||
                (pagination.HasMore == true && result.Data.Count == 0))) ||
            result.Data.Any(x => x is null || x.Id == Guid.Empty))
            throw new InvalidDataException("Incomplete or inconsistent SePay pagination.");
        return result;
    }
}

public sealed class SePayV2Meta
{
    [JsonPropertyName("pagination")] public SePayV2Pagination? Pagination { get; init; }
}

public sealed class SePayV2Pagination
{
    [JsonPropertyName("current_page")] public int CurrentPage { get; init; }
    [JsonPropertyName("last_page")] public int LastPage { get; init; }
    [JsonPropertyName("has_more")] public bool? HasMore { get; init; }
}
