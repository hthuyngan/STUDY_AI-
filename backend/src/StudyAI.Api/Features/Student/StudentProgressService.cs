using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace StudyAI.Features.Student;

public class StudentProgressService : ILearnerProgressService
{
    private readonly IApplicationDbContext _db;
    private readonly IClock _clock;

    public StudentProgressService(IApplicationDbContext db, IClock clock)
    {
        _db = db;
        _clock = clock;
    }

    private static bool CanAccess(string requestingUserId, string targetUserId, bool isAdmin) =>
        isAdmin || string.Equals(requestingUserId, targetUserId, StringComparison.OrdinalIgnoreCase);

    public async Task<List<LessonProgressResponseDto>> ListUserProgressAsync(
        string requestingUserId,
        string targetUserId,
        bool isAdmin,
        CancellationToken cancellationToken = default)
    {
        if (!CanAccess(requestingUserId, targetUserId, isAdmin))
            throw new ForbiddenException("Bạn không có quyền xem tiến độ học tập của người dùng này.");

        var list = await _db.LessonProgresses
            .Where(p => p.UserId == targetUserId)
            .OrderByDescending(p => p.UpdatedAt)
            .ToListAsync(cancellationToken);

        var hidden = await UnreleasedAttemptIdsAsync(cancellationToken);
        return list.Select(p => FormatLessonProgress(p, hidden)).ToList();
    }

    public async Task<LessonProgressResponseDto> GetSingleProgressAsync(
        string requestingUserId,
        string targetUserId,
        bool isAdmin,
        string lessonId,
        CancellationToken cancellationToken = default)
    {
        if (!CanAccess(requestingUserId, targetUserId, isAdmin))
            throw new ForbiddenException("Bạn không có quyền xem tiến độ học tập của người dùng này.");

        var progress = await _db.LessonProgresses
            .FirstOrDefaultAsync(p => p.UserId == targetUserId && p.LessonId == lessonId, cancellationToken);

        if (progress == null)
            throw new NotFoundException($"Lesson progress for '{lessonId}' not found");

        return FormatLessonProgress(progress, await UnreleasedAttemptIdsAsync(cancellationToken));
    }

    public async Task<LessonProgressResponseDto> PutLessonProgressAsync(
        string requestingUserId,
        string targetUserId,
        bool isAdmin,
        string lessonId,
        LessonProgressCreateOrUpdateDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!CanAccess(requestingUserId, targetUserId, isAdmin))
            throw new ForbiddenException("Bạn không có quyền cập nhật tiến độ học tập của người dùng này.");

        var progress = await _db.LessonProgresses
            .FirstOrDefaultAsync(p => p.UserId == targetUserId && p.LessonId == lessonId, cancellationToken);

        // A published lesson assessment is required; drafts and exam templates are not used for lesson progress.
        var assessmentId = await _db.ContentAssessments.AsNoTracking()
            .Where(a => a.LessonId == lessonId &&
                        a.AssessmentPurpose == StudyAI.Models.AssessmentPurposes.LessonAssessment &&
                        a.Status == "published")
            .Select(a => a.Id).FirstOrDefaultAsync(cancellationToken);
        // Assessment state is server-derived, never accepted from the progress payload.
        var attempt = await _db.AssessmentAttempts.AsNoTracking()
            .Where(a => assessmentId != null && a.AssessmentId == assessmentId && a.UserId == targetUserId && a.LessonId == lessonId && a.IsFinalized && a.CompletionStatus == "completed")
            .OrderByDescending(a => a.FinalizedAt)
            .FirstOrDefaultAsync(cancellationToken);
        var now = _clock.UtcNow;

        if (progress == null)
        {
            progress = new LessonProgress
            {
                UserId = targetUserId,
                LessonId = lessonId,
                SubjectId = dto.SubjectId,
                ContentProgress = Math.Clamp(dto.ContentProgress, 0, 100),
                OverallProgress = 0,
                AssessmentStatus = "not-attempted",
                CompletedSectionIdsJson = JsonSerializer.Serialize(dto.CompletedSectionIds ?? new List<string>()),
                UpdatedAt = now
            };
            _db.LessonProgresses.Add(progress);
        }
        else
        {
            progress.SubjectId = string.IsNullOrEmpty(dto.SubjectId) ? progress.SubjectId : dto.SubjectId;
            progress.ContentProgress = Math.Max(progress.ContentProgress, Math.Clamp(dto.ContentProgress, 0, 100));
            var previousSections = JsonSerializer.Deserialize<List<string>>(progress.CompletedSectionIdsJson) ?? new List<string>();
            progress.CompletedSectionIdsJson = JsonSerializer.Serialize(previousSections.Union(dto.CompletedSectionIds ?? new List<string>()));
            progress.UpdatedAt = now;
        }

        if (attempt is not null)
        {
            progress.AssessmentStatus = "completed";
            progress.AssessmentAttemptId = attempt.Id;
            progress.AssessmentScore = attempt.ScoreScaled;
        }

        // With an assessment, content and finalized assessment contribute equally.
        // Recalculate on a student's next update without rewriting historical rows in bulk.
        progress.OverallProgress = assessmentId == null
            ? progress.ContentProgress
            : (progress.ContentProgress + (attempt != null ? 100 : 0)) / 2;

        await _db.SaveChangesAsync(cancellationToken);
        return FormatLessonProgress(progress, await UnreleasedAttemptIdsAsync(cancellationToken));
    }

    private async Task<HashSet<string>> UnreleasedAttemptIdsAsync(CancellationToken ct) =>
        (await (from a in _db.AssessmentAttempts.AsNoTracking()
                join e in _db.TeacherExams.AsNoTracking() on a.AssessmentId equals e.SourceAssessmentId
                where !e.PublishResults select a.Id).ToListAsync(ct)).ToHashSet(StringComparer.Ordinal);

    // Called within the attempt's SaveChanges transaction for the same learner and lesson.
    internal static async Task SynchronizeFinalizedAttemptAsync(IApplicationDbContext db, AssessmentAttempt attempt, DateTimeOffset now, CancellationToken ct)
    {
        if (!attempt.IsFinalized || attempt.CompletionStatus != "completed" || string.IsNullOrWhiteSpace(attempt.LessonId)) return;
        var assessmentId = await db.ContentAssessments.AsNoTracking()
            .Where(a => a.LessonId == attempt.LessonId &&
                        a.AssessmentPurpose == StudyAI.Models.AssessmentPurposes.LessonAssessment &&
                        a.Status == "published")
            .Select(a => a.Id).FirstOrDefaultAsync(ct);
        if (assessmentId == null || assessmentId != attempt.AssessmentId) return;
        var progress = await db.LessonProgresses.FirstOrDefaultAsync(p => p.UserId == attempt.UserId && p.LessonId == attempt.LessonId, ct);
        if (progress == null)
        {
            var subjectId = await (from lesson in db.ContentLessons.AsNoTracking()
                                   join chapter in db.ContentChapters.AsNoTracking() on lesson.ChapterId equals chapter.Id
                                   where lesson.Id == attempt.LessonId
                                   select chapter.SubjectId).FirstOrDefaultAsync(ct);
            progress = new LessonProgress
            {
                UserId = attempt.UserId,
                LessonId = attempt.LessonId,
                SubjectId = subjectId ?? string.Empty,
                ContentProgress = 0,
                CompletedSectionIdsJson = "[]"
            };
            db.LessonProgresses.Add(progress);
        }
        progress.AssessmentStatus = "completed";
        progress.AssessmentAttemptId = attempt.Id;
        progress.AssessmentScore = attempt.ScoreScaled;
        progress.OverallProgress = (progress.ContentProgress + 100) / 2;
        progress.UpdatedAt = now;
    }

    private static LessonProgressResponseDto FormatLessonProgress(LessonProgress p, HashSet<string> hiddenAssessmentIds)
    {
        List<string> completedSectionIds;
        try
        {
            completedSectionIds = JsonSerializer.Deserialize<List<string>>(p.CompletedSectionIdsJson) ?? new List<string>();
        }
        catch
        {
            completedSectionIds = new List<string>();
        }

        return new LessonProgressResponseDto
        {
            UserId = p.UserId,
            LessonId = p.LessonId,
            SubjectId = p.SubjectId,
            ContentProgress = p.ContentProgress,
            OverallProgress = p.OverallProgress,
            AssessmentStatus = p.AssessmentStatus,
            AssessmentAttemptId = p.AssessmentAttemptId,
            AssessmentScore = p.AssessmentAttemptId != null && hiddenAssessmentIds.Contains(p.AssessmentAttemptId) ? null : p.AssessmentScore,
            CompletedSectionIds = completedSectionIds,
            UpdatedAt = p.UpdatedAt
        };
    }
}
