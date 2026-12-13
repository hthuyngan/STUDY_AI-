using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Models;

namespace StudyAI.Features.Payments;

/// <summary>Durable non-secret checkpoint for one polling configuration.</summary>
public sealed class SePayPollingState
{
    public Guid AccountId { get; set; }
    public DateTimeOffset StartFrom { get; set; }
    public Guid? Cursor { get; set; }
    public bool SweepInProgress { get; set; }
    public DateTimeOffset NextRequestAt { get; set; }
    public DateTimeOffset? LastSuccessAt { get; set; }
    public string? LastError { get; set; }
}

public sealed class SePayPollingStateStore(StudyAIDbContext db)
{
    public const string SettingId = "sepay_polling_v2";

    public async Task<SePayPollingState> LoadAsync(Guid accountId, DateTimeOffset startFrom, CancellationToken ct)
    {
        var setting = await db.SystemSettings.SingleOrDefaultAsync(x => x.Id == SettingId, ct);
        if (setting is null)
        {
            return new SePayPollingState { AccountId = accountId, StartFrom = startFrom };
        }
        var state = JsonSerializer.Deserialize<SePayPollingState>(setting.Payload)
            ?? throw new InvalidDataException("Polling checkpoint is invalid.");
        if (state.AccountId != accountId || state.StartFrom != startFrom)
            throw new InvalidOperationException("Polling configuration does not match its saved checkpoint.");
        return state;
    }

    public async Task SaveAsync(SePayPollingState state, CancellationToken ct)
    {
        var setting = await db.SystemSettings.SingleOrDefaultAsync(x => x.Id == SettingId, ct);
        if (setting is null)
        {
            setting = new SystemSetting { Id = SettingId };
            db.SystemSettings.Add(setting);
        }
        setting.Payload = JsonSerializer.Serialize(state);
        setting.Version = Guid.NewGuid().ToString("N");
        setting.UpdatedAt = DateTimeOffset.UtcNow;
        setting.UpdatedBy = "sepay_polling";
        await db.SaveChangesAsync(ct);
    }
}
