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
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        return Ok(await teachersService.GetContentTeachersPageAsync(search, status, subject, page, pageSize, ct));
    }

    [HttpGet("kpis")]
    public async Task<IActionResult> GetTeacherKpis(CancellationToken ct = default)
        => Ok(await teachersService.GetTeacherKpisAsync(ct));

    [HttpPatch("{id}")]
    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateTeacher(string id, [FromBody] SaveTeacherRequestDto req, CancellationToken ct = default)
    {
        if (req.Name?.Length > 160 || req.Subject?.Length > 100 || req.Phone?.Length > 40 ||
            req.Qualifications?.Length > 4000 || req.Bio?.Length > 4000 || req.ExperienceYears is < 0 or > 60)
            return BadRequest(new { detail = "Thông tin hồ sơ vượt giới hạn cho phép." });

        // Content Managers may maintain the professional profile only. Account
        // identity, email, password and enable/disable controls remain Admin-owned.
        var profile = new SaveTeacherRequestDto
        {
            Name = req.Name ?? string.Empty,
            Subject = req.Subject ?? string.Empty,
            Phone = req.Phone,
            Qualifications = req.Qualifications,
            ExperienceYears = req.ExperienceYears,
            Bio = req.Bio
        };
        return Ok(await teachersService.UpdateTeacherAsync(id, profile, CurrentUserId, ct));
    }
}
