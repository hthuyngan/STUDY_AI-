using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace StudyAI.Features.Student;

[ApiController, Route("api/v1/wallet"), Authorize(Roles = "learner,teacher")]
public sealed class WalletController(IWalletQueryService walletQueryService) : ControllerBase
{
    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "";

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(UserId)) return Unauthorized();
        return Ok(await walletQueryService.GetWalletSummaryAsync(UserId, ct));
    }

    [HttpGet("transactions")]
    public async Task<IActionResult> Transactions([FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        if (page < 1 || pageSize is < 1 or > 100) return BadRequest(new { detail = "Phân trang không hợp lệ." });
        return Ok(await walletQueryService.GetTransactionsAsync(UserId, page, pageSize, ct));
    }
}
