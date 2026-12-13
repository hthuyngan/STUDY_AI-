using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Exceptions;
using StudyAI.Data;

namespace StudyAI.Features.Teacher;

public interface ITeacherExamResultsService
{
    Task<(bool Found, bool Forbidden, object? Items)> ListAsync(string examId, string? actorId, bool isAdmin, CancellationToken ct);
    Task<TeacherExamAttemptDetailDto> GetAttemptDetailAsync(string examId, string attemptId, string? actorId, bool isAdmin, CancellationToken ct);
    Task<TeacherExamAttemptDetailDto> GradeAttemptAsync(string examId, string attemptId, GradeExamAttemptRequestDto req, string? actorId, bool isAdmin, CancellationToken ct);
}

public sealed record TeacherExamResultDto(
    string Id, string StudentName, string CompletionStatus, string GradingStatus, int PendingEssayCount, double? ScoreOutOfTen, DateTimeOffset? CompletedAt);

public sealed class TeacherExamAttemptQuestionDetailDto
{
    public string QuestionId { get; set; } = string.Empty;
    public int OrderIndex { get; set; }
    public string QuestionType { get; set; } = string.Empty;
    public string Prompt { get; set; } = string.Empty;
    public string? ImageUrl { get; set; }
    public List<string> Options { get; set; } = new();
    public string? StudentAnswer { get; set; }
    public string? CorrectAnswer { get; set; }
    public string? Explanation { get; set; }
    public double MaxPoints { get; set; }
    public double? PointsEarned { get; set; }
    public bool? IsCorrect { get; set; }
    public string? TeacherFeedback { get; set; }
}

public sealed class TeacherExamAttemptDetailDto
{
    public string AttemptId { get; set; } = string.Empty;
    public string ExamId { get; set; } = string.Empty;
    public string ExamTitle { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public string CompletionStatus { get; set; } = string.Empty;
    public string GradingStatus { get; set; } = "auto_graded";
    public double ScoreRaw { get; set; }
    public double ScoreMax { get; set; }
    public double? ScoreOutOfTen { get; set; }
    public string? TeacherFeedback { get; set; }
    public DateTimeOffset? CompletedAt { get; set; }
    public List<TeacherExamAttemptQuestionDetailDto> Questions { get; set; } = new();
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
            .Include(a => a.Responses)
            .Where(a => a.CompletionStatus == "completed" &&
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
        var items = matchingAttempts.Select(attempt =>
        {
            var pendingEssay = attempt.Responses.Count(r => r.IsCorrect == null && r.PointsEarned == null);
            return new TeacherExamResultDto(
                attempt.Id,
                studentNames.GetValueOrDefault(attempt.UserId) ?? "Học sinh",
                attempt.CompletionStatus,
                string.IsNullOrWhiteSpace(attempt.GradingStatus) ? "auto_graded" : attempt.GradingStatus,
                pendingEssay,
                ScoreOutOfTen(attempt.ScoreRaw, attempt.ScoreMax, attempt.ScoreScaled),
                attempt.CompletedAt);
        }).ToList();
        return (true, false, items);
    }

    public async Task<TeacherExamAttemptDetailDto> GetAttemptDetailAsync(string examId, string attemptId, string? actorId, bool isAdmin, CancellationToken ct)
    {
        var exam = await AuthorizeExamAsync(examId, actorId, isAdmin, ct);
        var attempt = await db.AssessmentAttempts.AsNoTracking()
            .Include(a => a.Responses)
            .FirstOrDefaultAsync(a => a.Id == attemptId, ct)
            ?? throw new NotFoundException("Không tìm thấy bài làm.");
        if (string.IsNullOrWhiteSpace(attempt.SuspendDataJson) ||
            JsonNode.Parse(attempt.SuspendDataJson)?["teacherExamId"]?.GetValue<string>() != examId)
            throw new NotFoundException("Bài làm không thuộc đề kiểm tra này.");

        var studentName = await db.Users.AsNoTracking()
            .Where(u => u.Id == attempt.UserId).Select(u => u.DisplayName).FirstOrDefaultAsync(ct) ?? "Học sinh";

        var questions = await BuildAttemptQuestionDetailsAsync(exam, attempt, ct);
        return new TeacherExamAttemptDetailDto
        {
            AttemptId = attempt.Id,
            ExamId = exam.Id,
            ExamTitle = exam.Title,
            StudentName = studentName,
            CompletionStatus = attempt.CompletionStatus,
            GradingStatus = string.IsNullOrWhiteSpace(attempt.GradingStatus) ? "auto_graded" : attempt.GradingStatus,
            ScoreRaw = Math.Round(attempt.ScoreRaw ?? 0d, 2),
            ScoreMax = Math.Round(attempt.ScoreMax, 2),
            ScoreOutOfTen = ScoreOutOfTen(attempt.ScoreRaw, attempt.ScoreMax, attempt.ScoreScaled),
            TeacherFeedback = attempt.TeacherFeedback,
            CompletedAt = attempt.CompletedAt,
            Questions = questions
        };
    }

    public async Task<TeacherExamAttemptDetailDto> GradeAttemptAsync(string examId, string attemptId, GradeExamAttemptRequestDto req, string? actorId, bool isAdmin, CancellationToken ct)
    {
        var exam = await AuthorizeExamAsync(examId, actorId, isAdmin, ct);
        var attempt = await db.AssessmentAttempts
            .Include(a => a.Responses)
            .FirstOrDefaultAsync(a => a.Id == attemptId, ct)
            ?? throw new NotFoundException("Không tìm thấy bài làm.");
        if (string.IsNullOrWhiteSpace(attempt.SuspendDataJson) ||
            JsonNode.Parse(attempt.SuspendDataJson)?["teacherExamId"]?.GetValue<string>() != examId)
            throw new NotFoundException("Bài làm không thuộc đề kiểm tra này.");

        var details = await BuildAttemptQuestionDetailsAsync(exam, attempt, ct);
        var maxPointsByQ = details.ToDictionary(d => d.QuestionId, d => d.MaxPoints, StringComparer.Ordinal);
        var gradesByQ = (req.Questions ?? new List<GradeExamAttemptQuestionDto>())
            .ToDictionary(g => g.QuestionId, g => g, StringComparer.Ordinal);

        double totalRaw = 0;
        foreach (var q in details)
        {
            var resp = attempt.Responses.FirstOrDefault(r => r.QuestionId == q.QuestionId);
            if (gradesByQ.TryGetValue(q.QuestionId, out var graded))
            {
                if (graded.PointsEarned < 0 || graded.PointsEarned > q.MaxPoints)
                    throw new ValidationException("PointsEarned", $"Điểm câu hỏi phải từ 0 đến {q.MaxPoints}.");
                if (resp == null)
                {
                    resp = new AssessmentResponse
                    {
                        AttemptId = attempt.Id,
                        QuestionId = q.QuestionId,
                        SelectedOptionIdsJson = "[]",
                        PointsEarned = Math.Round(graded.PointsEarned, 2),
                        TeacherFeedback = string.IsNullOrWhiteSpace(graded.Feedback) ? null : graded.Feedback.Trim(),
                        IsCorrect = graded.PointsEarned >= q.MaxPoints
                    };
                    db.AssessmentResponses.Add(resp);
                }
                else
                {
                    resp.PointsEarned = Math.Round(graded.PointsEarned, 2);
                    resp.TeacherFeedback = string.IsNullOrWhiteSpace(graded.Feedback) ? null : graded.Feedback.Trim();
                    resp.IsCorrect = graded.PointsEarned >= q.MaxPoints;
                }
                totalRaw += graded.PointsEarned;
            }
            else if (resp?.PointsEarned is double existingPts)
            {
                totalRaw += existingPts;
            }
            else if (resp?.IsCorrect == true)
            {
                totalRaw += q.MaxPoints;
            }
        }

        attempt.ScoreRaw = Math.Round(totalRaw, 2);
        attempt.ScoreScaled = attempt.ScoreMax > 0
            ? Math.Round(Math.Clamp(totalRaw / attempt.ScoreMax * 10d, 0d, 10d), 2)
            : 0;
        attempt.TeacherFeedback = string.IsNullOrWhiteSpace(req.TeacherFeedback) ? null : req.TeacherFeedback.Trim();
        attempt.GradingStatus = "graded";
        attempt.LastActivityAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(ct);
        return await GetAttemptDetailAsync(examId, attemptId, actorId, isAdmin, ct);
    }

    private async Task<TeacherExam> AuthorizeExamAsync(string examId, string? actorId, bool isAdmin, CancellationToken ct)
    {
        var exam = await db.TeacherExams.AsNoTracking().FirstOrDefaultAsync(e => e.Id == examId, ct)
            ?? throw new NotFoundException("Không tìm thấy đề kiểm tra.");
        if (!isAdmin)
        {
            var ownerId = exam.CourseId is { } courseId
                ? await db.TeacherCourses.AsNoTracking().Where(c => c.Id == courseId).Select(c => c.TeacherId).SingleOrDefaultAsync(ct)
                : exam.TeacherId;
            if (ownerId is null || ownerId != actorId)
                throw new ForbiddenException("Bạn không có quyền truy cập kết quả đề kiểm tra này.");
        }
        return exam;
    }

    private async Task<List<TeacherExamAttemptQuestionDetailDto>> BuildAttemptQuestionDetailsAsync(TeacherExam exam, AssessmentAttempt attempt, CancellationToken ct)
    {
        var suspend = JsonNode.Parse(attempt.SuspendDataJson ?? "{}")?.AsObject();
        var questionIds = suspend?["questionIds"]?.AsArray().Select(n => n?.GetValue<string>() ?? "").Where(s => !string.IsNullOrEmpty(s)).ToList() ?? new List<string>();
        var snapshot = suspend?["questionSnapshot"]?.AsObject();
        var customQs = await db.TeacherAssessmentQuestions.AsNoTracking()
            .Where(q => q.OwnerType == "exam" && q.OwnerId == exam.Id)
            .ToDictionaryAsync(q => q.Id, StringComparer.Ordinal, ct);
        var contentQs = questionIds.Count == 0 ? new Dictionary<string, ContentQuestion>() : await db.ContentQuestions.AsNoTracking()
            .Where(q => questionIds.Contains(q.Id))
            .ToDictionaryAsync(q => q.Id, StringComparer.Ordinal, ct);
        var responsesByQ = attempt.Responses.ToDictionary(r => r.QuestionId, StringComparer.Ordinal);

        var result = new List<TeacherExamAttemptQuestionDetailDto>();
        for (int i = 0; i < questionIds.Count; i++)
        {
            var qid = questionIds[i];
            var snap = snapshot?[qid]?.AsObject();
            var custom = customQs.GetValueOrDefault(qid);
            var content = contentQs.GetValueOrDefault(qid);
            var resp = responsesByQ.GetValueOrDefault(qid);

            var qType = snap?["questionType"]?.GetValue<string>() ?? custom?.QuestionType ?? content?.Type ?? "multiple-choice";
            var maxPoints = snap?["points"]?.GetValue<double>() ?? custom?.Points ?? 1.0;
            var prompt = custom?.Prompt ?? content?.Prompt ?? snap?["prompt"]?.GetValue<string>() ?? $"Câu {i + 1}";
            var imageUrl = custom?.ImageUrl ?? content?.ImageUrl;
            var explanation = custom?.Explanation ?? content?.Explanation;
            var correctAnswer = snap?["correctAnswer"]?.GetValue<string>() ?? custom?.CorrectAnswer ?? content?.CorrectAnswer ?? "";
            var options = new List<string>();
            if (snap?["options"] is JsonArray optArr)
                options = optArr.Select(x => x?.GetValue<string>() ?? "").ToList();
            else if (custom != null)
                try { options = JsonSerializer.Deserialize<List<string>>(custom.OptionsJson) ?? new(); } catch { }
            else if (content != null)
                try { options = JsonSerializer.Deserialize<List<string>>(content.OptionsJson) ?? new(); } catch { }

            string? studentAnswer = null;
            if (resp != null && !string.IsNullOrWhiteSpace(resp.SelectedOptionIdsJson))
            {
                try
                {
                    var arr = JsonSerializer.Deserialize<List<string>>(resp.SelectedOptionIdsJson);
                    studentAnswer = arr != null && arr.Count > 0 ? string.Join(", ", arr) : null;
                }
                catch { studentAnswer = resp.SelectedOptionIdsJson; }
            }

            result.Add(new TeacherExamAttemptQuestionDetailDto
            {
                QuestionId = qid,
                OrderIndex = i,
                QuestionType = qType,
                Prompt = prompt,
                ImageUrl = imageUrl,
                Options = options,
                StudentAnswer = studentAnswer,
                CorrectAnswer = correctAnswer,
                Explanation = explanation,
                MaxPoints = maxPoints,
                PointsEarned = resp?.PointsEarned ?? (resp?.IsCorrect == true ? maxPoints : resp?.IsCorrect == false ? 0d : null),
                IsCorrect = resp?.IsCorrect,
                TeacherFeedback = resp?.TeacherFeedback
            });
        }
        return result;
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
