using Microsoft.EntityFrameworkCore;
using StudyAI.Data;

namespace StudyAI.Features.Teacher;

public interface ITeacherQuestionBankService
{
    Task<object> ListAsync(string? search, int page, CancellationToken ct);
}

public sealed class TeacherQuestionBankService(StudyAIDbContext db) : ITeacherQuestionBankService
{
    public async Task<object> ListAsync(string? search, int page, CancellationToken ct)
    {
        const int pageSize = 20;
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
        return new { items, total, page, pageSize };
    }
}
