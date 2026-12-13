using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace StudyAI.Features.Teacher;

[ApiController]
[Authorize(Roles = "teacher,admin")]
[Route("api/v1/teacher/workspace/exams/{examId}")]
public sealed class TeacherExamResultsController(ITeacherExamResultsService service) : ControllerBase
{
    private string? ActorId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
    private bool IsAdmin => User.IsInRole("admin");

    [HttpGet("results")]
    public async Task<IActionResult> List(string examId, CancellationToken ct)
    {
        var (found, forbidden, items) = await service.ListAsync(examId, ActorId, IsAdmin, ct);
        if (!found) return NotFound();
        if (forbidden) return Forbid();
        return Ok(items);
    }

    [HttpGet("attempts/{attemptId}")]
    public async Task<ActionResult<TeacherExamAttemptDetailDto>> GetAttemptDetail(string examId, string attemptId, CancellationToken ct)
        => Ok(await service.GetAttemptDetailAsync(examId, attemptId, ActorId, IsAdmin, ct));

    [HttpPost("attempts/{attemptId}/grade")]
    public async Task<ActionResult<TeacherExamAttemptDetailDto>> GradeAttempt(string examId, string attemptId, [FromBody] GradeExamAttemptRequestDto req, CancellationToken ct)
        => Ok(await service.GradeAttemptAsync(examId, attemptId, req, ActorId, IsAdmin, ct));
}
