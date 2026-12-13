using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using StudyAI.Data;

namespace StudyAI.Features.Teacher;

public interface ITeacherExamResultsService
{
    Task<(bool Found, bool Forbidden, object? Items)> ListAsync(string examId, string? actorId, bool isAdmin, CancellationToken ct);
}

public sealed record TeacherExamResultDto(
    string Id, string StudentName, string CompletionStatus, double? ScoreOutOfTen, DateTimeOffset? CompletedAt);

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
        var matchingAttempts = attempts
            .Where(a => JsonNode.Parse(a.SuspendDataJson!)?["teacherExamId"]?.GetValue<string>() == examId)
            .ToList();
        var studentIds = matchingAttempts.Select(a => a.UserId).Distinct().ToArray();
        var studentNames = await db.Users.AsNoTracking()
            .Where(user => studentIds.Contains(user.Id))
            .Select(user => new { user.Id, user.DisplayName })
            .ToDictionaryAsync(user => user.Id, user => user.DisplayName, ct);
        var items = matchingAttempts.Select(attempt => new TeacherExamResultDto(
            attempt.Id,
            studentNames.GetValueOrDefault(attempt.UserId) ?? "Học sinh",
            attempt.CompletionStatus,
            ScoreOutOfTen(attempt.ScoreRaw, attempt.ScoreMax, attempt.ScoreScaled),
            attempt.CompletedAt)).ToList();
        return (true, false, items);
    }

    private static double? ScoreOutOfTen(double? scoreRaw, double scoreMax, double? scoreScaled)
    {
        if (scoreRaw.HasValue && scoreMax > 0)
            return Math.Round(Math.Clamp(scoreRaw.Value / scoreMax * 10d, 0d, 10d), 2);
        if (!scoreScaled.HasValue) return null;
        var normalized = scoreScaled.Value <= 1d ? scoreScaled.Value * 10d : scoreScaled.Value;
        return Math.Round(Math.Clamp(normalized, 0d, 10d), 2);
    }
}
