using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Security;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Admin;
using StudyAI.Models;

namespace StudyAI.UnitTests;

public sealed class AdminRemediationV3Tests
{
    [Fact]
    public async Task GlobalWallets_ArePagedFilteredAndNullSafe()
    {
        await using var db = CreateDb();
        db.Users.AddRange(UserRow("u1", "active", "A"), UserRow("u2", "suspended", null), UserRow("u3", "disabled", "C"));
        db.Wallets.AddRange(WalletRow("w1", "u1", 300), WalletRow("w2", "u2", 100), WalletRow("w3", "u3", 200));
        await db.SaveChangesAsync();
        var result = await Service(db).ListWalletsAsync(null, 1, 1, "suspended", "balance", "desc");
        using var json = JsonDocument.Parse(JsonSerializer.Serialize(result));
        var root = json.RootElement;
        Assert.Equal(1, root.GetProperty("total").GetInt32());
        Assert.Equal(1, root.GetProperty("items").GetArrayLength());
        Assert.Equal(JsonValueKind.Null, root.GetProperty("items")[0].GetProperty("user").GetProperty("DisplayName").ValueKind);
        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ValidationException>(() => Service(db).ListWalletsAsync(null, 1, 20, "unknown", null, null));
    }

    [Fact]
    public async Task StatusReason_IsStoredInAuditAndStatusChangeIsAtomic()
    {
        await using var db = CreateDb();
        db.Users.AddRange(UserRow("admin", "active", "Admin", "admin"), UserRow("learner", "active", "Learner"));
        db.RefreshSessions.Add(new RefreshSession { Id = "session1", UserId = "learner", TokenHash = "hash", ExpiresAt = DateTimeOffset.UtcNow.AddDays(1), CreatedAt = DateTimeOffset.UtcNow });
        await db.SaveChangesAsync();
        await Service(db).UpdateUserStatusAsync("learner", new UpdateStatusRequestDto { Status = "suspended", Reason = "Policy review" }, "admin");
        var audit = await db.StaffAuditLogs.SingleAsync();
        Assert.Contains("Policy review", audit.Payload);
        Assert.NotNull((await db.RefreshSessions.SingleAsync()).RevokedAt);
        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ValidationException>(() => Service(db).UpdateUserStatusAsync("learner", new UpdateStatusRequestDto { Status = "active", Reason = new string('x', 501) }, "admin"));
    }

    private static StudyAIDbContext CreateDb() => new(new DbContextOptionsBuilder<StudyAIDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
    private static AdminUsersService Service(StudyAIDbContext db) => new(db, new TestPasswordHasher(), new TestAuditWriter(), new TestClock(), new TestIds());
    private static User UserRow(string id, string status, string? name, string role = "learner") => new() { Id = id, Status = status, DisplayName = name, Role = role, Email = id + "@test.local", CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow };
    private static Wallet WalletRow(string id, string user, decimal balance) => new() { Id = id, UserId = user, BalanceVnd = balance, UpdatedAt = DateTimeOffset.UtcNow };
    private sealed class TestClock : IClock { public DateTimeOffset UtcNow => DateTimeOffset.UtcNow; }
    private sealed class TestIds : IIdGenerator { public string NewId() => Guid.NewGuid().ToString("N"); public string NewId(string prefix) => prefix + "_" + NewId(); }
    private sealed class TestPasswordHasher : IPasswordHasher { public string HashPassword(string plainPassword) => plainPassword; public bool VerifyPassword(string plainPassword, string hashedPassword) => plainPassword == hashedPassword; }
    private sealed class TestAuditWriter : IAuditWriter { public Task WriteStaffAuditAsync(string action, string targetType, string? targetId = null, string? beforeState = null, string? afterState = null, CancellationToken cancellationToken = default) => Task.CompletedTask; }
}
