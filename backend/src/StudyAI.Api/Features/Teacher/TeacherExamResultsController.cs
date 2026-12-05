using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace StudyAI.Features.Teacher;

[ApiController]
[Authorize(Roles = "teacher,admin")]
[Route("api/v1/teacher/workspace/exams/{examId}/results")]
public sealed class TeacherExamResultsController(ITeacherExamResultsService service) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List(string examId, CancellationToken ct)
    {
        var actor = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var (found, forbidden, items) = await service.ListAsync(examId, actor, User.IsInRole("admin"), ct);
        if (!found) return NotFound();
        if (forbidden) return Forbid();
        return Ok(items);
    }
}
