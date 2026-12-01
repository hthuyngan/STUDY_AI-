using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace StudyAI.Features.Student;

[ApiController]
[Authorize(Roles = "learner")]
[Route("api/v1/learner/classroom-exams")]
public sealed class ClassroomExamsController(StudyAIDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();
        var now = DateTimeOffset.UtcNow;
        var items = await db.TeacherExams.AsNoTracking()
            .Where(e => e.Status == "published" && db.ClassroomStudents.Any(s => s.ClassroomId == e.ClassroomId && s.StudentId == userId))
            .OrderByDescending(e => e.CreatedAt)
            .Select(e => new { e.Id, e.Title, e.DurationMinutes, e.OpenAt, e.CloseAt, e.PublishResults,
                isOpen = (e.OpenAt == null || e.OpenAt <= now) && (e.CloseAt == null || e.CloseAt > now) })
            .ToListAsync(ct);
        return Ok(items);
    }
}
