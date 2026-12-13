using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using StudyAI.Data;

namespace StudyAI.Features.Teacher;

public interface ITeacherExamResultsService
{
    Task<(bool Found, bool Forbidden, object? Items)> ListAsync(string examId, string? actorId, bool isAdmin, CancellationToken ct);
}

public sealed class TeacherExamResultsService(StudyAIDbContext db) : ITeacherExamResultsService
{
    public async Task<(bool Found, bool Forbidden, object? Items)> ListAsync(string examId, string? actorId, bool isAdmin, CancellationToken ct)
    {
        var exam = await db.TeacherExams.AsNoTracking().FirstOrDefaultAsync(e => e.Id == examId, ct);
        if (exam == null) return (false, false, null);
        if (!isAdmin)
        {
            var ownerId = exam.CourseId is { } courseId
                ? await db.TeacherCourses.AsNoTracking().Where(c => c.Id == courseId).Select(c => c.TeacherId).SingleOrDefaultAsync(ct)
                : exam.TeacherId;
            if (ownerId is null || ownerId != actorId) return (true, true, null);
        }
        var attempts = await db.AssessmentAttempts.AsNoTracking()
            .Where(a => a.AssessmentId == exam.SourceAssessmentId && a.CompletionStatus == "completed" &&
                a.SuspendDataJson != null && a.SuspendDataJson.Contains(examId))
            .OrderByDescending(a => a.StartedAt).ToListAsync(ct);
        var items = attempts.Where(a => JsonNode.Parse(a.SuspendDataJson!)?["teacherExamId"]?.GetValue<string>() == examId)
            .Select(a => new
            {
                a.Id,
                a.UserId,
                a.StartedAt,
                a.CompletedAt,
                a.CompletionStatus,
                a.ScoreScaled,
                a.ScoreRaw,
                a.ScoreMax
            }).ToList();
        return (true, false, items);
    }
}
