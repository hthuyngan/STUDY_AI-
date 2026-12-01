using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Text.Json.Nodes;

namespace StudyAI.Features.Teacher;

[ApiController]
[Authorize(Roles = "teacher,admin")]
[Route("api/v1/teacher/workspace/exams/{examId}/results")]
public sealed class TeacherExamResultsController(StudyAIDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List(string examId, CancellationToken ct)
    {
        var actor = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var exam = await db.TeacherExams.AsNoTracking().FirstOrDefaultAsync(e => e.Id == examId, ct);
        if (exam == null) return NotFound();
        if (!User.IsInRole("admin") && exam.TeacherId != actor) return Forbid();
        var attempts = await db.AssessmentAttempts.AsNoTracking()
            .Where(a => a.AssessmentId == exam.SourceAssessmentId && a.SuspendDataJson != null && a.SuspendDataJson.Contains(examId))
            .OrderByDescending(a => a.StartedAt).ToListAsync(ct);
        var items = attempts.Where(a => JsonNode.Parse(a.SuspendDataJson!)?["teacherExamId"]?.GetValue<string>() == examId)
            .Select(a => new { a.Id, a.UserId, a.StartedAt, a.CompletedAt, a.CompletionStatus,
                a.ScoreScaled, a.ScoreRaw, a.ScoreMax }).ToList();
        return Ok(items);
    }
}
