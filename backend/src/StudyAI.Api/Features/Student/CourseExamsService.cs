using Microsoft.EntityFrameworkCore;
using StudyAI.Data;

namespace StudyAI.Features.Student;

public interface ICourseExamsService
{
    Task<object> ListAsync(string userId, CancellationToken ct);
}

public sealed class CourseExamsService(StudyAIDbContext db) : ICourseExamsService
{
    public async Task<object> ListAsync(string userId, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        return await db.TeacherExams.AsNoTracking()
            .Where(e => (e.Status == "published" || e.Status == "closed") && (
                (e.CourseId != null && db.CourseEnrollments.Any(ce => ce.CourseId == e.CourseId && ce.StudentId == userId && (ce.Status == "active" || ce.Status == "settled"))) ||
                false))
            .OrderByDescending(e => e.CreatedAt)
            .Select(e => new
            {
                e.Id,
                CourseId = e.CourseId ?? string.Empty,
                CourseTitle = db.TeacherCourses.Where(course => course.Id == e.CourseId).Select(course => course.Title).FirstOrDefault() ?? "Khóa học",
                e.Title,
                e.DurationMinutes,
                e.OpenAt,
                e.CloseAt,
                e.PublishResults,
                isOpen = e.Status == "published" && (e.OpenAt == null || e.OpenAt <= now) && (e.CloseAt == null || e.CloseAt > now)
            })
            .ToListAsync(ct);
    }
}
