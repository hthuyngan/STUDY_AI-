using System.Security.Claims;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace StudyAI.Features.Content;

[ApiController]
[Route("api/v1/content/curriculum")]
[Authorize(Policy = "ContentAdminOnly")]
public class ContentCurriculumImportController : ControllerBase
{
    private readonly Math12DatasetImportService _math12Importer;
    private readonly IContentImportService _importService;

    public ContentCurriculumImportController(IContentImportService importService, Math12DatasetImportService math12Importer)
    {
        _importService = importService;
        _math12Importer = math12Importer;
    }

    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "admin";

    [HttpPost("dry-run")]
    public async Task<IActionResult> DryRunCurriculumImport([FromBody] JsonObject? body = null, CancellationToken ct = default)
    {
        var result = await _importService.DryRunCurriculumImportAsync(body, ct);
        return Ok(result);
    }

    [HttpPost("apply")]
    public async Task<IActionResult> ApplyCurriculumImport([FromBody] JsonObject? body = null, CancellationToken ct = default)
    {
        var result = await _importService.ApplyCurriculumImportAsync(body, CurrentUserId, ct);
        return Ok(result);
    }

    [HttpPost("audit-cleanup")]
    public async Task<IActionResult> AuditAndCleanupTestCurriculum([FromQuery] bool dryRun = true, CancellationToken ct = default)
    {
        var result = await _importService.AuditAndCleanupTestCurriculumAsync(dryRun, CurrentUserId, ct);
        return Ok(result);
    }

    [HttpPost("math12/production-import")]
    public async Task<IActionResult> ProductionMath12Import([FromBody] Math12ProductionImportRequest request, CancellationToken ct = default)
    {
        var result = await _math12Importer.ImportProductionAsync(request.DataDirectory, CurrentUserId, request.ConfirmedDatabase, request.PackageSha256, request.DryRun, ct);
        return Ok(result);
    }
}

public sealed record Math12ProductionImportRequest(string DataDirectory, string ConfirmedDatabase, string PackageSha256, bool DryRun);
