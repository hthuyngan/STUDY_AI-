using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Models;

namespace StudyAI.Features.Payments;

public interface IPaymentsQueryService
{
    Task<List<PaymentOrder>> GetMyOrdersAsync(string userId, CancellationToken ct);
    Task<PaymentOrder?> GetMyOrderByIdAsync(string userId, string id, CancellationToken ct);
    Task<PaymentOrder?> GetMyOrderForVietQrAsync(string userId, string id, CancellationToken ct);
    Task<(List<PaymentOrder> Items, int Total)> GetAdminOrdersAsync(string? status, string? q, int page, int pageSize, CancellationToken ct);
    Task<List<PaymentOrder>> GetLateTransfersAsync(CancellationToken ct);
    Task<List<FinancialAuditLog>> GetAuditLogsAsync(string? entityId, CancellationToken ct);
    Task<BankAccountConfig?> GetBankAccountAsync(CancellationToken ct);
}

public sealed class PaymentsQueryService(StudyAIDbContext db) : IPaymentsQueryService
{
    public async Task<List<PaymentOrder>> GetMyOrdersAsync(string userId, CancellationToken ct)
    {
        return await db.PaymentOrders.AsNoTracking().Where(x => x.UserId == userId).OrderByDescending(x => x.CreatedAt).Take(100).ToListAsync(ct);
    }

    public async Task<PaymentOrder?> GetMyOrderByIdAsync(string userId, string id, CancellationToken ct)
    {
        return await db.PaymentOrders.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id && x.UserId == userId, ct);
    }

    public Task<PaymentOrder?> GetMyOrderForVietQrAsync(string userId, string id, CancellationToken ct) =>
        db.PaymentOrders.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id && x.UserId == userId, ct);

    public async Task<(List<PaymentOrder> Items, int Total)> GetAdminOrdersAsync(string? status, string? q, int page, int pageSize, CancellationToken ct)
    {
        var query = db.PaymentOrders.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(x => x.Status == status);
        if (!string.IsNullOrWhiteSpace(q)) query = query.Where(x => x.Id.Contains(q) || x.UserId.Contains(q) || x.TransferReference.Contains(q));
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(x => x.CreatedAt).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return (items, total);
    }

    public Task<List<PaymentOrder>> GetLateTransfersAsync(CancellationToken ct) =>
        db.PaymentOrders.AsNoTracking().Where(x => x.Status == "expired" || x.Status == "cancelled").OrderByDescending(x => x.CreatedAt).Take(500).ToListAsync(ct);

    public Task<List<FinancialAuditLog>> GetAuditLogsAsync(string? entityId, CancellationToken ct)
    {
        var query = db.FinancialAuditLogs.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(entityId)) query = query.Where(x => x.EntityId == entityId);
        return query.OrderByDescending(x => x.CreatedAt).Take(500).ToListAsync(ct);
    }

    public Task<BankAccountConfig?> GetBankAccountAsync(CancellationToken ct) =>
        db.BankAccountConfigs.AsNoTracking().SingleOrDefaultAsync(x => x.Id == 1, ct);

}
