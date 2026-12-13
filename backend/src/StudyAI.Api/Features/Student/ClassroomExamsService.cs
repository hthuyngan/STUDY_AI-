using Microsoft.EntityFrameworkCore;
using StudyAI.Data;

namespace StudyAI.Features.Student;

public interface IClassroomExamsService
{
    Task<object> ListAsync(string userId, CancellationToken ct);
}

public sealed class ClassroomExamsService(StudyAIDbContext db) : IClassroomExamsService
{
    public async Task<object> ListAsync(string userId, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        return await db.TeacherExams.AsNoTracking()
            .Where(e => e.Status == "published" && (
                (e.CourseId != null && db.CourseEnrollments.Any(ce => ce.CourseId == e.CourseId && ce.StudentId == userId && (ce.Status == "active" || ce.Status == "settled"))) ||
                (e.CourseId == null && e.ClassroomId != null && db.ClassroomStudents.Any(s => s.ClassroomId == e.ClassroomId && s.StudentId == userId))))
            .OrderByDescending(e => e.CreatedAt)
            .Select(e => new
            {
                e.Id,
                e.Title,
                e.DurationMinutes,
                e.OpenAt,
                e.CloseAt,
                e.PublishResults,
                isOpen = (e.OpenAt == null || e.OpenAt <= now) && (e.CloseAt == null || e.CloseAt > now)
            })
            .ToListAsync(ct);
    }
}
