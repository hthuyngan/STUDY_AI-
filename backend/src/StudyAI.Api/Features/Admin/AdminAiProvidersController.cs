using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StudyAI.Features.AI;

namespace StudyAI.Features.Admin;

[ApiController]
[Authorize(Policy = "AdminOnly")]
[Route("api/v1/admin/ai/providers")]
public sealed class AdminAiProvidersController(IAiProviderManagementService service) : ControllerBase
{
    private string Actor => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "admin";

    [HttpGet]
    public Task<AiProviderManagementDto> Get(CancellationToken ct) => service.GetAsync(ct);

    [HttpPut("{id}")]
    public async Task<IActionResult> Save(string id, [FromBody] SaveAiProviderRequest request, CancellationToken ct)
    {
        try { return Ok(await service.SaveAsync(id, request, Actor, ct)); }
        catch (ArgumentException ex) { return BadRequest(new { detail = ex.Message }); }
        catch (HttpRequestException ex) { return ProviderFailure(ex); }
    }

    [HttpPost("{id}/models")]
    public async Task<IActionResult> Models(string id, [FromBody] AiProviderModelsRequest request, CancellationToken ct)
    {
        try { return Ok(await service.DiscoverModelsAsync(id, request, ct)); }
        catch (KeyNotFoundException ex) { return NotFound(new { detail = ex.Message }); }
        catch (ArgumentException ex) { return BadRequest(new { detail = ex.Message }); }
        catch (HttpRequestException ex) { return ProviderFailure(ex); }
        catch (InvalidOperationException ex) { return BadRequest(new { detail = ex.Message }); }
    }

    [HttpPost("{id}/test")]
    public async Task<IActionResult> Test(string id, [FromBody] AiProviderTestRequest request, CancellationToken ct)
    {
        try { return Ok(await service.TestAsync(id, request, Actor, ct)); }
        catch (KeyNotFoundException ex) { return NotFound(new { detail = ex.Message }); }
        catch (TooManyRequestsException ex) { return StatusCode(429, new { detail = ex.Message }); }
        catch (HttpRequestException ex) { return ProviderFailure(ex); }
        catch (InvalidOperationException ex) { return BadRequest(new { detail = ex.Message }); }
    }

    [HttpPost("{id}/activate")]
    public async Task<IActionResult> Activate(string id, CancellationToken ct)
    {
        try { return Ok(await service.ActivateAsync(id, Actor, ct)); }
        catch (KeyNotFoundException ex) { return NotFound(new { detail = ex.Message }); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    [HttpPatch("{id}/enabled")]
    public async Task<IActionResult> SetEnabled(string id, [FromBody] SetAiProviderEnabledRequest request, CancellationToken ct)
    {
        try { return Ok(await service.SetEnabledAsync(id, request.Enabled, Actor, ct)); }
        catch (KeyNotFoundException ex) { return NotFound(new { detail = ex.Message }); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    private ObjectResult ProviderFailure(HttpRequestException ex)
    {
        var failure = ex as AiProviderCallException;
        var code = failure?.FailureCode ?? "provider_unavailable";
        var status = code is "rate_limited" or "quota_exceeded" ? 429
            : code is "provider_unavailable" ? 502 : 400;
        return StatusCode(status, new { code, detail = ex.Message, providerStatus = ex.StatusCode is null ? (int?)null : (int)ex.StatusCode });
    }
}

public sealed record SetAiProviderEnabledRequest(bool Enabled);
