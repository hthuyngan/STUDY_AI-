using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Exceptions;
using StudyAI.Data;
using StudyAI.Models;

namespace StudyAI.Features.Student;

public class StudentWorkspaceService : IStudentWorkspaceService
{
    private readonly StudyAIDbContext _db;

    public StudentWorkspaceService(StudyAIDbContext db)
    {
        _db = db;
    }

    public async Task<List<StudentMistakeItemDto>> GetMistakesAsync(string userId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(userId))
            throw new UnauthorizedException();

        var wrongResponses = await _db.AssessmentResponses.AsNoTracking()
            .Include(r => r.Attempt)
            .Where(r => r.Attempt != null && r.Attempt.UserId == userId && r.Attempt.CompletedAt != null && r.IsCorrect == false)
            .OrderByDescending(r => r.Attempt!.StartedAt)
            .Take(200)
            .ToListAsync(ct);

        var attemptAssessmentIds = wrongResponses
            .Select(r => r.Attempt?.AssessmentId)
            .Where(id => !string.IsNullOrWhiteSpace(id))
            .Distinct()
            .ToList();

        // Respect result release for both Course-only and legacy classroom assessments.
        var enrolledClassIds = await _db.ClassroomStudents.AsNoTracking()
            .Where(cs => cs.StudentId == userId)
            .Select(cs => cs.ClassroomId)
            .ToListAsync(ct);
        var enrolledCourseIds = await _db.CourseEnrollments.AsNoTracking()
            .Where(e => e.StudentId == userId && (e.Status == "active" || e.Status == "settled"))
            .Select(e => e.CourseId)
            .ToListAsync(ct);

        var unreleasedAssessmentIds = (attemptAssessmentIds.Count == 0 || (enrolledClassIds.Count == 0 && enrolledCourseIds.Count == 0))
            ? new HashSet<string>()
            : (await _db.TeacherExams.AsNoTracking()
                .Where(e => ((e.CourseId != null && enrolledCourseIds.Contains(e.CourseId)) ||
                             (e.CourseId == null && e.ClassroomId != null && enrolledClassIds.Contains(e.ClassroomId))) &&
                            e.SourceAssessmentId != null && attemptAssessmentIds.Contains(e.SourceAssessmentId) && !e.PublishResults)
                .Select(e => e.SourceAssessmentId!)
                .ToListAsync(ct))
                .ToHashSet(StringComparer.Ordinal);

        var qIds = wrongResponses.Select(r => r.QuestionId).Distinct().ToList();
        var questionsById = await _db.ContentQuestions.AsNoTracking()
            .Where(q => qIds.Contains(q.Id))
            .ToDictionaryAsync(q => q.Id, ct);

        var chapterIds = questionsById.Values
            .Select(q => q.ChapterId)
            .Where(id => !string.IsNullOrWhiteSpace(id))
            .Distinct()
            .ToList();
        var chaptersById = chapterIds.Count == 0
            ? new Dictionary<string, string>()
            : await _db.ContentChapters.AsNoTracking()
                .Where(c => chapterIds.Contains(c.Id))
                .ToDictionaryAsync(c => c.Id, c => c.Title, ct);

        return wrongResponses
            .GroupBy(r => r.QuestionId)
            .Select(g =>
            {
                var latest = g.First();
                var isUnreleased = latest.Attempt != null && unreleasedAssessmentIds.Contains(latest.Attempt.AssessmentId);
                questionsById.TryGetValue(latest.QuestionId, out var q);
                var snap = TryReadQuestionSnapshot(latest.Attempt?.SuspendDataJson, latest.QuestionId);
                string? chapterTitle = null;
                if (q?.ChapterId != null && chaptersById.TryGetValue(q.ChapterId, out var resolvedTitle))
                    chapterTitle = resolvedTitle;
                return new StudentMistakeItemDto
                {
                    ResponseId = latest.Id.ToString(),
                    QuestionId = latest.QuestionId,
                    Prompt = snap?.Prompt ?? q?.Prompt ?? "Câu hỏi Toán 12",
                    StudentAnswer = latest.SelectedOptionIdsJson,
                    CorrectAnswer = isUnreleased ? null : (snap?.CorrectAnswer ?? q?.CorrectAnswer),
                    Explanation = isUnreleased ? "Kết quả chưa được giáo viên công bố." : (snap?.Explanation ?? q?.Explanation),
                    ChapterTitle = chapterTitle,
                    WrongCount = g.Count(),
                    IsResolved = latest.IsMistakeResolved,
                    LastAttemptAt = (latest.Attempt?.StartedAt ?? DateTimeOffset.UtcNow).ToString("o")
                };
            })
            .ToList();
    }

    public async Task ResolveMistakeAsync(string userId, int responseId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(userId))
            throw new UnauthorizedException();
        var response = await _db.AssessmentResponses
            .Include(r => r.Attempt)
            .FirstOrDefaultAsync(r => r.Id == responseId && r.Attempt != null && r.Attempt.UserId == userId, ct)
            ?? throw new NotFoundException("Không tìm thấy câu sai cần đánh dấu.");
        if (response.Attempt?.CompletedAt == null || response.IsCorrect != false)
            throw new ValidationException("ResponseId", "Chỉ được đánh dấu đã khắc phục cho câu trả lời sai trong bài đã nộp.");
        response.IsMistakeResolved = true;
        await _db.SaveChangesAsync(ct);
    }

    private sealed record QuestionSnapshotItem(string? Prompt, string? CorrectAnswer, string? Explanation);

    private static QuestionSnapshotItem? TryReadQuestionSnapshot(string? suspendDataJson, string questionId)
    {
        if (string.IsNullOrWhiteSpace(suspendDataJson)) return null;
        try
        {
            using var doc = JsonDocument.Parse(suspendDataJson);
            if (doc.RootElement.TryGetProperty("questionSnapshots", out var snaps) &&
                snaps.ValueKind == JsonValueKind.Object &&
                snaps.TryGetProperty(questionId, out var qEl) &&
                qEl.ValueKind == JsonValueKind.Object)
            {
                var prompt = qEl.TryGetProperty("prompt", out var p) ? p.GetString() : null;
                var correct = qEl.TryGetProperty("correctAnswer", out var c) ? c.GetString() : null;
                var expl = qEl.TryGetProperty("explanation", out var e) ? e.GetString() : null;
                return new QuestionSnapshotItem(prompt, correct, expl);
            }
        }
        catch { }
        return null;
    }

    public async Task<List<LearnerClassroomSummaryDto>> GetMyClassroomsAsync(string userId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(userId))
            throw new UnauthorizedException();
        var memberships = await _db.ClassroomStudents.AsNoTracking()
            .Include(cs => cs.Classroom)
            .Where(cs => cs.StudentId == userId && cs.Classroom != null && cs.Classroom.Status == "active")
            .OrderByDescending(cs => cs.EnrolledAt)
            .ToListAsync(ct);

        var result = new List<LearnerClassroomSummaryDto>();
        foreach (var m in memberships)
        {
            if (m.Classroom != null)
            {
                result.Add(await BuildClassroomSummaryAsync(m.Classroom, m.EnrolledAt, ct));
            }
        }
        return result;
    }

    public async Task<StudentCourseWorkspaceDto> GetCourseWorkspaceAsync(string userId, string courseId, CancellationToken ct = default)
    {
        var enrollment = await _db.CourseEnrollments.AsNoTracking()
            .Where(e => e.StudentId == userId && e.CourseId == courseId && (e.Status == "active" || e.Status == "settled"))
            .Select(e => new { e.CourseId, e.Status })
            .SingleOrDefaultAsync(ct)
            ?? throw new NotFoundException("Không tìm thấy khóa học hoặc bạn chưa đăng ký.");
        var course = await _db.TeacherCourses.AsNoTracking()
            .Where(c => c.Id == courseId)
            .Select(c => new { c.Id, c.Title, c.OnlineCourseUrl })
            .SingleOrDefaultAsync(ct)
            ?? throw new NotFoundException("Không tìm thấy khóa học.");

        var notices = await _db.ClassroomAnnouncements.AsNoTracking()
            .Where(a => a.CourseId == courseId)
            .OrderByDescending(a => a.IsPinned).ThenByDescending(a => a.CreatedAt)
            .Select(a => new StudentCourseNoticeDto { Id = a.Id, Title = a.Title, Body = a.Body, IsPinned = a.IsPinned, CreatedAt = a.CreatedAt })
            .ToListAsync(ct);
        var materialRows = await _db.ClassroomMaterials.AsNoTracking()
            .Where(m => m.CourseId == courseId && !m.IsRevoked && m.Status == "published")
            .OrderByDescending(m => m.CreatedAt)
            .Select(m => new { m.Id, m.Title, m.Category, m.MaterialType, m.Description, m.FileName, m.StoragePathOrUrl })
            .ToListAsync(ct);
        var materials = materialRows.Select(m => new StudentCourseMaterialDto
        {
            Id = m.Id, Title = m.Title, Category = m.Category,
            MaterialType = string.IsNullOrWhiteSpace(m.MaterialType) ? "file" : m.MaterialType,
            Description = m.Description,
            FileName = m.FileName,
            StoragePathOrUrl = string.Equals(m.MaterialType, "lecture", StringComparison.OrdinalIgnoreCase)
                ? $"/api/v1/learner/workspace/courses/{Uri.EscapeDataString(courseId)}/materials/{Uri.EscapeDataString(m.Id)}"
                : string.Equals(m.Category, "external_link", StringComparison.OrdinalIgnoreCase)
                ? (Uri.TryCreate(m.StoragePathOrUrl, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps ? uri.AbsoluteUri : string.Empty)
                : $"/api/v1/learner/workspace/courses/{Uri.EscapeDataString(courseId)}/materials/{Uri.EscapeDataString(m.Id)}/download"
        }).ToList();
        var assignments = await _db.Assignments.AsNoTracking()
            .Where(a => a.CourseId == courseId && a.Status.ToLower() != "draft")
            .OrderBy(a => a.DueDate)
            .Select(a => new StudentCourseAssignmentDto
            {
                Id = a.Id, Title = a.Title, Description = a.Description, DueDate = a.DueDate, MaxScore = a.MaxScore, Status = a.Status,
                SubmissionStatus = a.Submissions.Where(s => s.StudentId == userId).Select(s => s.Status).FirstOrDefault(),
                Score = a.Submissions.Where(s => s.StudentId == userId && s.Status == "graded").Select(s => s.Score).FirstOrDefault(),
                Feedback = a.Submissions.Where(s => s.StudentId == userId && s.Status == "graded").Select(s => s.Feedback).FirstOrDefault()
            }).ToListAsync(ct);
        var exams = await _db.TeacherExams.AsNoTracking()
            .Where(e => e.CourseId == courseId && e.Status == "published")
            .OrderBy(e => e.OpenAt ?? e.CreatedAt)
            .Select(e => new StudentCourseExamDto
            {
                Id = e.Id, Title = e.Title, OpenAt = e.OpenAt, CloseAt = e.CloseAt,
                DurationMinutes = e.DurationMinutes, ResultsPublished = e.PublishResults
            }).ToListAsync(ct);

        var releasedExams = await _db.TeacherExams.AsNoTracking()
            .Where(e => e.CourseId == courseId && (e.Status == "published" || e.Status == "closed") && e.PublishResults && e.SourceAssessmentId != null)
            .Select(e => new { e.Id, e.Title, AssessmentId = e.SourceAssessmentId! })
            .ToListAsync(ct);
        var examsById = releasedExams.ToDictionary(e => e.Id, StringComparer.Ordinal);
        var releasedAssessmentIds = releasedExams.Select(e => e.AssessmentId).ToList();
        var examAttemptRows = releasedAssessmentIds.Count == 0 ? [] : await _db.AssessmentAttempts.AsNoTracking()
                .Where(a => a.UserId == userId && a.CompletedAt != null && a.ScoreRaw != null && releasedAssessmentIds.Contains(a.AssessmentId))
                .OrderByDescending(a => a.CompletedAt)
                .Select(a => new { a.AssessmentId, a.AttemptNumber, Score = a.ScoreRaw!.Value, a.ScoreMax, CompletedAt = a.CompletedAt!.Value, a.SuspendDataJson })
                .ToListAsync(ct);
        var examResults = new List<StudentCourseExamResultDto>();
        foreach (var attempt in examAttemptRows)
        {
            try
            {
                using var data = JsonDocument.Parse(attempt.SuspendDataJson ?? "{}");
                if (data.RootElement.ValueKind != JsonValueKind.Object || !data.RootElement.TryGetProperty("teacherExamId", out var id) || id.ValueKind != JsonValueKind.String ||
                    id.GetString() is not { Length: > 0 } examId || !examsById.TryGetValue(examId, out var exam) || exam.AssessmentId != attempt.AssessmentId) continue;
                examResults.Add(new StudentCourseExamResultDto { ExamId = exam.Id, ExamTitle = exam.Title, AttemptNumber = attempt.AttemptNumber, Score = attempt.Score, MaxScore = attempt.ScoreMax, CompletedAt = attempt.CompletedAt });
            }
            catch (JsonException) { }
        }

        return new StudentCourseWorkspaceDto
        {
            CourseId = course.Id, Title = course.Title, EnrollmentStatus = enrollment.Status,
            OnlineCourseUrl = Uri.TryCreate(course.OnlineCourseUrl, UriKind.Absolute, out var courseUri) && courseUri.Scheme == Uri.UriSchemeHttps ? courseUri.AbsoluteUri : null,
            Notices = notices, Materials = materials, Assignments = assignments, Exams = exams, ExamResults = examResults
        };
    }

    public async Task<StudentCourseMaterialDetailDto> GetCourseMaterialDetailAsync(string userId, string courseId, string materialId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(userId)) throw new UnauthorizedException();
        var authorized = await _db.CourseEnrollments.AsNoTracking()
            .AnyAsync(e => e.StudentId == userId && e.CourseId == courseId && (e.Status == "active" || e.Status == "settled"), ct);
        if (!authorized) throw new NotFoundException("Không tìm thấy tài liệu của khóa học.");

        var material = await _db.ClassroomMaterials.AsNoTracking()
            .Where(m => m.Id == materialId && m.CourseId == courseId && !m.IsRevoked && m.Status == "published")
            .SingleOrDefaultAsync(ct)
            ?? throw new NotFoundException("Không tìm thấy bài giảng của khóa học.");

        return new StudentCourseMaterialDetailDto
        {
            Id = material.Id,
            CourseId = courseId,
            Title = material.Title,
            Category = material.Category,
            MaterialType = string.IsNullOrWhiteSpace(material.MaterialType) ? "file" : material.MaterialType,
            Description = material.Description,
            ContentHtml = StudyAI.Common.Security.HtmlSanitizer.Sanitize(material.ContentHtml),
            UpdatedAt = material.UpdatedAt
        };
    }

    public async Task<(Stream Stream, string MimeType, string FileName)> DownloadCourseMaterialAsync(string userId, string courseId, string materialId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(userId)) throw new UnauthorizedException();
        var authorized = await _db.CourseEnrollments.AsNoTracking()
            .AnyAsync(e => e.StudentId == userId && e.CourseId == courseId && (e.Status == "active" || e.Status == "settled"), ct);
        if (!authorized) throw new NotFoundException("Không tìm thấy tài liệu của khóa học.");
        var material = await _db.ClassroomMaterials.AsNoTracking()
            .Where(m => m.Id == materialId && m.CourseId == courseId && !m.IsRevoked)
            .Select(m => new { m.Id, m.FileName, m.MimeType })
            .SingleOrDefaultAsync(ct)
            ?? throw new NotFoundException("Không tìm thấy tài liệu của khóa học.");
        var root = Path.Combine(AppContext.BaseDirectory, "App_Data", "uploads", "classroom-materials");
        var ext = Path.GetExtension(material.FileName);
        var safeExt = string.IsNullOrWhiteSpace(ext) ? ".bin" : Regex.Replace(ext.ToLowerInvariant(), @"[^a-z0-9.]", "");
        var fullPath = Path.Combine(root, $"{material.Id}{safeExt}");
        if (!File.Exists(fullPath)) throw new NotFoundException("Tệp vật lý không tồn tại trên máy chủ.");
        return (new FileStream(fullPath, FileMode.Open, FileAccess.Read, FileShare.Read), material.MimeType, material.FileName);
    }

    private async Task<LearnerClassroomSummaryDto> BuildClassroomSummaryAsync(Classroom cls, DateTimeOffset enrolledAt, CancellationToken ct)
    {
        var annRows = await _db.ClassroomAnnouncements.AsNoTracking()
            .Where(a => a.ClassroomId == cls.Id)
            .OrderByDescending(a => a.IsPinned)
            .ThenByDescending(a => a.CreatedAt)
            .Take(10)
            .Select(a => new { a.Id, a.Title, a.Body, a.IsPinned, a.CreatedAt })
            .ToListAsync(ct);

        var anns = annRows.Select(a => new LearnerClassAnnouncementDto
        {
            Id = a.Id,
            Title = a.Title,
            Body = a.Body,
            IsPinned = a.IsPinned,
            CreatedAt = a.CreatedAt.ToString("o")
        }).ToList();

        var mats = await _db.ClassroomMaterials.AsNoTracking()
            .Where(m => m.ClassroomId == cls.Id && !m.IsRevoked)
            .OrderByDescending(m => m.CreatedAt)
            .Take(20)
            .Select(m => new LearnerClassMaterialDto
            {
                Id = m.Id,
                Title = m.Title,
                FileName = m.FileName,
                StoragePathOrUrl = m.StoragePathOrUrl
            })
            .ToListAsync(ct);

        return new LearnerClassroomSummaryDto
        {
            Id = cls.Id,
            Name = cls.Name,
            Code = cls.Code,
            TeacherName = cls.TeacherName,
            EnrolledAt = enrolledAt.ToString("o"),
            Announcements = anns,
            Materials = mats
        };
    }
}
