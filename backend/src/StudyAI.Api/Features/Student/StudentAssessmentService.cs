using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;

namespace StudyAI.Features.Student;

public class StudentAssessmentService : ILearnerAssessmentService
{
    private readonly IApplicationDbContext _db;
    private readonly IClock _clock;
    private readonly IIdGenerator _idGenerator;

    public StudentAssessmentService(IApplicationDbContext db, IClock clock, IIdGenerator idGenerator)
    {
        _db = db;
        _clock = clock;
        _idGenerator = idGenerator;
    }

    private static bool CanAccess(string requestingUserId, string targetUserId, bool isAdmin) =>
        isAdmin || string.Equals(requestingUserId, targetUserId, StringComparison.OrdinalIgnoreCase);

    public async Task<List<AssessmentAttemptResponseDto>> ListAttemptsAsync(
        string requestingUserId,
        string targetUserId,
        bool isAdmin,
        string? lessonId = null,
        CancellationToken cancellationToken = default)
    {
        if (!CanAccess(requestingUserId, targetUserId, isAdmin))
            throw new ForbiddenException("Bạn không có quyền truy cập dữ liệu làm bài của người dùng này.");

        var query = _db.AssessmentAttempts
            .Include(a => a.Responses)
            .Where(a => a.UserId == targetUserId);

        if (!string.IsNullOrEmpty(lessonId))
        {
            query = query.Where(a => a.LessonId == lessonId);
        }

        var list = await query.OrderByDescending(a => a.StartedAt).ToListAsync(cancellationToken);
        var unreleased = await GetUnreleasedAssessmentIdsAsync(targetUserId, list.Select(a => a.AssessmentId), cancellationToken);
        return list.Select(a => FormatAttempt(a, unreleased.Contains(a.AssessmentId))).ToList();
    }

    public async Task<AssessmentAttemptResponseDto> GetSingleAttemptAsync(
        string requestingUserId,
        string targetUserId,
        bool isAdmin,
        string attemptId,
        CancellationToken cancellationToken = default)
    {
        if (!CanAccess(requestingUserId, targetUserId, isAdmin))
            throw new ForbiddenException("Bạn không có quyền truy cập dữ liệu làm bài của người dùng này.");

        var attempt = await _db.AssessmentAttempts
            .Include(a => a.Responses)
            .FirstOrDefaultAsync(a => a.UserId == targetUserId && a.Id == attemptId, cancellationToken);

        var isNewAttempt = attempt == null;
        if (attempt == null)
            throw new NotFoundException($"Assessment attempt '{attemptId}' not found");

        var unreleased = await GetUnreleasedAssessmentIdsAsync(targetUserId, [attempt.AssessmentId], cancellationToken);
        return FormatAttempt(attempt, unreleased.Contains(attempt.AssessmentId));
    }

    public async Task<AssessmentAttemptResponseDto> CreateAttemptAsync(
        string requestingUserId,
        string targetUserId,
        bool isAdmin,
        AssessmentAttemptCreateDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!CanAccess(requestingUserId, targetUserId, isAdmin))
            throw new ForbiddenException("Bạn không có quyền tạo phiên làm bài cho người dùng này.");
        if (!string.IsNullOrWhiteSpace(dto.Id) && dto.Id.StartsWith("sess_", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Phiên practice/thi thử phải được tạo qua API phiên làm bài.");

        var attempt = await SaveAttemptInternal(targetUserId, dto, allowCreate: true, existingAttempt: null, cancellationToken);
        var unreleased = await GetUnreleasedAssessmentIdsAsync(targetUserId, [attempt.AssessmentId], cancellationToken);
        return FormatAttempt(attempt, unreleased.Contains(attempt.AssessmentId));
    }

    public async Task<AssessmentAttemptResponseDto> UpdateAttemptAsync(
        string requestingUserId,
        string targetUserId,
        bool isAdmin,
        string attemptId,
        AssessmentAttemptCreateDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!CanAccess(requestingUserId, targetUserId, isAdmin))
            throw new ForbiddenException("Bạn không có quyền cập nhật phiên làm bài của người dùng này.");
        if (attemptId.StartsWith("sess_", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Phiên practice/thi thử phải được cập nhật qua API phiên làm bài.");

        var existing = await _db.AssessmentAttempts
            .Include(a => a.Responses)
            .FirstOrDefaultAsync(a => a.Id == attemptId, cancellationToken);

        if (existing != null &&
            (!CanAccess(requestingUserId, existing.UserId, isAdmin) ||
             !string.Equals(existing.UserId, targetUserId, StringComparison.OrdinalIgnoreCase)))
        {
            throw new ForbiddenException("Bạn không có quyền cập nhật phiên làm bài của người dùng khác.");
        }

        dto.Id = attemptId;
        var attempt = await SaveAttemptInternal(targetUserId, dto, allowCreate: true, existingAttempt: existing, cancellationToken);
        var unreleased = await GetUnreleasedAssessmentIdsAsync(targetUserId, [attempt.AssessmentId], cancellationToken);
        return FormatAttempt(attempt, unreleased.Contains(attempt.AssessmentId));
    }

    private async Task<HashSet<string>> GetUnreleasedAssessmentIdsAsync(string userId, IEnumerable<string> assessmentIds, CancellationToken ct)
    {
        var ids = assessmentIds.Where(id => !string.IsNullOrWhiteSpace(id)).Distinct().ToList();
        if (ids.Count == 0) return new HashSet<string>(StringComparer.Ordinal);

        return (await _db.TeacherExams.AsNoTracking()
            .Where(e => e.SourceAssessmentId != null && ids.Contains(e.SourceAssessmentId) && !e.PublishResults)
            .Select(e => e.SourceAssessmentId!)
            .ToListAsync(ct))
            .ToHashSet(StringComparer.Ordinal);
    }

    private async Task<AssessmentAttempt> SaveAttemptInternal(
        string userId,
        AssessmentAttemptCreateDto dto,
        bool allowCreate,
        AssessmentAttempt? existingAttempt,
        CancellationToken cancellationToken)
    {
        var id = string.IsNullOrEmpty(dto.Id) ? $"att_{Guid.NewGuid():N}" : dto.Id;
        var attempt = existingAttempt ?? await _db.AssessmentAttempts
            .Include(a => a.Responses)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (attempt != null && !string.Equals(attempt.UserId, userId, StringComparison.OrdinalIgnoreCase))
        {
            throw new ForbiddenException("Bạn không có quyền truy cập hoặc ghi đè phiên làm bài của người dùng khác.");
        }

        var now = _clock.UtcNow;
        var isCompleting = string.Equals(dto.CompletionStatus, "completed", StringComparison.OrdinalIgnoreCase) || dto.CompletedAt.HasValue;

        var isNewAttempt = attempt == null;
        if (attempt == null)
        {
            if (!allowCreate)
                throw new NotFoundException($"Không tìm thấy phiên làm bài '{id}'.");
            string? resolvedLessonId = dto.LessonId;
            string? resolvedSubjectId = dto.SubjectId;
            bool isMappedAssessment = !string.IsNullOrWhiteSpace(dto.AssessmentId) &&
                !string.Equals(dto.AssessmentId, "asmt_exam", StringComparison.OrdinalIgnoreCase);

            if (isMappedAssessment)
            {
                var assessmentEntity = await _db.ContentAssessments
                    .AsNoTracking()
                    .Include(a => a.Chapter)
                        .ThenInclude(c => c!.CurriculumEdition)
                            .ThenInclude(e => e!.Curriculum)
                                .ThenInclude(c => c!.Subject)
                    .Include(a => a.Lesson)
                        .ThenInclude(l => l!.Chapter)
                            .ThenInclude(c => c!.CurriculumEdition)
                                .ThenInclude(e => e!.Curriculum)
                                    .ThenInclude(c => c!.Subject)
                    .Include(a => a.AssessmentQuestions)
                        .ThenInclude(aq => aq.Question)
                    .FirstOrDefaultAsync(a => a.Id == dto.AssessmentId, cancellationToken);

                if (assessmentEntity == null)
                    throw new NotFoundException($"Không tìm thấy bài đánh giá '{dto.AssessmentId}'.");

                var isTemplate = string.Equals(assessmentEntity.AssessmentPurpose, StudyAI.Models.AssessmentPurposes.ExamTemplate, StringComparison.OrdinalIgnoreCase);
                if (isTemplate)
                {
                    if (!string.Equals(assessmentEntity.Status, "published", StringComparison.OrdinalIgnoreCase))
                        throw new ConflictException("Đề kiểm tra mẫu chưa được xuất bản.");

                    var callerRole = await _db.Users.AsNoTracking()
                        .Where(u => u.Id == userId)
                        .Select(u => u.Role)
                        .FirstOrDefaultAsync(cancellationToken);
                    var isStaff = string.Equals(callerRole, "admin", StringComparison.OrdinalIgnoreCase) ||
                                  string.Equals(callerRole, "teacher", StringComparison.OrdinalIgnoreCase);
                    if (!isStaff)
                    {
                        var hasCourseExamAccess = await (
                            from exam in _db.TeacherExams.AsNoTracking()
                            where exam.SourceAssessmentId == assessmentEntity.Id &&
                                  exam.Status == "published" &&
                                  ((exam.CourseId != null && _db.CourseEnrollments.Any(ce => ce.CourseId == exam.CourseId && ce.StudentId == userId && (ce.Status == "active" || ce.Status == "settled"))) ||
                                   (exam.CourseId == null && exam.ClassroomId != null && _db.ClassroomStudents.Any(cs => cs.ClassroomId == exam.ClassroomId && cs.StudentId == userId)))
                            select exam.Id
                        ).AnyAsync(cancellationToken);

                        if (!hasCourseExamAccess)
                            throw new ForbiddenException("Bạn chưa được giao đề kiểm tra này trong lớp học.");
                    }
                }
                else if (!string.Equals(assessmentEntity.Status, "published", StringComparison.OrdinalIgnoreCase) ||
                    assessmentEntity.Lesson == null ||
                    !string.Equals(assessmentEntity.Lesson.Status, "published", StringComparison.OrdinalIgnoreCase) ||
                    assessmentEntity.Lesson.Chapter == null ||
                    !assessmentEntity.Lesson.Chapter.IsActive ||
                    !string.Equals(assessmentEntity.Lesson.Chapter.Status, "published", StringComparison.OrdinalIgnoreCase))
                {
                    throw new ConflictException("Bài đánh giá hoặc bài học/chương liên kết chưa được xuất bản.");
                }

                if (assessmentEntity.AssessmentQuestions.Count == 0)
                    throw new ConflictException("Bài đánh giá chưa có câu hỏi hợp lệ.");

                foreach (var link in assessmentEntity.AssessmentQuestions)
                {
                    try
                    {
                        Features.Content.ContentAssessmentsService.ValidateMappedQuestionEligibility(assessmentEntity, link.Question, link.QuestionId);
                    }
                    catch (ValidationException ex)
                    {
                        throw new ConflictException(ex.Message);
                    }
                }

                resolvedLessonId = isTemplate ? (assessmentEntity.LessonId ?? dto.LessonId) : assessmentEntity.LessonId;
                resolvedSubjectId = Features.Content.AssessmentPublicationReadiness.ResolveAssessmentSubjectId(assessmentEntity)
                    ?? StudyAI.Common.Utilities.ProductScope.SubjectId;

                if (!isTemplate &&
                    !string.IsNullOrWhiteSpace(dto.LessonId) &&
                    !string.Equals(dto.LessonId, resolvedLessonId, StringComparison.Ordinal))
                {
                    throw new ValidationException("LessonId", "LessonId không khớp với bài đánh giá.");
                }

                if (!string.IsNullOrWhiteSpace(dto.SubjectId) &&
                    !string.IsNullOrWhiteSpace(resolvedSubjectId) &&
                    !string.Equals(dto.SubjectId, resolvedSubjectId, StringComparison.Ordinal))
                {
                    throw new ValidationException("SubjectId", "SubjectId không khớp với bài đánh giá.");
                }
            }

            attempt = new AssessmentAttempt
            {
                Id = id,
                UserId = userId,
                AssessmentId = dto.AssessmentId,
                LessonId = resolvedLessonId,
                SubjectId = resolvedSubjectId,
                AttemptNumber = dto.AttemptNumber,
                StartedAt = dto.StartedAt == default ? now : dto.StartedAt,
                LastActivityAt = now,
                CompletedAt = null,
                CompletionStatus = "incomplete",
                SuccessStatus = "unknown",
                ProgressMeasure = (!isMappedAssessment && isCompleting) ? 1.0 : Math.Clamp(dto.ProgressMeasure, 0.0, 1.0),
                ScoreRaw = null,
                ScoreMin = 0.0,
                ScoreMax = isMappedAssessment ? 0.0 : 1.0,
                ScoreScaled = null,
                SessionTimeMs = Math.Max(0, dto.SessionTimeMs),
                CurrentQuestionId = dto.CurrentQuestionId,
                ExitReason = dto.ExitReason,
                SuspendDataJson = SanitizeClientSuspendData(dto.SuspendData),
                SchemaVersion = dto.SchemaVersion,
                IsFinalized = false
            };
            _db.AssessmentAttempts.Add(attempt);
        }
        else
        {
            if (attempt.IsFinalized || attempt.CompletionStatus == "completed" || attempt.CompletedAt.HasValue)
            {
                throw new ConflictException("Phiên làm bài đã hoàn thành/chốt điểm không thể chỉnh sửa.");
            }

            bool isMappedAttempt = !string.IsNullOrWhiteSpace(attempt.AssessmentId);

            if (!string.IsNullOrWhiteSpace(dto.AssessmentId))
            {
                if (!isMappedAttempt)
                {
                    throw new ConflictException("Không thể liên kết phiên làm bài luyện tập tự do với bài đánh giá sau khi đã tạo.");
                }

                if (!string.Equals(attempt.AssessmentId, dto.AssessmentId, StringComparison.Ordinal))
                {
                    throw new ConflictException($"Không thể thay đổi bài đánh giá của phiên làm bài từ '{attempt.AssessmentId}' sang '{dto.AssessmentId}'.");
                }
            }

            if (isMappedAttempt && string.Equals(dto.CompletionStatus, "completed", StringComparison.OrdinalIgnoreCase))
            {
                throw new ConflictException("Bài đánh giá phải được nộp và chốt điểm qua endpoint finalize.");
            }

            if (!string.IsNullOrEmpty(attempt.LessonId) && !string.IsNullOrEmpty(dto.LessonId) && attempt.LessonId != dto.LessonId)
            {
                throw new ConflictException($"Không thể thay đổi bài học của phiên làm bài từ '{attempt.LessonId}' sang '{dto.LessonId}'.");
            }

            if (!string.IsNullOrEmpty(attempt.SubjectId) && !string.IsNullOrEmpty(dto.SubjectId) && attempt.SubjectId != dto.SubjectId)
            {
                throw new ConflictException($"Không thể thay đổi môn học của phiên làm bài từ '{attempt.SubjectId}' sang '{dto.SubjectId}'.");
            }

            if (string.IsNullOrEmpty(attempt.LessonId) && !string.IsNullOrEmpty(dto.LessonId)) attempt.LessonId = dto.LessonId;
            if (string.IsNullOrEmpty(attempt.SubjectId) && !string.IsNullOrEmpty(dto.SubjectId)) attempt.SubjectId = dto.SubjectId;

            attempt.LastActivityAt = now;
            attempt.ProgressMeasure = (!isMappedAttempt && isCompleting) ? 1.0 : Math.Clamp(dto.ProgressMeasure, 0.0, 1.0);
            attempt.SessionTimeMs = Math.Max(0, dto.SessionTimeMs);
            attempt.CurrentQuestionId = dto.CurrentQuestionId ?? attempt.CurrentQuestionId;
            attempt.ExitReason = dto.ExitReason ?? attempt.ExitReason;
            if (dto.SuspendData != null)
                attempt.SuspendDataJson = SanitizeClientSuspendData(dto.SuspendData);
        }

        bool effectiveMapped = !string.IsNullOrWhiteSpace(attempt.AssessmentId) &&
            !string.Equals(attempt.AssessmentId, "asmt_exam", StringComparison.OrdinalIgnoreCase);
        if (effectiveMapped && !isNewAttempt && isCompleting)
        {
            throw new ConflictException("Bài đánh giá phải được nộp và chốt điểm qua endpoint finalize.");
        }
        var shouldCompleteFreePractice = !effectiveMapped && isCompleting;

        // Load authoritative published questions for this assessment/lesson
        var assessmentMeta = effectiveMapped
            ? await _db.ContentAssessments.AsNoTracking().FirstOrDefaultAsync(a => a.Id == attempt.AssessmentId, cancellationToken)
            : null;

        Dictionary<string, ContentQuestion> scopeQuestions;
        if (effectiveMapped)
        {
            var mappedQuestions = await _db.AssessmentQuestions.AsNoTracking()
                .Include(aq => aq.Question)
                .Where(aq => aq.AssessmentId == attempt.AssessmentId && aq.Question != null && !aq.Question.IsDeleted &&
                             (aq.Question.Status == "published" || aq.Question.Status == "approved"))
                .Select(aq => aq.Question!)
                .ToListAsync(cancellationToken);

            if (mappedQuestions.Count > 0)
            {
                scopeQuestions = mappedQuestions.ToDictionary(q => q.Id, StringComparer.Ordinal);
            }
            else
            {
                scopeQuestions = await _db.ContentQuestions.AsNoTracking()
                    .Where(q => !q.IsDeleted && (q.Status == "published" || q.Status == "approved") && q.AssessmentId == attempt.AssessmentId)
                    .ToDictionaryAsync(q => q.Id, StringComparer.Ordinal, cancellationToken);
            }
        }
        else
        {
            scopeQuestions = !string.IsNullOrWhiteSpace(attempt.LessonId)
                ? await _db.ContentQuestions.AsNoTracking()
                    .Where(q => !q.IsDeleted && q.Status == "published" && q.LessonId == attempt.LessonId)
                    .ToDictionaryAsync(q => q.Id, StringComparer.Ordinal, cancellationToken)
                : new Dictionary<string, ContentQuestion>(StringComparer.Ordinal);
        }
        if (dto.Responses != null)
        {
            foreach (var (qId, rDto) in dto.Responses)
            {
                if (scopeQuestions.Count > 0 && !scopeQuestions.ContainsKey(qId))
                {
                    throw new ValidationException("QuestionId", $"Câu hỏi '{qId}' không hợp lệ hoặc không thuộc đề kiểm tra.");
                }

                var resp = attempt.Responses.FirstOrDefault(r => r.QuestionId == qId);
                if (resp == null)
                {
                    resp = new AssessmentResponse
                    {
                        AttemptId = attempt.Id,
                        QuestionId = qId,
                        SelectedOptionIdsJson = JsonSerializer.Serialize(rDto.SelectedOptionIds ?? new List<string>()),
                        FirstAnsweredAt = rDto.FirstAnsweredAt,
                        LastAnsweredAt = rDto.LastAnsweredAt,
                        ChangeCount = rDto.ChangeCount,
                        TimeSpentMs = rDto.TimeSpentMs,
                        IsCorrect = null // Never trust client IsCorrect before server grading
                    };
                    attempt.Responses.Add(resp);
                }
                else
                {
                    resp.SelectedOptionIdsJson = JsonSerializer.Serialize(rDto.SelectedOptionIds ?? new List<string>());
                    resp.FirstAnsweredAt = rDto.FirstAnsweredAt ?? resp.FirstAnsweredAt;
                    resp.LastAnsweredAt = rDto.LastAnsweredAt ?? resp.LastAnsweredAt;
                    resp.ChangeCount = rDto.ChangeCount;
                    resp.TimeSpentMs = rDto.TimeSpentMs;
                    // Never trust client IsCorrect before server grading
                }
            }
        }

        if (shouldCompleteFreePractice)
        {
            attempt.CompletionStatus = "completed";
            attempt.CompletedAt = now;
            attempt.IsFinalized = true;
            attempt.FinalizedAt = now;

            if (scopeQuestions.Count > 0)
            {
                int correctCount = 0;
                var snapshotDict = new Dictionary<string, object>();
                foreach (var resp in attempt.Responses)
                {
                    if (scopeQuestions.TryGetValue(resp.QuestionId, out var q))
                    {
                        List<string> selected;
                        try { selected = JsonSerializer.Deserialize<List<string>>(resp.SelectedOptionIdsJson) ?? new List<string>(); }
                        catch { selected = new List<string>(); }

                        var displaySnapshot = (JsonNode.Parse(attempt.SuspendDataJson ?? "{}") as JsonObject)?["questionSnapshots"]?[q.Id] as JsonObject;
                        var canonicalOptionsJson = displaySnapshot?["canonicalOptionsJson"]?.GetValue<string>();
                        var gradingQuestion = string.IsNullOrWhiteSpace(canonicalOptionsJson)
                            ? q
                            : new Models.ContentQuestion { Id = q.Id, Type = q.Type, CorrectAnswer = q.CorrectAnswer, OptionsJson = canonicalOptionsJson };
                        var graded = EvaluateAnswerServerSide(gradingQuestion, selected);
                        resp.IsCorrect = graded;
                        if (graded) correctCount++;

                        snapshotDict[q.Id] = new
                        {
                            prompt = q.Prompt,
                            options = JsonSerializer.Deserialize<List<string>>(q.OptionsJson ?? "[]") ?? new List<string>(),
                            correctAnswer = q.CorrectAnswer,
                            explanation = q.Explanation
                        };
                    }
                }

                var totalQ = Math.Max(scopeQuestions.Count, 1);
                attempt.ScoreRaw = correctCount;
                attempt.ScoreMin = 0.0;
                attempt.ScoreMax = totalQ;
                attempt.ScoreScaled = Math.Round((double)correctCount / totalQ, 4);
                var passThreshold = (assessmentMeta?.PassScore ?? 80) / 100.0;
                attempt.SuccessStatus = attempt.ScoreScaled >= passThreshold ? "passed" : "failed";

                // Persist server-owned immutable questionSnapshots
                JsonObject suspObj;
                try { suspObj = !string.IsNullOrWhiteSpace(attempt.SuspendDataJson) ? (JsonNode.Parse(attempt.SuspendDataJson)?.AsObject() ?? new JsonObject()) : new JsonObject(); }
                catch { suspObj = new JsonObject(); }
                suspObj["questionSnapshots"] = JsonSerializer.SerializeToNode(snapshotDict);
                attempt.SuspendDataJson = suspObj.ToJsonString();
            }
            else
            {
                attempt.ScoreRaw = 0;
                attempt.ScoreMin = 0.0;
                attempt.ScoreMax = Math.Max(attempt.Responses.Count, 1);
                attempt.ScoreScaled = 0.0;
                attempt.SuccessStatus = "failed";
            }
        }

        if (shouldCompleteFreePractice)
            await StudentProgressService.SynchronizeFinalizedAttemptAsync(_db, attempt, now, cancellationToken);
        await _db.SaveChangesAsync(cancellationToken);
        return attempt;
    }

    private static string? SanitizeClientSuspendData(JsonNode? node)
    {
        if (node == null) return null;
        if (node is JsonObject obj)
        {
            var clone = obj.DeepClone().AsObject();
            clone.Remove("questionSnapshots");
            return clone.ToJsonString();
        }
        return node.ToJsonString();
    }

    private static bool EvaluateAnswerServerSide(
        Models.ContentQuestion question,
        List<string> selectedOptions,
        string? overrideType = null,
        string? overrideCorrectAnswer = null)
    {
        var rawCorrect = overrideCorrectAnswer ?? question.CorrectAnswer;
        if (selectedOptions.Count == 0 || string.IsNullOrWhiteSpace(rawCorrect)) return false;
        var correct = rawCorrect.Trim();
        var qType = (overrideType ?? question.Type ?? string.Empty).Trim().ToLowerInvariant();

        if (qType is "multiple-choice" or "multiple_choice" or "single-choice" or "single_choice")
        {
            List<string> answerOptions;
            try { answerOptions = JsonSerializer.Deserialize<List<string>>(question.OptionsJson ?? "[]") ?? new List<string>(); }
            catch { answerOptions = new List<string>(); }
            var answerIndex = correct.Length == 1 && char.IsLetter(correct[0]) ? char.ToUpperInvariant(correct[0]) - 'A' : -1;
            if (answerIndex >= 0 && answerIndex < answerOptions.Count) correct = answerOptions[answerIndex];
        }

        if (qType == "true-false" || qType == "true_false")
        {
            if (selectedOptions.Count != 1) return false;
            return TryNormalizeBooleanToken(selectedOptions[0], out var actualBool) &&
                   TryNormalizeBooleanToken(correct, out var expectedBool) &&
                   actualBool == expectedBool;
        }

        if (qType == "true-false-group" || qType == "true_false_group")
        {
            var actualTokens = string.Join(",", selectedOptions)
                .Split(new[] { ',', ';', '|' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            var expectedTokens = correct
                .Split(new[] { ',', ';', '|' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            if (actualTokens.Length == 0 || actualTokens.Length != expectedTokens.Length) return false;
            for (int i = 0; i < actualTokens.Length; i++)
            {
                if (!TryNormalizeBooleanToken(actualTokens[i], out var aBool) ||
                    !TryNormalizeBooleanToken(expectedTokens[i], out var eBool) ||
                    aBool != eBool)
                {
                    return false;
                }
            }
            return true;
        }

        if (qType == "short-answer" || qType == "short_answer")
        {
            if (selectedOptions.Count != 1) return false;
            var sel = selectedOptions[0].Trim();
            var accepted = new List<string> { correct };
            if (!string.IsNullOrWhiteSpace(question.MetadataJson))
            {
                try
                {
                    using var doc = JsonDocument.Parse(question.MetadataJson);
                    if (doc.RootElement.TryGetProperty("acceptedAnswers", out var accElem) && accElem.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var a in accElem.EnumerateArray())
                        {
                            var s = a.GetString();
                            if (!string.IsNullOrWhiteSpace(s)) accepted.Add(s.Trim());
                        }
                    }
                }
                catch { }
            }

            foreach (var candidate in accepted)
            {
                if (string.Equals(sel, candidate, StringComparison.OrdinalIgnoreCase)) return true;
                if (TryParseMathNumber(sel, out var actualNum) &&
                    TryParseMathNumber(candidate, out var expectedNum) &&
                    Math.Abs(actualNum - expectedNum) <= 1e-6)
                {
                    return true;
                }
            }
            return false;
        }

        if (selectedOptions.Count == 1)
        {
            var sel = selectedOptions[0].Trim();
            return string.Equals(sel, correct, StringComparison.OrdinalIgnoreCase);
        }

        var expectedSet = correct.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        var actualSet = selectedOptions.Select(s => s.Trim()).ToHashSet(StringComparer.OrdinalIgnoreCase);
        return expectedSet.Count > 0 && expectedSet.SetEquals(actualSet);
    }

    private static bool TryNormalizeBooleanToken(string? raw, out bool value)
    {
        value = false;
        if (string.IsNullOrWhiteSpace(raw)) return false;
        switch (raw.Trim().ToLowerInvariant())
        {
            case "true":
            case "đúng":
            case "dung":
            case "1":
            case "đ":
            case "d":
                value = true;
                return true;
            case "false":
            case "sai":
            case "0":
            case "s":
                value = false;
                return true;
            default:
                return false;
        }
    }

    private static bool TryParseMathNumber(string? raw, out double value)
    {
        value = 0;
        if (string.IsNullOrWhiteSpace(raw)) return false;
        var norm = raw.Trim().Replace(',', '.');
        if (norm.Contains('/'))
        {
            var parts = norm.Split('/', StringSplitOptions.TrimEntries);
            if (parts.Length == 2 &&
                double.TryParse(parts[0], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var num) &&
                double.TryParse(parts[1], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var den) &&
                Math.Abs(den) > 1e-12 &&
                double.IsFinite(num / den))
            {
                value = num / den;
                return true;
            }
            return false;
        }

        if (double.TryParse(norm, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var parsed) &&
            double.IsFinite(parsed))
        {
            value = parsed;
            return true;
        }
        return false;
    }

    private static AssessmentAttemptResponseDto FormatAttempt(AssessmentAttempt a, bool maskAnswers = false)
    {
        var respDict = new Dictionary<string, AssessmentResponseItemDto>();
        foreach (var r in a.Responses ?? new List<AssessmentResponse>())
        {
            List<string> options;
            try { options = JsonSerializer.Deserialize<List<string>>(r.SelectedOptionIdsJson) ?? new List<string>(); } catch { options = new List<string>(); }

            respDict[r.QuestionId] = new AssessmentResponseItemDto
            {
                QuestionId = r.QuestionId,
                SelectedOptionIds = options,
                FirstAnsweredAt = r.FirstAnsweredAt,
                LastAnsweredAt = r.LastAnsweredAt,
                ChangeCount = r.ChangeCount,
                TimeSpentMs = r.TimeSpentMs,
                IsCorrect = maskAnswers || !string.Equals(a.CompletionStatus, "completed", StringComparison.OrdinalIgnoreCase) ? null : r.IsCorrect
            };
        }

        JsonNode? suspendNode = null;
        if (!string.IsNullOrEmpty(a.SuspendDataJson))
        {
            try
            {
                suspendNode = JsonNode.Parse(a.SuspendDataJson);
                if (suspendNode is JsonObject obj)
                {
                    obj.Remove("questionSnapshots");
                    obj.Remove("QuestionSnapshots");
                    if (maskAnswers) obj.Remove("resultBreakdown");
                }
            }
            catch { }
        }

        return new AssessmentAttemptResponseDto
        {
            Id = a.Id,
            UserId = a.UserId,
            AssessmentId = a.AssessmentId,
            LessonId = a.LessonId,
            SubjectId = a.SubjectId,
            AttemptNumber = a.AttemptNumber,
            StartedAt = a.StartedAt,
            LastActivityAt = a.LastActivityAt,
            CompletedAt = a.CompletedAt,
            CompletionStatus = a.CompletionStatus,
            SuccessStatus = maskAnswers ? "pending_release" : a.SuccessStatus,
            ProgressMeasure = a.ProgressMeasure,
            ScoreRaw = maskAnswers ? null : a.ScoreRaw,
            ScoreMin = a.ScoreMin,
            ScoreMax = a.ScoreMax,
            ScoreScaled = maskAnswers ? null : a.ScoreScaled,
            SessionTimeMs = a.SessionTimeMs,
            CurrentQuestionId = a.CurrentQuestionId,
            ExitReason = a.ExitReason,
            SuspendData = suspendNode,
            SchemaVersion = a.SchemaVersion,
            IsFinalized = a.IsFinalized || a.CompletionStatus == "completed",
            FinalizedAt = a.FinalizedAt,
            RowVersion = a.RowVersion is { Length: > 0 } ? Convert.ToBase64String(a.RowVersion) : string.Empty,
            Responses = respDict
        };
    }

    public async Task<AssessmentAttemptResponseDto> FinalizeAttemptAsync(
        string requestingUserId,
        string targetUserId,
        string attemptId,
        FinalizeAssessmentAttemptDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!string.Equals(requestingUserId, targetUserId, StringComparison.OrdinalIgnoreCase))
            throw new ForbiddenException("Chỉ học sinh sở hữu phiên làm bài mới có quyền nộp và chốt điểm.");
        if (attemptId.StartsWith("sess_", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Phiên practice/thi thử phải được nộp qua API phiên làm bài.");

        var attempt = await _db.AssessmentAttempts
            .Include(a => a.Responses)
            .FirstOrDefaultAsync(a => a.Id == attemptId, cancellationToken);

        var isNewAttempt = attempt == null;
        if (attempt == null)
            throw new NotFoundException($"Không tìm thấy phiên làm bài '{attemptId}'.");

        if (!string.Equals(attempt.UserId, requestingUserId, StringComparison.OrdinalIgnoreCase))
            throw new ForbiddenException("Bạn không có quyền nộp bài cho phiên làm bài của người dùng khác.");

        if (attempt.IsFinalized || attempt.CompletionStatus == "completed")
            throw new ConflictException("Phiên làm bài đã được chốt điểm và không thể nộp lại hoặc sửa đổi.");

        if (!string.IsNullOrWhiteSpace(dto.RowVersion))
        {
            byte[] clientVer;
            try { clientVer = Convert.FromBase64String(dto.RowVersion.Trim()); }
            catch (FormatException) { throw new ValidationException("RowVersion", "RowVersion không đúng định dạng Base64."); }
            if (attempt.RowVersion.Length == 0 || !attempt.RowVersion.SequenceEqual(clientVer))
                throw new ConflictException("Phiên làm bài đã bị thay đổi đồng thời (xung đột RowVersion).");
        }

        // Load authoritative question set for this assessment or lesson
        var pinnedLinks = !string.IsNullOrWhiteSpace(attempt.AssessmentId)
            ? await _db.AssessmentQuestions
                .AsNoTracking()
                .Include(aq => aq.Question)
                .Where(aq => aq.AssessmentId == attempt.AssessmentId)
                .OrderBy(aq => aq.OrderIndex)
                .ToListAsync(cancellationToken)
            : new List<AssessmentQuestion>();

        ContentAssessment? assessmentEntity = null;
        if (!string.IsNullOrWhiteSpace(attempt.AssessmentId))
        {
            assessmentEntity = await _db.ContentAssessments
                .AsNoTracking()
                .Include(a => a.Chapter)
                .Include(a => a.Lesson)
                    .ThenInclude(l => l!.Chapter)
                .FirstOrDefaultAsync(a => a.Id == attempt.AssessmentId, cancellationToken);
        }

        List<(ContentQuestion Question, string QuestionType, string CorrectAnswer, int Points)> gradingItems;
        if (pinnedLinks.Count > 0)
        {
            gradingItems = new List<(ContentQuestion, string, string, int)>();
            foreach (var link in pinnedLinks)
            {
                try
                {
                    if (assessmentEntity != null)
                    {
                        Features.Content.ContentAssessmentsService.ValidateMappedQuestionEligibility(assessmentEntity, link.Question, link.QuestionId);
                    }
                    else if (link.Question == null || link.Question.IsDeleted ||
                             (link.Question.Status != "published" && link.Question.Status != "approved"))
                    {
                        throw new ConflictException($"Câu hỏi '{link.QuestionId}' trong bài đánh giá đã bị xóa hoặc thu hồi.");
                    }
                }
                catch (ValidationException ex)
                {
                    throw new ConflictException(ex.Message);
                }

                // Grade from immutable pinned snapshot; fail closed if legacy un-snapshotted link drifted
                string effectiveType = link.PinnedQuestionType ?? link.Question.Type;
                string effectiveAnswer;
                if (link.PinnedCorrectAnswer != null)
                {
                    effectiveAnswer = link.PinnedCorrectAnswer;
                }
                else
                {
                    if (link.Question.Version != link.PinnedVersion ||
                        !string.Equals(link.Question.ContentFingerprint, link.PinnedFingerprint, StringComparison.Ordinal))
                    {
                        throw new ConflictException($"Câu hỏi '{link.QuestionId}' đã thay đổi so với phiên bản được ghim.");
                    }
                    effectiveAnswer = link.Question.CorrectAnswer;
                }

                gradingItems.Add((link.Question, effectiveType, effectiveAnswer, Math.Max(1, link.Points)));
            }
        }
        else
        {
            var fallbackQuestions = await _db.ContentQuestions
                .AsNoTracking()
                .Where(q => !q.IsDeleted && q.Status == "published" &&
                            ((!string.IsNullOrEmpty(attempt.AssessmentId) && q.AssessmentId == attempt.AssessmentId) ||
                             (!string.IsNullOrEmpty(attempt.LessonId) && q.LessonId == attempt.LessonId)))
                .OrderBy(q => q.OrderIndex)
                .ToListAsync(cancellationToken);
            gradingItems = fallbackQuestions.Select(q => (q, q.Type, q.CorrectAnswer, 1)).ToList();
        }

        if (gradingItems.Count == 0)
            throw new ValidationException("AssessmentId", "Bài đánh giá không có câu hỏi hợp lệ để chấm điểm.");

        var qMap = gradingItems.ToDictionary(x => x.Question.Id);
        if (dto.Answers != null)
        {
            foreach (var qid in dto.Answers.Keys)
            {
                if (!qMap.ContainsKey(qid))
                    throw new ValidationException("Answers", $"Câu hỏi '{qid}' không thuộc bài đánh giá/bài học này.");
            }
        }

        var now = _clock.UtcNow;
        double earned = 0;
        double totalPoints = gradingItems.Sum(x => x.Points);
        var attemptSnapshots = JsonNode.Parse(attempt.SuspendDataJson ?? "{}") as JsonObject;
        var displaySnapshots = attemptSnapshots?["questionSnapshots"] as JsonObject;

        foreach (var (q, qType, correctAns, pts) in gradingItems)
        {
            var selected = (dto.Answers != null && dto.Answers.TryGetValue(q.Id, out var ansList))
                ? (ansList ?? new List<string>())
                : new List<string>();
            var displaySnapshot = displaySnapshots?[q.Id] as JsonObject;
            var canonicalOptionsJson = displaySnapshot?["canonicalOptionsJson"]?.GetValue<string>();
            var gradingQuestion = string.IsNullOrWhiteSpace(canonicalOptionsJson)
                ? q
                : new Models.ContentQuestion { Id = q.Id, Type = q.Type, CorrectAnswer = correctAns, OptionsJson = canonicalOptionsJson };
            var isCorrect = EvaluateAnswerServerSide(gradingQuestion, selected, qType, correctAns);

            if (isCorrect)
            {
                earned += pts;
            }

            var resp = attempt.Responses.FirstOrDefault(r => r.QuestionId == q.Id);
            if (resp == null)
            {
                resp = new AssessmentResponse
                {
                    AttemptId = attempt.Id,
                    QuestionId = q.Id,
                    SelectedOptionIdsJson = JsonSerializer.Serialize(selected),
                    FirstAnsweredAt = now,
                    LastAnsweredAt = now,
                    ChangeCount = 0,
                    TimeSpentMs = 0,
                    IsCorrect = isCorrect
                };
                attempt.Responses.Add(resp);
            }
            else
            {
                resp.SelectedOptionIdsJson = JsonSerializer.Serialize(selected);
                resp.LastAnsweredAt = now;
                resp.IsCorrect = isCorrect;
            }
        }

        var passScorePercent = 50.0;
        if (!string.IsNullOrWhiteSpace(attempt.AssessmentId))
        {
            var assessment = await _db.ContentAssessments.AsNoTracking()
                .FirstOrDefaultAsync(a => a.Id == attempt.AssessmentId, cancellationToken);
            if (assessment != null) passScorePercent = assessment.PassScore;
        }

        var scaled = totalPoints > 0 ? Math.Round(earned / totalPoints, 4) : 0.0;
        attempt.ScoreRaw = earned;
        attempt.ScoreMin = 0;
        attempt.ScoreMax = totalPoints;
        attempt.ScoreScaled = scaled;
        attempt.ProgressMeasure = 1.0;
        attempt.SessionTimeMs = Math.Max(attempt.SessionTimeMs, dto.SessionTimeMs);
        attempt.CompletionStatus = "completed";
        attempt.SuccessStatus = (scaled * 100.0) >= passScorePercent ? "passed" : "failed";
        attempt.IsFinalized = true;
        attempt.FinalizedAt = now;
        attempt.CompletedAt = now;
        attempt.LastActivityAt = now;

        await StudentProgressService.SynchronizeFinalizedAttemptAsync(_db, attempt, now, cancellationToken);
        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            throw new ConflictException("Phiên làm bài đã được chốt điểm đồng thời bởi yêu cầu khác.");
        }

        var unreleased = await GetUnreleasedAssessmentIdsAsync(targetUserId, [attempt.AssessmentId], cancellationToken);
        return FormatAttempt(attempt, unreleased.Contains(attempt.AssessmentId));
    }

    private static bool EvaluateAttemptAnswer(string? questionType, string? correctAnswer, List<string> selected)
    {
        var normSelected = selected
            .Select(s => s?.Trim() ?? string.Empty)
            .Where(s => s.Length > 0)
            .ToList();

        if (normSelected.Count == 0 || string.IsNullOrWhiteSpace(correctAnswer))
            return false;

        var normType = (questionType ?? "multiple-choice").Trim().ToLowerInvariant();
        if (normType == "multiple-select")
        {
            var expectedSet = correctAnswer
                .Split(new[] { ',', ';', '|' }, StringSplitOptions.RemoveEmptyEntries)
                .Select(s => s.Trim().ToLowerInvariant())
                .Where(s => s.Length > 0)
                .ToHashSet();

            var actualSet = normSelected
                .Select(s => s.ToLowerInvariant())
                .ToHashSet();

            return expectedSet.Count > 0 && expectedSet.SetEquals(actualSet);
        }

        var singleSelected = string.Join(",", normSelected);
        return string.Equals(singleSelected, correctAnswer.Trim(), StringComparison.OrdinalIgnoreCase);
    }
}
