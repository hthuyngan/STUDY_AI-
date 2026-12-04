using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Models;

namespace StudyAI.Features.Student;

[ApiController, Route("api/v1/wallet"), Authorize(Roles = "learner")]
public sealed class WalletController(StudyAIDbContext db) : ControllerBase
{
    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "";

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(UserId)) return Unauthorized();
        var wallet = await GetOrCreateWalletAsync(ct);
        await db.SaveChangesAsync(ct);
        var credit = await db.WalletTransactions.Where(x => x.WalletId == wallet.Id && x.Type == "credit").SumAsync(x => (decimal?)x.AmountVnd, ct) ?? 0m;
        var debit = await db.WalletTransactions.Where(x => x.WalletId == wallet.Id && x.Type == "debit").SumAsync(x => (decimal?)x.AmountVnd, ct) ?? 0m;
        return Ok(new { wallet.Id, balanceVnd = wallet.BalanceVnd, totalDepositedVnd = credit, totalSpentVnd = debit, currency = "VND" });
    }

    [HttpGet("transactions")]
    public async Task<IActionResult> Transactions([FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        if (page < 1 || pageSize is < 1 or > 100) return BadRequest(new { detail = "Phân trang không hợp lệ." });
        var wallet = await db.Wallets.AsNoTracking().SingleOrDefaultAsync(x => x.UserId == UserId, ct);
        if (wallet is null) return Ok(new { items = Array.Empty<WalletTransaction>(), page, pageSize, total = 0 });
        var query = db.WalletTransactions.AsNoTracking().Where(x => x.WalletId == wallet.Id);
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return Ok(new { items, page, pageSize, total });
    }

    private async Task<Wallet> GetOrCreateWalletAsync(CancellationToken ct)
    {
        var wallet = await db.Wallets.SingleOrDefaultAsync(x => x.UserId == UserId, ct);
        if (wallet != null) return wallet;
        wallet = new Wallet { Id = $"wal_{Guid.NewGuid():N}", UserId = UserId, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow };
        db.Wallets.Add(wallet);
        return wallet;
    }
}
