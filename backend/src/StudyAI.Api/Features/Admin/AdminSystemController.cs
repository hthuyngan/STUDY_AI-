using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StudyAI.Data;

namespace StudyAI.Features.Admin;

[ApiController]
[Route("api/v1/admin/system")]
[Authorize(Policy = "AdminOnly")]
public class AdminSystemController : ControllerBase
{
    private readonly IAdminSystemService _systemService;

    public AdminSystemController(IAdminSystemService systemService)
    {
        _systemService = systemService;
    }

    [HttpGet("health")]
    public async Task<IActionResult> GetSystemHealth(CancellationToken ct = default)
    {
        var result = await _systemService.GetSystemStatusAsync(ct);
        return Ok(result);
    }

    [HttpGet("testing-runtime-verification")]
    public IActionResult GetTestingRuntimeVerification(
        [FromServices] IHostEnvironment env,
        [FromServices] IConfiguration configuration)
    {
        if (!env.IsEnvironment("Testing"))
        {
            return Ok(new
            {
                isTesting = false,
                environment = env.EnvironmentName,
                isIsolatedCleanDatabase = false,
                databaseName = (string?)null
            });
        }

        var dbMeta = DatabaseSafetyGuard.GetSafeDatabaseMetadata(configuration.GetConnectionString("DefaultConnection"));
        var isClean = DatabaseSafetyGuard.IsAuthorizedTestDatabase(dbMeta.DatabaseName);
        return Ok(new
        {
            isTesting = true,
            environment = env.EnvironmentName,
            isIsolatedCleanDatabase = isClean,
            databaseName = isClean ? dbMeta.DatabaseName : null
        });
    }
}