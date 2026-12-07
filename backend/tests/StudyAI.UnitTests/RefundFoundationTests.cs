using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Features.Payments;
using Xunit;

namespace StudyAI.UnitTests;

public class RefundFoundationTests
{
    private static StudyAIDbContext CreateDb()
    {
        var opts = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase($"refund_test_{Guid.NewGuid():N}")
            .Options;
        return new StudyAIDbContext(opts);
    }

    [Fact]
    public async Task CreateRequest_IsIdempotent_And_PreventsOverRefund_And_ExecutionIsGated()
    {
        await using var db = CreateDb();
        db.PaymentOrders.Add(new PaymentOrder
        {
            Id = "pay_1",
            UserId = "u_1",
            Purpose = "wallet_topup",
            AmountVnd = 100_000,
            Status = "confirmed",
            TransferReference = "REF1",
            IdempotencyKey = "k1"
        });
        await db.SaveChangesAsync();

        var svc = new RefundService(db);

        // 1. Create request
        var r1 = await svc.CreateRequestAsync("u_1", new CreateRefundRequestDto("pay_1", 60_000, "wallet", "Chuyển nhầm số tiền"), "idem_1", CancellationToken.None);
        Assert.Equal("pending_policy_gate", r1.Status);
        Assert.Equal(60_000, r1.AmountVnd);

        // 2. Idempotent replay returns same entity
        var r1Replay = await svc.CreateRequestAsync("u_1", new CreateRefundRequestDto("pay_1", 60_000, "wallet", "Chuyển nhầm số tiền"), "idem_1", CancellationToken.None);
        Assert.Equal(r1.Id, r1Replay.Id);

        // 3. Over-refund (> 40,000 remaining) is rejected
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.CreateRequestAsync("u_1", new CreateRefundRequestDto("pay_1", 50_000, "wallet", "Yêu cầu vượt quá"), "idem_2", CancellationToken.None));

        // 4. Monetary execution is safely gated
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            svc.ExecuteGatedRefundAsync("admin_1", r1.Id, CancellationToken.None));
    }

    [Fact]
    public async Task CreateAndReject_WriteRefundAuditTransitions()
    {
        await using var db = CreateDb();
        db.PaymentOrders.Add(new PaymentOrder { Id = "pay_audit", UserId = "u_audit", Purpose = "wallet_topup", AmountVnd = 1000, Status = "confirmed", TransferReference = "REF-AUDIT", IdempotencyKey = "k-audit" });
        await db.SaveChangesAsync();
        var svc = new RefundService(db);
        var request = await svc.CreateRequestAsync("u_audit", new CreateRefundRequestDto("pay_audit", 500, "wallet", "Audit reason"), "idem-audit", CancellationToken.None);
        await svc.RejectRequestAsync("admin_audit", request.Id, "Rejected by policy", CancellationToken.None);
        var audits = await db.StaffAuditLogs.OrderBy(x => x.CreatedAt).ToListAsync();
        Assert.Equal(2, audits.Count);
        Assert.Contains(audits, x => x.Action == "refund_request_created" && x.TargetId == request.Id);
        Assert.Contains(audits, x => x.Action == "refund_request_rejected" && x.ActorUserId == "admin_audit");
    }
}
