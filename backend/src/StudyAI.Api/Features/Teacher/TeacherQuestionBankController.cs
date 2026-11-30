using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace StudyAI.Features.Teacher;

[ApiController]
[Authorize(Roles = "teacher,admin")]
[Route("api/v1/teacher/question-bank")]
public sealed class TeacherQuestionBankController(StudyAIDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] string? search, [FromQuery] int page = 1, CancellationToken ct = default)
    {
        const int pageSize = 20;
        if (page is < 1 or > int.MaxValue / pageSize || search?.Length > 200)
            return BadRequest(new { detail = "Thông tin tìm kiếm không hợp lệ." });

        var questions = db.ContentQuestions.AsNoTracking()
            .Where(q => !q.IsDeleted && q.Status == "published" &&
                (q.Grade == null || q.Grade == ProductScope.Grade) &&
                (q.SubjectId == ProductScope.SubjectId ||
                    (q.SubjectId == null && q.Lesson != null && q.Lesson.Chapter != null &&
                        q.Lesson.Chapter.SubjectId == ProductScope.SubjectId)));

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            questions = questions.Where(q => q.Prompt.Contains(term) ||
                (q.Topic != null && q.Topic.Contains(term)) ||
                (q.Code != null && q.Code.Contains(term)));
        }

        var total = await questions.CountAsync(ct);
        var items = await questions.OrderBy(q => q.OrderIndex).ThenBy(q => q.Id)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(q => new { q.Id, q.Code, q.Prompt, q.Topic, q.Type, q.Difficulty })
            .ToListAsync(ct);
        return Ok(new { items, total, page, pageSize });
    }
}
