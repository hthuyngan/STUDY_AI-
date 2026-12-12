using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StudyAI.Features.Admin;

namespace StudyAI.Features.Content;

[ApiController]
[Route("api/v1/content/teachers")]
[Authorize(Roles = "content")]
public class ContentTeachersController(IAdminTeachersService teachersService) : ControllerBase
{
    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? string.Empty;

    [HttpGet]
    public async Task<IActionResult> GetTeachers(
        [FromQuery] string? search = null,
        [FromQuery] string? status = null,
        [FromQuery] string? subject = null,
        CancellationToken ct = default)
        => Ok(await teachersService.GetTeachersAsync(search, status, subject, ct));

    [HttpGet("kpis")]
    public async Task<IActionResult> GetTeacherKpis(CancellationToken ct = default)
        => Ok(await teachersService.GetTeacherKpisAsync(ct));

    [HttpPatch("{id}")]
    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateTeacher(string id, [FromBody] SaveTeacherRequestDto req, CancellationToken ct = default)
        => Ok(await teachersService.UpdateTeacherAsync(id, req, CurrentUserId, ct));
}
