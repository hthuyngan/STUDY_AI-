using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace StudyAI.Features.Student;

public class StudentPracticeService : ILearnerPracticeService
{
    private readonly IApplicationDbContext _db;
    private readonly IStudentMasteryService? _masteryService;
    private readonly IRevisionPlannerService? _revisionPlannerService;
    private readonly IClock _clock;
    private readonly IIdGenerator _idGenerator;
    private readonly IExamBlueprintService? _blueprintService;

    public StudentPracticeService(
        IApplicationDbContext db,
        IClock clock,
        IIdGenerator idGenerator,
        IStudentMasteryService? masteryService = null,
        IRevisionPlannerService? revisionPlannerService = null,
        IExamBlueprintService? blueprintService = null)
    {
        _db = db;
        _clock = clock;
        _idGenerator = idGenerator;
        _masteryService = masteryService;
        _revisionPlannerService = revisionPlannerService;
        _blueprintService = blueprintService;
    }

    public async Task<List<ExamBlueprintDto>> GetExamBlueprintsAsync(string? subjectId, CancellationToken cancellationToken = default)
    {
        if (!ProductScope.IsSupportedSubjectId(subjectId))
            throw new ValidationException("Hệ thống chỉ hỗ trợ ôn thi môn Toán lớp 12.");
        var service = _blueprintService ?? new ExamBlueprintService();
        var blueprints = await service.GetAvailableBlueprintsAsync(subjectId, cancellationToken);
        var allCandidates = await _db.ContentQuestions.AsNoTracking()
            .Where(q => !q.IsDeleted && q.Status == "published" && q.SubjectId == ProductScope.SubjectId &&
                        (q.Grade == null || q.Grade == "12") && !string.IsNullOrWhiteSpace(q.CorrectAnswer))
            .Where(IsInPublishedCurriculum())
            .Where(IsInPublishedChapter())
            .ToListAsync(cancellationToken);
        foreach (var blueprint in blueprints)
        {
            var candidates = allCandidates.Where(q => q.SubjectId == blueprint.SubjectId).ToList();
            var selectableCount = 0;
            var shortages = new List<string>();
            foreach (var section in blueprint.Sections)
            {
                var type = NormalizeBlueprintType(section.QuestionType);
                var sectionCandidates = candidates.Where(q => NormalizeQuestionType(q.Type) == type).ToList();
                if (blueprint.BlueprintId == "chapter_mastery_revision")
                {
                    selectableCount += sectionCandidates.Count;
                    continue;
                }
                var targets = section.TargetCognitiveDistribution;
                if (targets.Count == 0)
                {
                    var available = sectionCandidates.Count;
                    selectableCount += Math.Min(available, section.QuestionCount);
                    if (available < section.QuestionCount) shortages.Add($"{section.Title}: cần {section.QuestionCount}, hiện có {available}");
                    continue;
                }
                foreach (var target in targets)
                {
                    var available = sectionCandidates.Count(q => CognitiveLevel(q) == target.Key);
                    selectableCount += Math.Min(available, target.Value);
                    if (available < target.Value)
                    {
                        var unclassified = sectionCandidates.Count(q => CognitiveLevel(q) == "unclassified");
                        shortages.Add($"{section.Title} ({target.Key}): cần {target.Value}, hiện có {available}" +
                            (unclassified > 0 ? $"; {unclassified} câu cùng dạng chưa phân loại mức độ" : string.Empty));
                    }
                }
            }
            var requiresChapter = blueprint.BlueprintId == "chapter_mastery_revision";
            blueprint.AvailableQuestions = selectableCount;
            if (requiresChapter)
            {
                foreach (var section in blueprint.Sections)
                    if (candidates.Count(q => NormalizeQuestionType(q.Type) == NormalizeBlueprintType(section.QuestionType)) < section.QuestionCount)
                        shortages.Add($"{section.Title}: ngân hàng hiện chưa đủ {section.QuestionType}");
            }
            blueprint.IsAvailable = shortages.Count == 0 &&
                blueprint.Sections.All(s => s.QuestionCount > 0) && selectableCount >= blueprint.TotalQuestions;
            blueprint.AvailabilityReason = requiresChapter
                ? blueprint.IsAvailable ? "Chọn một chương; hệ thống sẽ kiểm tra lại số câu khả dụng trước khi bắt đầu." : "Ngân hàng chưa đủ câu hỏi để tạo đề theo cấu trúc này."
                : blueprint.IsAvailable ? "Đủ câu hỏi published theo cấu trúc đề." :
                    shortages.Count > 0 ? string.Join("; ", shortages) : "Ngân hàng hiện chưa đủ câu hỏi theo cấu trúc đề.";
        }
        return blueprints;
    }

    public async Task<List<PublishedAssessmentSummaryDto>> GetPublishedAssessmentsAsync(string subjectId, CancellationToken cancellationToken = default)
    {
        ProductScope.EnforceScope(subjectId, "12");
        var rows = await _db.ContentAssessments.AsNoTracking()
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum)
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .Include(a => a.AssessmentQuestions).ThenInclude(link => link.Question)
            .Include(a => a.Questions)
            .Where(a => a.Status == "published" &&
                        a.AssessmentPurpose == StudyAI.Models.AssessmentPurposes.LessonAssessment &&
                        a.Lesson != null && a.Lesson.Status == "published" &&
                        a.Lesson.Chapter != null && a.Lesson.Chapter.IsActive && a.Lesson.Chapter.Status == "published")
            .OrderBy(a => a.Title)
            .ToListAsync(cancellationToken);
        return rows.Where(a => IsPublishedAssessmentScope(a))
            .Select(a => new PublishedAssessmentSummaryDto
        {
            Id = a.Id,
            Title = a.Title,
            LessonTitle = a.Lesson?.Title ?? string.Empty,
            SubjectId = a.Lesson?.Chapter?.SubjectId ?? a.Lesson?.Chapter?.CurriculumEdition?.Curriculum?.SubjectId ?? subjectId,
            ChapterId = a.Lesson?.ChapterId,
            ChapterTitle = a.Lesson?.Chapter?.Title,
            QuestionCount = a.AssessmentQuestions.Count > 0 ? a.AssessmentQuestions.Count : a.Questions.Count(q => !q.IsDeleted),
            DurationMinutes = Math.Clamp(a.DurationMinutes, 1, 240),
            PassingScore = a.PassScore,
            IsAvailable = Features.Content.AssessmentPublicationReadiness.Evaluate(a).Count == 0,
            AvailabilityReason = Features.Content.AssessmentPublicationReadiness.Evaluate(a).Count == 0
                ? "Sẵn sàng bắt đầu bài đánh giá."
                : "Bài đánh giá đang được Content kiểm tra nội dung; vui lòng chọn đề khác hoặc quay lại sau."
        }).Where(a => ProductScope.IsSupportedSubjectId(a.SubjectId)).ToList();
    }

    public async Task<PracticeSessionResponseDto> CreateBlueprintExamAsync(string userId, string userGrade, string blueprintId, string? chapterId, CancellationToken cancellationToken = default)
    {
        var blueprints = await GetExamBlueprintsAsync(ProductScope.SubjectId, cancellationToken);
        var blueprint = blueprints.FirstOrDefault(b => b.BlueprintId == blueprintId)
            ?? throw new NotFoundException($"Không tìm thấy cấu trúc đề '{blueprintId}'.");
        if (blueprint.BlueprintId == "chapter_mastery_revision" && string.IsNullOrWhiteSpace(chapterId))
            throw new ValidationException("Hãy chọn một chương để tạo đề ôn tập theo chương.");
        var activeExams = await _db.AssessmentAttempts.AsNoTracking()
            .Where(a => a.UserId == userId && a.AssessmentId == "asmt_exam" && a.CompletionStatus == "in_progress")
            .OrderByDescending(a => a.StartedAt).ToListAsync(cancellationToken);
        var activeExam = activeExams.FirstOrDefault(a =>
        {
            try { return JsonNode.Parse(a.SuspendDataJson ?? "{}")?["blueprintId"]?.GetValue<string>() == blueprintId; }
            catch { return false; }
        });
        if (activeExam != null) return await GetSessionAsync(userId, "student", activeExam.Id, cancellationToken);
        var query = _db.ContentQuestions.AsNoTracking()
            .Where(q => !q.IsDeleted && q.Status == "published" && q.SubjectId == blueprint.SubjectId &&
                        (q.Grade == null || q.Grade == "12") && !string.IsNullOrWhiteSpace(q.CorrectAnswer))
            .Where(IsInPublishedCurriculum())
            .Where(IsInPublishedChapter());
        if (!string.IsNullOrWhiteSpace(chapterId)) query = query.Where(q => q.ChapterId == chapterId);
        var candidates = await query.ToListAsync(cancellationToken);
        var selected = new List<(ContentQuestion Question, double Points, string QuestionType)>();
        foreach (var section in blueprint.Sections.OrderBy(s => s.SectionIndex))
        {
            var type = NormalizeBlueprintType(section.QuestionType);
            var pool = candidates.Where(q => NormalizeQuestionType(q.Type) == type).ToList();
            var sectionSelected = new List<ContentQuestion>();
            if (blueprint.BlueprintId == "chapter_mastery_revision")
            {
                sectionSelected = pool.OrderBy(_ => Guid.NewGuid()).Take(section.QuestionCount).ToList();
            }
            else if (section.TargetCognitiveDistribution.Count > 0)
            {
                foreach (var target in section.TargetCognitiveDistribution)
                {
                    var matched = pool.Where(q => CognitiveLevel(q) == target.Key).OrderBy(_ => Guid.NewGuid()).Take(target.Value).ToList();
                    if (matched.Count != target.Value)
                        throw new ConflictException($"Không đủ câu hỏi published cho {section.Title}: cần {target.Value} mức {target.Key}, hiện có {matched.Count}.");
                    sectionSelected.AddRange(matched);
                }
            }
            else sectionSelected = pool.OrderBy(_ => Guid.NewGuid()).Take(section.QuestionCount).ToList();
            if (sectionSelected.Count != section.QuestionCount)
                throw new ConflictException($"Không đủ câu hỏi published thuộc dạng {section.QuestionType}: cần {section.QuestionCount}, hiện có {sectionSelected.Count}.");
            var pointsPerQuestion = section.QuestionCount > 0 ? section.MaxSectionScore / section.QuestionCount : 0;
            selected.AddRange(sectionSelected.Select(q => (q, pointsPerQuestion, type)));
        }
        return await PersistExamSessionAsync(userId, blueprint.SubjectId, null, "Đề thi thử theo cấu trúc", "Đề được tạo từ blueprint; không phải đề thi chính thức", blueprint.DurationMinutes, selected, blueprint.MaxScore, blueprint.BlueprintId, null, null, cancellationToken);
    }

    public async Task<PracticeSessionResponseDto> CreateCourseExamSessionAsync(string userId, string examId, CancellationToken cancellationToken = default)
    {
        if (_db is DbContext context && context.Database.IsRelational())
        {
            return await context.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
            {
                await using var transaction = await context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, cancellationToken);
                var session = await CreateCourseExamSessionCoreAsync(userId, examId, cancellationToken);
                await transaction.CommitAsync(cancellationToken);
                return session;
            });
        }
        return await CreateCourseExamSessionCoreAsync(userId, examId, cancellationToken);
    }

    private async Task<PracticeSessionResponseDto> CreateCourseExamSessionCoreAsync(string userId, string examId, CancellationToken cancellationToken)
    {
        var now = _clock.UtcNow;
        var exam = await _db.TeacherExams.AsNoTracking().FirstOrDefaultAsync(e => e.Id == examId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy đề kiểm tra của khóa học.");
        if (exam.CourseId is null) throw new NotFoundException("Không tìm thấy đề kiểm tra của khóa học.");
        var hasEnrollment = await _db.CourseEnrollments.AnyAsync(ce => ce.CourseId == exam.CourseId && ce.StudentId == userId && (ce.Status == "active" || ce.Status == "settled"), cancellationToken);
        if (!hasEnrollment)
            throw new NotFoundException("Không tìm thấy đề kiểm tra của khóa học.");
        var isCourseActive = await _db.TeacherCourses.AnyAsync(c => c.Id == exam.CourseId && (c.Status == "approved" || c.Status == "completed"), cancellationToken);
        var customQuestions = await _db.TeacherAssessmentQuestions.AsNoTracking()
            .Where(q => q.OwnerType == "exam" && q.OwnerId == exam.Id)
            .OrderBy(q => q.OrderIndex)
            .ToListAsync(cancellationToken);
        if (exam.Status != "published" || exam.OpenAt > now || exam.CloseAt <= now || (exam.SourceAssessmentId == null && customQuestions.Count == 0) || !isCourseActive)
            throw new ConflictException("Đề kiểm tra chưa mở hoặc đã hết hạn.");
        var previous = await _db.AssessmentAttempts.AsNoTracking()
            .Where(a => a.UserId == userId && a.SuspendDataJson != null && a.SuspendDataJson.Contains(exam.Id))
            .OrderByDescending(a => a.StartedAt).FirstOrDefaultAsync(cancellationToken);
        if (previous != null)
        {
            if (previous.CompletionStatus == "completed") throw new ConflictException("Bạn đã nộp đề kiểm tra này.");
            return await GetSessionAsync(userId, "learner", previous.Id, cancellationToken);
        }
        if (customQuestions.Count > 0)
        {
            var selected = customQuestions.Select(q =>
            {
                string? metaJson = null;
                if (!string.IsNullOrWhiteSpace(q.AcceptedAnswersJson))
                {
                    try
                    {
                        var acc = JsonSerializer.Deserialize<List<string>>(q.AcceptedAnswersJson);
                        if (acc != null && acc.Count > 0) metaJson = JsonSerializer.Serialize(new { acceptedAnswers = acc });
                    }
                    catch { }
                }
                var cq = new ContentQuestion
                {
                    Id = q.Id,
                    SubjectId = ProductScope.SubjectId,
                    Prompt = q.Prompt,
                    OptionsJson = q.OptionsJson,
                    CorrectAnswer = q.CorrectAnswer,
                    Type = q.QuestionType,
                    Explanation = q.Explanation,
                    ImageUrl = q.ImageUrl,
                    MetadataJson = metaJson,
                    Status = "published"
                };
                return (cq, q.Points > 0 ? q.Points : 1.0, NormalizeQuestionType(q.QuestionType));
            }).ToList();
            var maxScore = selected.Sum(s => s.Item2);
            return await PersistExamSessionAsync(userId, ProductScope.SubjectId, null, exam.Title,
                "Đề kiểm tra của khóa học", Math.Clamp(exam.DurationMinutes, 1, 240),
                selected, maxScore, null, exam.SourceAssessmentId ?? exam.Id, 50, cancellationToken, exam);
        }
        return await CreatePublishedAssessmentSessionInternalAsync(userId, exam.SourceAssessmentId!, exam, cancellationToken);
    }

    public async Task<PracticeSessionResponseDto> CreatePublishedAssessmentSessionAsync(string userId, string userGrade, string assessmentId, CancellationToken cancellationToken = default)
        => await CreatePublishedAssessmentSessionInternalAsync(userId, assessmentId, null, cancellationToken);

    private async Task<PracticeSessionResponseDto> CreatePublishedAssessmentSessionInternalAsync(string userId, string assessmentId, TeacherExam? exam, CancellationToken cancellationToken)
    {
        var assessment = await _db.ContentAssessments.AsNoTracking()
            .Include(a => a.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(a => a.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum)
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .Include(a => a.AssessmentQuestions).ThenInclude(aq => aq.Question)
            .Include(a => a.Questions)
            .FirstOrDefaultAsync(a => a.Id == assessmentId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bài đánh giá.");
        var isTemplate = string.Equals(assessment.AssessmentPurpose, StudyAI.Models.AssessmentPurposes.ExamTemplate, StringComparison.OrdinalIgnoreCase);
        if (exam == null && isTemplate)
            throw new ForbiddenException("Đề kiểm tra mẫu chỉ được làm khi giáo viên phát hành cho lớp học của bạn.");
        if (assessment.Status != "published")
            throw new ConflictException("Bài đánh giá hoặc đề kiểm tra chưa được xuất bản.");
        var readinessIssues = Features.Content.AssessmentPublicationReadiness.Evaluate(assessment);
        if (readinessIssues.Count > 0)
            throw new ConflictException("Bài đánh giá hiện chưa khả dụng. Content cần xử lý điều kiện xuất bản trước khi học sinh có thể bắt đầu.");
        var subjectId = Features.Content.AssessmentPublicationReadiness.ResolveAssessmentSubjectId(assessment) ?? ProductScope.SubjectId;
        ProductScope.EnforceScope(subjectId, "12");
        var linked = assessment.AssessmentQuestions.OrderBy(aq => aq.OrderIndex).ToList();
        var selected = new List<(ContentQuestion Question, double Points, string QuestionType)>();
        if (linked.Count > 0)
        {
            foreach (var link in linked)
            {
                if (link.Question == null) throw new ConflictException("Bài đánh giá có câu hỏi không còn khả dụng.");
                var snapshot = new ContentQuestion
                {
                    Id = link.Question.Id, SubjectId = subjectId, Prompt = link.Question.Prompt,
                    OptionsJson = link.PinnedOptionsJson ?? link.Question.OptionsJson,
                    CorrectAnswer = link.PinnedCorrectAnswer ?? link.Question.CorrectAnswer,
                    Type = link.PinnedQuestionType ?? link.Question.Type, Explanation = link.Question.Explanation,
                    Difficulty = link.Question.Difficulty, Topic = link.Question.Topic, ImageUrl = link.Question.ImageUrl,
                    MetadataJson = link.Question.MetadataJson, Status = link.Question.Status
                };
                if (!IsSupportedExamQuestionType(snapshot.Type))
                    throw new ConflictException($"Dạng câu hỏi '{snapshot.Type}' của bài đánh giá chưa được hỗ trợ khi thi.");
                if (link.Points <= 0) throw new ConflictException("Bài đánh giá có câu hỏi chưa được gán điểm hợp lệ.");
                selected.Add((snapshot, link.Points, NormalizeQuestionType(snapshot.Type)));
            }
        }
        else
        {
            foreach (var question in assessment.Questions.OrderBy(q => q.OrderIndex))
            {
                if (question.IsDeleted || question.Status != "published" || string.IsNullOrWhiteSpace(question.CorrectAnswer))
                    throw new ConflictException("Bài đánh giá có câu hỏi không còn khả dụng.");
                if (!IsSupportedExamQuestionType(question.Type))
                    throw new ConflictException($"Dạng câu hỏi '{question.Type}' của bài đánh giá chưa được hỗ trợ khi thi.");
                selected.Add((question, 1, NormalizeQuestionType(question.Type)));
            }
        }
        if (selected.Count == 0) throw new ConflictException("Bài đánh giá chưa có câu hỏi khả dụng.");
        var maxScore = selected.Sum(s => s.Points);
        if (exam == null)
        {
            var duplicates = await _db.AssessmentAttempts.AsNoTracking().Where(a => a.UserId == userId && a.AssessmentId == assessment.Id && a.CompletionStatus == "in_progress" && !a.SuspendDataJson!.Contains("teacherExamId")).OrderByDescending(a => a.StartedAt).FirstOrDefaultAsync(cancellationToken);
            if (duplicates != null) return await GetSessionAsync(userId, "learner", duplicates.Id, cancellationToken);
        }
        var duration = exam?.DurationMinutes ?? assessment.DurationMinutes;
        return await PersistExamSessionAsync(userId, subjectId, assessment.LessonId, exam?.Title ?? assessment.Title,
            exam == null ? "Bài đánh giá đã xuất bản" : "Đề kiểm tra của lớp", Math.Clamp(duration, 1, 240),
            selected, maxScore, null, assessment.Id, assessment.PassScore, cancellationToken, exam);
    }

    private async Task<PracticeSessionResponseDto> PersistExamSessionAsync(string userId, string subjectId, string? lessonId, string title, string sourceLabel, int duration, List<(ContentQuestion Question, double Points, string QuestionType)> selected, double maxScore, string? blueprintId, string? assessmentId, int? passScorePercent, CancellationToken cancellationToken, TeacherExam? exam = null)
    {
        var now = _clock.UtcNow;
        var expiresAt = exam?.CloseAt is { } close && close < now.AddMinutes(duration) ? close : now.AddMinutes(duration);
        var sessionId = $"sess_{Guid.NewGuid():N}";
        var ids = selected.Select(x => x.Question.Id).ToList();
        var snapshot = new JsonObject();
        foreach (var item in selected)
        {
            var options = SafeDeserializeStringList(item.Question.OptionsJson);
            if (NormalizeQuestionType(item.Question.Type) is "multiple-choice" or "multiple-select" or "single-choice" or "mcq") ShuffleOptions(options);
            snapshot[item.Question.Id] = new JsonObject
            {
                ["correctAnswer"] = item.Question.CorrectAnswer, ["type"] = item.Question.Type,
                ["optionsJson"] = JsonSerializer.Serialize(options), ["canonicalOptionsJson"] = item.Question.OptionsJson,
                ["explanation"] = item.Question.Explanation,
                ["prompt"] = item.Question.Prompt, ["imageUrl"] = item.Question.ImageUrl,
                ["points"] = item.Points, ["questionType"] = item.QuestionType
            };
        }
        var data = new JsonObject
        {
            ["mode"] = "exam", ["questionIds"] = JsonSerializer.SerializeToNode(ids), ["timeLimitMinutes"] = duration,
            ["expiresAt"] = expiresAt.ToString("o"), ["title"] = title, ["sourceLabel"] = sourceLabel,
            ["blueprintId"] = blueprintId, ["assessmentId"] = assessmentId, ["scoreMax"] = maxScore,
            ["passScorePercent"] = passScorePercent, ["teacherExamId"] = exam?.Id,
            ["questionSnapshots"] = snapshot, ["answers"] = new JsonObject()
        };
        var attempt = new AssessmentAttempt
        {
            Id = sessionId, UserId = userId, AssessmentId = assessmentId ?? "asmt_exam", SubjectId = subjectId,
            LessonId = lessonId ?? string.Empty, AttemptNumber = 1, StartedAt = now, LastActivityAt = now,
            CompletionStatus = "in_progress", SuccessStatus = "unknown", ProgressMeasure = 0, SessionTimeMs = 0,
            ScoreMax = maxScore, SuspendDataJson = data.ToJsonString()
        };
        _db.AssessmentAttempts.Add(attempt);
        await _db.SaveChangesAsync(cancellationToken);
        return new PracticeSessionResponseDto
        {
            SessionId = sessionId, SubjectId = subjectId, LessonId = lessonId, Mode = "exam", Title = title,
            SourceLabel = sourceLabel, QuestionCount = selected.Count, TimeLimitMinutes = duration, StartedAt = now,
            ExpiresAt = expiresAt, Status = "in_progress", Questions = selected.Select(x => ToPracticeQuestion(x.Question, snapshot[x.Question.Id]!["optionsJson"]!.GetValue<string>())).ToList()
        };
    }

    private static PracticeQuestionDto ToPracticeQuestion(ContentQuestion q, string? optionsJson = null) => new()
    {
        Id = q.Id, Prompt = q.Prompt, Options = SafeDeserializeStringList(optionsJson ?? q.OptionsJson), ImageUrl = q.ImageUrl,
        Difficulty = q.Difficulty, Type = q.Type, Topic = q.Topic, SubjectId = q.SubjectId
    };

    private static string NormalizeBlueprintType(string type) => type switch
    {
        "multiple_choice" => "multiple-choice", "true_false_group" => "true-false-group", "short_answer" => "short-answer", _ => type
    };

    private static string NormalizeQuestionType(string? type) => (type ?? string.Empty).Trim().ToLowerInvariant().Replace('_', '-');

    private static System.Linq.Expressions.Expression<Func<ContentQuestion, bool>> IsInPublishedCurriculum() => q =>
        string.IsNullOrEmpty(q.LessonId) || (q.Lesson != null && q.Lesson.Status == "published" &&
            q.Lesson.Chapter != null && q.Lesson.Chapter.IsActive && q.Lesson.Chapter.Status == "published" &&
            (q.Lesson.Chapter.CurriculumEditionId == null ||
                (q.Lesson.Chapter.CurriculumEdition != null && q.Lesson.Chapter.CurriculumEdition.Status == "published" &&
                 q.Lesson.Chapter.CurriculumEdition.Curriculum != null && q.Lesson.Chapter.CurriculumEdition.Curriculum.Status == "published" &&
                 (q.Lesson.Chapter.CurriculumEdition.Curriculum.GradeLevel == null || q.Lesson.Chapter.CurriculumEdition.Curriculum.GradeLevel.Status != "archived") &&
                 (q.Lesson.Chapter.CurriculumEdition.Curriculum.Subject == null || q.Lesson.Chapter.CurriculumEdition.Curriculum.Subject.Status != "archived"))));

    private System.Linq.Expressions.Expression<Func<ContentQuestion, bool>> IsInPublishedChapter() => q =>
        q.ChapterId == null || _db.ContentChapters.Any(c => c.Id == q.ChapterId && c.IsActive && c.Status == "published" &&
            (c.SubjectId == ProductScope.SubjectId || c.CurriculumEdition != null && c.CurriculumEdition.Curriculum != null && c.CurriculumEdition.Curriculum.SubjectId == ProductScope.SubjectId) &&
            (c.CurriculumEditionId == null || c.CurriculumEdition != null && c.CurriculumEdition.Status == "published" && c.CurriculumEdition.Curriculum != null && c.CurriculumEdition.Curriculum.Status == "published"));

    private static bool IsPublishedAssessmentScope(ContentAssessment assessment)
    {
        var chapter = assessment.Lesson?.Chapter;
        if (chapter == null) return false;
        var subjectId = ResolveAssessmentSubjectId(chapter);
        if (!ProductScope.IsSupportedSubjectId(subjectId)) return false;
        var edition = chapter.CurriculumEdition;
        if (edition == null) return true;
        var curriculum = edition.Curriculum;
        return edition.Status == "published" && curriculum?.Status == "published" &&
               (curriculum.GradeLevel == null || curriculum.GradeLevel.Status != "archived") &&
               (curriculum.Subject == null || curriculum.Subject.Status != "archived");
    }

    private static string ResolveAssessmentSubjectId(ContentChapter chapter)
    {
        if (!string.IsNullOrWhiteSpace(chapter.SubjectId))
            return chapter.SubjectId;

        var curriculumSubject = chapter.CurriculumEdition?.Curriculum?.Subject;
        if (curriculumSubject != null && ProductScope.IsSupportedSubjectId(curriculumSubject.Code))
            return ProductScope.SubjectId;

        return chapter.CurriculumEdition?.Curriculum?.Subject?.Code is { Length: > 0 } code
            ? (ProductScope.IsSupportedSubjectId(code) ? ProductScope.SubjectId : code)
            : string.Empty;
    }

    private static bool IsSupportedExamQuestionType(string? type) => NormalizeQuestionType(type) is
        "multiple-choice" or "true-false" or "true-false-group" or "short-answer" or "essay";

    private static string CognitiveLevel(ContentQuestion question)
    {
        ExtractQuestionMetadata(question, out _, out var cognitiveLevel);
        return cognitiveLevel;
    }

    private static bool IsAdminRole(string userRole) =>
        string.Equals(userRole, "admin", StringComparison.OrdinalIgnoreCase);

    private static bool IsTeacherRole(string userRole) =>
        string.Equals(userRole, "teacher", StringComparison.OrdinalIgnoreCase) ||
        string.Equals(userRole, "admin", StringComparison.OrdinalIgnoreCase);

    private async Task<bool> CanAccessAttemptAsync(AssessmentAttempt attempt, string userId, string userRole)
    {
        if (attempt.UserId == userId) return true;
        if (IsAdminRole(userRole)) return true;
        if (IsTeacherRole(userRole))
        {
            var hasLegacyClassroomAccess = await _db.ClassroomStudents.AnyAsync(cs =>
                cs.StudentId == attempt.UserId && cs.Classroom != null && cs.Classroom.TeacherId == userId);
            if (hasLegacyClassroomAccess) return true;

            if (string.IsNullOrWhiteSpace(attempt.SuspendDataJson)) return false;
            string? teacherExamId;
            try
            {
                using var document = JsonDocument.Parse(attempt.SuspendDataJson);
                teacherExamId = document.RootElement.ValueKind == JsonValueKind.Object &&
                                document.RootElement.TryGetProperty("teacherExamId", out var examIdElement) &&
                                examIdElement.ValueKind == JsonValueKind.String
                    ? examIdElement.GetString()
                    : null;
            }
            catch (JsonException)
            {
                return false;
            }

            if (string.IsNullOrWhiteSpace(teacherExamId)) return false;
            return await _db.TeacherExams.AsNoTracking().AnyAsync(exam =>
                exam.Id == teacherExamId && exam.CourseId != null &&
                _db.TeacherCourses.Any(course => course.Id == exam.CourseId && course.TeacherId == userId));
        }
        return false;
    }

    private static void ExtractQuestionMetadata(ContentQuestion q, out List<string> skillIds, out string cognitiveLevel)
    {
        skillIds = new List<string>();
        cognitiveLevel = string.Empty;

        if (!string.IsNullOrEmpty(q.MetadataJson))
        {
            try
            {
                using var metaDoc = JsonDocument.Parse(q.MetadataJson);
                var root = metaDoc.RootElement;
                if (root.TryGetProperty("skillIds", out var sIds) && sIds.ValueKind == JsonValueKind.Array)
                {
                    skillIds = sIds.EnumerateArray()
                        .Select(x => x.GetString())
                        .Where(x => !string.IsNullOrEmpty(x))
                        .ToList()!;
                }
                else if (root.TryGetProperty("skills", out var skills) && skills.ValueKind == JsonValueKind.Array)
                {
                    skillIds = skills.EnumerateArray()
                        .Select(x => x.GetString())
                        .Where(x => !string.IsNullOrEmpty(x))
                        .ToList()!;
                }
                var cog = root.EnumerateObject().FirstOrDefault(p => string.Equals(p.Name, "cognitiveLevel", StringComparison.OrdinalIgnoreCase)).Value;
                if (cog.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(cog.GetString()))
                {
                    cognitiveLevel = NormalizeCognitiveLevel(cog.GetString());
                }
            }
            catch { }
        }

        if (string.IsNullOrEmpty(cognitiveLevel)) cognitiveLevel = NormalizeCognitiveLevel(q.Difficulty);
    }

    private static string NormalizeCognitiveLevel(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return "unclassified";
        var normalized = value.Trim().ToLowerInvariant().Replace('_', '-').Replace(' ', '-');
        var ascii = string.Concat(normalized.Normalize(System.Text.NormalizationForm.FormD)
            .Where(c => System.Globalization.CharUnicodeInfo.GetUnicodeCategory(c) != System.Globalization.UnicodeCategory.NonSpacingMark))
            .Normalize(System.Text.NormalizationForm.FormC);
        return ascii switch
        {
            "easy" or "nhan-biet" => "nhan_biet",
            "medium" or "thong-hieu" => "thong_hieu",
            "hard" or "van-dung" => "van_dung",
            "very-hard" or "van-dung-cao" => "van_dung_cao",
            _ => "unclassified"
        };
    }

    private static void ExtractAttemptContext(AssessmentAttempt attempt, out string? chapterId, out string? lessonId)
    {
        chapterId = null;
        lessonId = !string.IsNullOrEmpty(attempt.LessonId) ? attempt.LessonId : null;

        if (!string.IsNullOrEmpty(attempt.SuspendDataJson))
        {
            try
            {
                using var doc = JsonDocument.Parse(attempt.SuspendDataJson);
                var root = doc.RootElement;
                if (root.TryGetProperty("chapterId", out var cElem) && cElem.ValueKind == JsonValueKind.String)
                {
                    chapterId = cElem.GetString();
                }
                if (string.IsNullOrEmpty(lessonId) && root.TryGetProperty("lessonId", out var lElem) && lElem.ValueKind == JsonValueKind.String)
                {
                    lessonId = lElem.GetString();
                }
            }
            catch { }
        }
    }

    private static IQueryable<ContentQuestion> ApplyQuestionFilters(
        IQueryable<ContentQuestion> query,
        string subjectId,
        string? chapterId,
        string? lessonId,
        string? difficulty,
        string? skillId,
        string? questionType,
        string? grade,
        string? topicId)
    {
        query = query.Where(q => q.SubjectId == subjectId);

        if (!string.IsNullOrWhiteSpace(grade))
        {
            query = query.Where(q => q.Grade == grade);
        }

        if (!string.IsNullOrWhiteSpace(chapterId))
        {
            query = query.Where(q => q.ChapterId == chapterId);
        }

        if (!string.IsNullOrWhiteSpace(lessonId))
        {
            query = query.Where(q => q.LessonId == lessonId);
        }

        if (!string.IsNullOrWhiteSpace(topicId))
        {
            query = query.Where(q => q.Lesson != null
                && q.Lesson.TopicId == topicId
                && q.Lesson.Status == "published"
                && q.Lesson.Topic != null
                && q.Lesson.Topic.IsActive
                && q.Lesson.Chapter != null
                && q.Lesson.Chapter.IsActive
                && q.Lesson.Chapter.Status == "published"
                && (q.Lesson.Chapter.CurriculumEditionId == null
                    || (q.Lesson.Chapter.CurriculumEdition != null
                        && q.Lesson.Chapter.CurriculumEdition.Status == "published"
                        && q.Lesson.Chapter.CurriculumEdition.Curriculum != null
                        && q.Lesson.Chapter.CurriculumEdition.Curriculum.Status == "published"
                        && (q.Lesson.Chapter.CurriculumEdition.Curriculum.GradeLevel == null
                            || q.Lesson.Chapter.CurriculumEdition.Curriculum.GradeLevel.Status != "archived")
                        && (q.Lesson.Chapter.CurriculumEdition.Curriculum.Subject == null
                            || q.Lesson.Chapter.CurriculumEdition.Curriculum.Subject.Status != "archived"))));
        }

        if (!string.IsNullOrWhiteSpace(difficulty) && difficulty != "all")
        {
            var diff = difficulty.Trim().ToLowerInvariant();
            query = query.Where(q => q.Difficulty == diff ||
                (diff == "easy" && q.Difficulty == "nhan_biet") ||
                (diff == "medium" && q.Difficulty == "thong_hieu") ||
                (diff == "hard" && q.Difficulty == "van_dung") ||
                (diff == "very-hard" && q.Difficulty == "van_dung_cao") ||
                (diff == "very_hard" && q.Difficulty == "van_dung_cao") ||
                (diff == "nhan_biet" && q.Difficulty == "easy") ||
                (diff == "thong_hieu" && q.Difficulty == "medium") ||
                (diff == "van_dung" && q.Difficulty == "hard") ||
                (diff == "van_dung_cao" && (q.Difficulty == "very-hard" || q.Difficulty == "very_hard")));
        }

        if (!string.IsNullOrWhiteSpace(questionType) && questionType != "all")
        {
            var t = questionType.Trim().ToLowerInvariant().Replace("_", "-");
            if (t == "multiple-choice" || t == "mcq")
            {
                query = query.Where(q => q.Type == "multiple-choice" || q.Type == "multiple_choice" || q.Type == "multiple-select");
            }
            else if (t.Contains("true-false"))
            {
                query = query.Where(q => q.Type == "true-false" || q.Type == "true_false" || q.Type == "true_false_group");
            }
            else if (t.Contains("short-answer") || t == "short")
            {
                query = query.Where(q => q.Type == "short-answer" || q.Type == "short_answer");
            }
            else
            {
                query = query.Where(q => q.Type == questionType || q.Type == t);
            }
        }

        if (!string.IsNullOrWhiteSpace(skillId))
        {
            var skill = skillId.Trim();
            query = query.Where(q => (q.Topic != null && q.Topic.Contains(skill)) ||
                                     (q.Code != null && q.Code.Contains(skill)) ||
                                     (q.MetadataJson != null && q.MetadataJson.Contains(skill)));
        }

        return query;
    }

    private static List<string> SafeDeserializeStringList(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<string>();
        try
        {
            return JsonSerializer.Deserialize<List<string>>(json) ?? new List<string>();
        }
        catch
        {
            return new List<string>();
        }
    }

    public async Task<QuestionCountDto> GetQuestionCountAsync(
        string subjectId,
        string? chapterId,
        string? lessonId,
        string? difficulty,
        string? mode,
        string? grade,
        string userGrade,
        string? skillId = null,
        string? type = null,
        string? topicId = null,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(subjectId))
        {
            throw new ValidationException("Mã môn học (subjectId) là bắt buộc.");
        }

        var baseQuery = _db.ContentQuestions.AsNoTracking()
            .Where(q => !q.IsDeleted && q.Status == "published" && !string.IsNullOrWhiteSpace(q.CorrectAnswer));

        var query = ApplyQuestionFilters(baseQuery, subjectId, chapterId, lessonId, difficulty, skillId, type, grade, topicId);
        var count = await query.CountAsync(cancellationToken);
        return new QuestionCountDto { Count = count, AvailableQuestions = count };
    }

    public async Task<PracticeSessionResponseDto> CreateSessionAsync(
        string userId,
        string userGrade,
        CreatePracticeSessionRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.SubjectId))
        {
            throw new ValidationException("Mã môn học (SubjectId) là bắt buộc.");
        }

        ProductScope.EnforceScope(request.SubjectId, request.Grade);

        if (!string.IsNullOrWhiteSpace(request.BlueprintId))
            return await CreateBlueprintExamAsync(userId, userGrade, request.BlueprintId, request.ChapterId, cancellationToken);

        var baseQuery = _db.ContentQuestions.AsNoTracking()
            .Where(q => !q.IsDeleted && q.Status == "published" && !string.IsNullOrWhiteSpace(q.CorrectAnswer));

        var skillId = !string.IsNullOrWhiteSpace(request.SkillId)
            ? request.SkillId
            : (request.SkillIds != null && request.SkillIds.Count > 0 ? request.SkillIds[0] : null);

        var query = ApplyQuestionFilters(
            baseQuery,
            request.SubjectId,
            request.ChapterId,
            request.LessonId,
            request.Difficulty,
            skillId,
            request.QuestionType,
            request.Grade,
            request.TopicId);

        var totalAvailable = await query.CountAsync(cancellationToken);
        if (totalAvailable == 0)
        {
            throw new NotFoundException("Không tìm thấy câu hỏi phù hợp với yêu cầu.");
        }

        var limit = Math.Clamp(request.QuestionCount > 0 ? request.QuestionCount : 10, 1, 50);

        List<ContentQuestion> selectedQuestions;
        if (request.Mode == "adaptive")
        {
            selectedQuestions = await SelectAdaptiveQuestionsAsync(query, request, limit, userId, cancellationToken);
            if (selectedQuestions.Count == 0)
            {
                selectedQuestions = await query.OrderBy(q => Guid.NewGuid()).Take(limit).ToListAsync(cancellationToken);
            }
        }
        else
        {
            selectedQuestions = await query
                .OrderBy(q => Guid.NewGuid())
                .Take(limit)
                .ToListAsync(cancellationToken);
        }

        var sessionId = $"sess_{Guid.NewGuid():N}";
        var now = _clock.UtcNow;
        DateTimeOffset? expiresAt = null;

        var timeLimit = request.TimeLimitMinutes;
        if (request.Mode == "exam" && (!timeLimit.HasValue || timeLimit.Value <= 0))
        {
            timeLimit = request.SubjectId.Contains("math") ? 90 : (request.SubjectId.Contains("eng") ? 60 : 50);
        }

        if (timeLimit.HasValue && timeLimit.Value > 0)
        {
            expiresAt = now.AddMinutes(timeLimit.Value);
        }

        var questionIds = selectedQuestions.Select(q => q.Id).ToList();
        var displayedOptions = new Dictionary<string, List<string>>(StringComparer.Ordinal);
        var questionSnapshots = new JsonObject();
        foreach (var question in selectedQuestions)
        {
            var options = SafeDeserializeStringList(question.OptionsJson);
            if (NormalizeQuestionType(question.Type) is "multiple-choice" or "multiple-select" or "single-choice" or "mcq") ShuffleOptions(options);
            displayedOptions[question.Id] = options;
            questionSnapshots[question.Id] = new JsonObject
            {
                ["optionsJson"] = JsonSerializer.Serialize(options),
                ["canonicalOptionsJson"] = question.OptionsJson
            };
        }

        var suspendData = new JsonObject
        {
            ["mode"] = request.Mode,
            ["questionIds"] = JsonSerializer.SerializeToNode(questionIds),
            ["timeLimitMinutes"] = timeLimit,
            ["expiresAt"] = expiresAt?.ToString("o"),
            ["blueprintId"] = request.BlueprintId,
            ["chapterId"] = request.ChapterId,
            ["lessonId"] = request.LessonId,
            ["questionSnapshots"] = questionSnapshots,
            ["answers"] = new JsonObject()
        };

        var attempt = new AssessmentAttempt
        {
            Id = sessionId,
            UserId = userId,
            AssessmentId = request.Mode == "exam" ? "asmt_exam" : "asmt_practice",
            SubjectId = request.SubjectId,
            LessonId = request.LessonId ?? string.Empty,
            AttemptNumber = 1,
            StartedAt = now,
            LastActivityAt = now,
            CompletionStatus = "in_progress",
            SuccessStatus = "unknown",
            ProgressMeasure = 0.0,
            SessionTimeMs = 0,
            SuspendDataJson = suspendData.ToJsonString()
        };

        _db.AssessmentAttempts.Add(attempt);
        await _db.SaveChangesAsync(cancellationToken);

        var questionDtos = selectedQuestions.Select(q => new PracticeQuestionDto
        {
            Id = q.Id,
            Prompt = q.Prompt,
            Options = displayedOptions[q.Id],
            ImageUrl = q.ImageUrl,
            Difficulty = q.Difficulty,
            Type = q.Type,
            Topic = q.Topic,
            SubjectId = q.SubjectId
        }).ToList();

        return new PracticeSessionResponseDto
        {
            SessionId = sessionId,
            SubjectId = request.SubjectId,
            ChapterId = request.ChapterId,
            LessonId = request.LessonId,
            Mode = request.Mode,
            QuestionCount = questionDtos.Count,
            TimeLimitMinutes = timeLimit,
            StartedAt = now,
            ExpiresAt = expiresAt,
            Status = "in_progress",
            Questions = questionDtos,
            SavedAnswers = new Dictionary<string, string>()
        };
    }

    public async Task<PracticeSessionResponseDto> GetSessionAsync(
        string userId,
        string userRole,
        string sessionId,
        CancellationToken cancellationToken = default)
    {
        var attempt = await _db.AssessmentAttempts.AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == sessionId, cancellationToken);

        if (attempt == null)
        {
            throw new NotFoundException($"Không tìm thấy phiên luyện tập '{sessionId}'.");
        }

        if (!await CanAccessAttemptAsync(attempt, userId, userRole))
        {
            throw new ForbiddenException("Bạn không có quyền truy cập phiên luyện tập này.");
        }

        var suspendNode = string.IsNullOrEmpty(attempt.SuspendDataJson)
            ? new JsonObject()
            : JsonNode.Parse(attempt.SuspendDataJson)?.AsObject() ?? new JsonObject();

        var questionIds = suspendNode["questionIds"]?.AsArray()
            .Select(x => x?.GetValue<string>())
            .Where(x => !string.IsNullOrEmpty(x))
            .ToList()!;

        var questions = await _db.ContentQuestions.AsNoTracking()
            .Where(q => questionIds.Contains(q.Id))
            .ToListAsync(cancellationToken);

        var orderedQuestions = questionIds
            .Select(id => questions.FirstOrDefault(q => q.Id == id))
            .Where(q => q != null)
            .Select(q =>
            {
                var pinned = (suspendNode["questionSnapshots"] as JsonObject)?[q!.Id] as JsonObject;
                return new PracticeQuestionDto
                {
                    Id = q.Id,
                    Prompt = pinned?["prompt"]?.GetValue<string>() ?? q.Prompt,
                    Options = SafeDeserializeStringList(pinned?["optionsJson"]?.GetValue<string>() ?? q.OptionsJson),
                    ImageUrl = pinned?["imageUrl"]?.GetValue<string>() ?? q.ImageUrl,
                    Difficulty = q.Difficulty,
                    Type = pinned?["type"]?.GetValue<string>() ?? q.Type,
                    Topic = q.Topic,
                    SubjectId = q.SubjectId
                };
            })
            .ToList();

        var savedAnswers = new Dictionary<string, string>();
        if (suspendNode.TryGetPropertyValue("answers", out var ansNode) && ansNode is JsonObject ansObj)
        {
            foreach (var kvp in ansObj)
            {
                if (kvp.Value != null) savedAnswers[kvp.Key] = kvp.Value.ToString();
            }
        }
        var markedQuestionIds = suspendNode["markedQuestionIds"] is JsonArray markedArray
            ? markedArray.Select(x => x?.GetValue<string>()).Where(x => !string.IsNullOrEmpty(x)).Select(x => x!).ToList()
            : new List<string>();
        var questionTimeSpentMs = new Dictionary<string, int>(StringComparer.Ordinal);
        if (suspendNode["questionTimeSpentMs"] is JsonObject questionTimes)
        {
            foreach (var (questionId, value) in questionTimes)
            {
                if (value is JsonValue jsonValue && jsonValue.TryGetValue<int>(out var milliseconds) && milliseconds > 0)
                    questionTimeSpentMs[questionId] = milliseconds;
            }
        }

        DateTimeOffset? expiresAt = null;
        if (DateTimeOffset.TryParse(suspendNode["expiresAt"]?.GetValue<string>(), out var parsedExp))
        {
            expiresAt = parsedExp;
        }

        ExtractAttemptContext(attempt, out var chapterId, out var lessonId);

        return new PracticeSessionResponseDto
        {
            SessionId = attempt.Id,
            SubjectId = attempt.SubjectId,
            ChapterId = chapterId,
            LessonId = lessonId,
            Mode = suspendNode["mode"]?.GetValue<string>() ?? "practice",
            Title = suspendNode["title"]?.GetValue<string>(),
            SourceLabel = suspendNode["sourceLabel"]?.GetValue<string>(),
            QuestionCount = orderedQuestions.Count,
            TimeLimitMinutes = suspendNode["timeLimitMinutes"]?.GetValue<int?>(),
            StartedAt = attempt.StartedAt,
            ExpiresAt = expiresAt,
            Status = attempt.CompletionStatus,
            Questions = orderedQuestions,
            SavedAnswers = savedAnswers,
            MarkedQuestionIds = markedQuestionIds,
            QuestionTimeSpentMs = attempt.UserId == userId
                ? questionTimeSpentMs
                : new Dictionary<string, int>(StringComparer.Ordinal)
        };
    }

    public async Task SaveAnswerAsync(
        string userId,
        string userRole,
        string sessionId,
        SaveAnswerRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!_db.Database.IsSqlServer())
        {
            await SaveAnswerCoreAsync(userId, userRole, sessionId, request, cancellationToken);
            return;
        }

        var strategy = _db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _db.Database.BeginTransactionAsync(cancellationToken);
            await AcquireAttemptWriteLockAsync(sessionId, transaction, cancellationToken);
            await SaveAnswerCoreAsync(userId, userRole, sessionId, request, cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        });
    }

    private async Task AcquireAttemptWriteLockAsync(
        string sessionId,
        IDbContextTransaction transaction,
        CancellationToken cancellationToken)
    {
        await using var command = _db.Database.GetDbConnection().CreateCommand();
        command.Transaction = transaction.GetDbTransaction();
        command.CommandText = "DECLARE @result int; EXEC @result = sys.sp_getapplock @Resource = @resource, @LockMode = N'Exclusive', @LockOwner = N'Transaction', @LockTimeout = 15000; SELECT @result;";
        var resource = command.CreateParameter();
        resource.ParameterName = "@resource";
        resource.Value = $"practice-attempt:{sessionId}";
        command.Parameters.Add(resource);

        var result = Convert.ToInt32(await command.ExecuteScalarAsync(cancellationToken));
        if (result < 0)
            throw new ConflictException("Phiên đang được cập nhật; vui lòng thử lại.");
    }

    private async Task SaveAnswerCoreAsync(
        string userId,
        string userRole,
        string sessionId,
        SaveAnswerRequest request,
        CancellationToken cancellationToken)
    {
        var attempt = await _db.AssessmentAttempts
            .FirstOrDefaultAsync(a => a.Id == sessionId, cancellationToken);

        if (attempt == null)
        {
            throw new NotFoundException($"Không tìm thấy phiên luyện tập '{sessionId}'.");
        }

        if (!await CanAccessAttemptAsync(attempt, userId, userRole))
        {
            throw new ForbiddenException("Bạn không có quyền truy cập phiên luyện tập này.");
        }

        if (attempt.UserId != userId)
        {
            throw new ForbiddenException("Chỉ học sinh sở hữu phiên làm bài mới có quyền lưu câu trả lời.");
        }

        if (!string.Equals(attempt.CompletionStatus, "in_progress", StringComparison.OrdinalIgnoreCase))
        {
            throw new ValidationException("Phiên luyện tập không còn hoạt động, không thể lưu câu trả lời.");
        }

        if (request.TimeSpentMs < 0 || request.TotalTimeSpentMs < 0)
        {
            throw new ValidationException("Thời gian làm câu không được âm.");
        }

        var suspendNode = string.IsNullOrEmpty(attempt.SuspendDataJson)
            ? new JsonObject()
            : JsonNode.Parse(attempt.SuspendDataJson)?.AsObject() ?? new JsonObject();

        var questionIds = suspendNode["questionIds"]?.AsArray().Select(x => x?.GetValue<string>())
            .Where(x => !string.IsNullOrEmpty(x)).ToHashSet(StringComparer.Ordinal) ?? new HashSet<string>(StringComparer.Ordinal);
        if (!questionIds.Contains(request.QuestionId)) throw new ValidationException("Câu hỏi không thuộc phiên làm bài này.");
        if (DateTimeOffset.TryParse(suspendNode["expiresAt"]?.GetValue<string>(), out var expiresAt) && _clock.UtcNow >= expiresAt)
            throw new ConflictException("Đã hết thời gian làm bài; đáp án mới không được lưu.");

        if (!suspendNode.ContainsKey("answers"))
        {
            suspendNode["answers"] = new JsonObject();
        }

        var answersObj = suspendNode["answers"]!.AsObject();
        if (request.IsMarkedForReview == null || !string.IsNullOrEmpty(request.Answer))
            answersObj[request.QuestionId] = request.Answer;
        var questionTimes = suspendNode["questionTimeSpentMs"] as JsonObject ?? new JsonObject();
        suspendNode["questionTimeSpentMs"] = questionTimes;
        var previousTimeMs = Math.Max(0, questionTimes[request.QuestionId]?.GetValue<int>() ?? 0);
        int acceptedTimeMs;
        int cumulativeTimeMs;
        if (request.TotalTimeSpentMs.HasValue)
        {
            var requestedTotalMs = Math.Max(0, request.TotalTimeSpentMs.Value);
            var delta = requestedTotalMs - previousTimeMs;
            if (delta > 300_000)
                throw new ValidationException("Khoảng thời gian ghi nhận vượt giới hạn cho phép.");
            acceptedTimeMs = Math.Max(0, delta);
            cumulativeTimeMs = previousTimeMs + acceptedTimeMs;
        }
        else
        {
            acceptedTimeMs = Math.Clamp(request.TimeSpentMs, 0, 300_000);
            cumulativeTimeMs = previousTimeMs + acceptedTimeMs;
        }
        if (cumulativeTimeMs > 0)
        {
            questionTimes[request.QuestionId] = cumulativeTimeMs;
        }
        if (request.IsMarkedForReview.HasValue)
        {
            var markedIds = suspendNode["markedQuestionIds"] as JsonArray ?? new JsonArray();
            if (suspendNode["markedQuestionIds"] == null) suspendNode["markedQuestionIds"] = markedIds;
            var exists = markedIds.Any(node => string.Equals(node?.GetValue<string>(), request.QuestionId, StringComparison.Ordinal));
            if (request.IsMarkedForReview.Value && !exists) markedIds.Add(request.QuestionId);
            if (!request.IsMarkedForReview.Value && exists)
            {
                for (var index = markedIds.Count - 1; index >= 0; index--)
                    if (string.Equals(markedIds[index]?.GetValue<string>(), request.QuestionId, StringComparison.Ordinal)) markedIds.RemoveAt(index);
            }
        }

        var now = _clock.UtcNow;
        attempt.SuspendDataJson = suspendNode.ToJsonString();
        attempt.LastActivityAt = now;
        attempt.SessionTimeMs += acceptedTimeMs;

        await _db.SaveChangesAsync(cancellationToken);
    }

    public async Task<CheckQuestionResponse> CheckSingleQuestionAsync(
        string userId,
        string userRole,
        string sessionId,
        CheckQuestionRequest request,
        CancellationToken cancellationToken = default)
    {
        var attempt = await _db.AssessmentAttempts.AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == sessionId, cancellationToken);

        if (attempt == null)
        {
            throw new NotFoundException($"Không tìm thấy phiên luyện tập '{sessionId}'.");
        }

        if (!await CanAccessAttemptAsync(attempt, userId, userRole))
        {
            throw new ForbiddenException("Bạn không có quyền truy cập phiên luyện tập này.");
        }

        if (attempt.UserId != userId)
        {
            throw new ForbiddenException("Chỉ học sinh sở hữu phiên làm bài mới có quyền kiểm tra câu hỏi.");
        }

        var suspendNode = string.IsNullOrEmpty(attempt.SuspendDataJson)
            ? new JsonObject()
            : JsonNode.Parse(attempt.SuspendDataJson)?.AsObject() ?? new JsonObject();

        var mode = suspendNode["mode"]?.GetValue<string>() ?? "practice";
        if (mode == "exam")
        {
            throw new ForbiddenException("Chế độ thi thử không cho phép kiểm tra đáp án tức thời.");
        }

        var questionIds = suspendNode["questionIds"]?.AsArray().Select(x => x?.GetValue<string>())
            .Where(x => !string.IsNullOrEmpty(x)).ToHashSet(StringComparer.Ordinal) ?? new HashSet<string>(StringComparer.Ordinal);
        if (!questionIds.Contains(request.QuestionId)) throw new ValidationException("Câu hỏi không thuộc phiên làm bài này.");

        var question = await _db.ContentQuestions.AsNoTracking()
            .FirstOrDefaultAsync(q => q.Id == request.QuestionId && !q.IsDeleted && q.Status == "published", cancellationToken);

        if (question == null)
        {
            throw new NotFoundException($"Không tìm thấy câu hỏi published '{request.QuestionId}'.");
        }

        var questionSnapshot = (suspendNode["questionSnapshots"] as JsonObject)?[question.Id] as JsonObject;
        var canonicalOptionsJson = questionSnapshot?["canonicalOptionsJson"]?.GetValue<string>();
        var gradingQuestion = string.IsNullOrWhiteSpace(canonicalOptionsJson)
            ? question
            : new ContentQuestion { Id = question.Id, Type = question.Type, CorrectAnswer = question.CorrectAnswer, OptionsJson = canonicalOptionsJson };
        bool isCorrect = EvaluateAnswer(gradingQuestion, request.Answer);

        return new CheckQuestionResponse
        {
            QuestionId = question.Id,
            IsCorrect = isCorrect,
            CorrectAnswer = ResolveCorrectAnswer(gradingQuestion),
            Explanation = question.Explanation
        };
    }

    public async Task<PracticeResultDto> SubmitSessionAsync(
        string userId,
        string userRole,
        string sessionId,
        SubmitPracticeSessionRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!_db.Database.IsSqlServer())
            return await SubmitSessionCoreAsync(userId, userRole, sessionId, request, cancellationToken);

        var strategy = _db.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _db.Database.BeginTransactionAsync(cancellationToken);
            await AcquireAttemptWriteLockAsync(sessionId, transaction, cancellationToken);
            var result = await SubmitSessionCoreAsync(userId, userRole, sessionId, request, cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return result;
        });
    }

    private async Task<PracticeResultDto> SubmitSessionCoreAsync(
        string userId,
        string userRole,
        string sessionId,
        SubmitPracticeSessionRequest request,
        CancellationToken cancellationToken)
    {
        var attempt = await _db.AssessmentAttempts
            .Include(a => a.Responses)
            .FirstOrDefaultAsync(a => a.Id == sessionId, cancellationToken);

        if (attempt == null)
        {
            throw new NotFoundException($"Không tìm thấy phiên luyện tập '{sessionId}'.");
        }

        if (!await CanAccessAttemptAsync(attempt, userId, userRole))
        {
            throw new ForbiddenException("Bạn không có quyền nộp bài cho phiên luyện tập này.");
        }

        if (attempt.UserId != userId)
        {
            throw new ForbiddenException("Chỉ học sinh sở hữu phiên làm bài mới có quyền nộp bài cho phiên luyện tập này.");
        }

        if (request.SessionTimeMs < 0)
            throw new ValidationException("Tổng thời gian làm bài không được âm.");

        var now = _clock.UtcNow;

        if (attempt.IsFinalized || attempt.CompletionStatus == "completed")
        {
            var completedData = JsonNode.Parse(attempt.SuspendDataJson ?? "{}")?.AsObject();
            var completedExamId = completedData?["teacherExamId"]?.GetValue<string>();
            if (completedExamId != null && !await _db.TeacherExams.AsNoTracking()
                .AnyAsync(e => e.Id == completedExamId && e.PublishResults, cancellationToken))
                throw new ForbiddenException("Bài đã nộp. Giáo viên chưa công bố kết quả.");
            return await GetSessionResultAsync(userId, userRole, sessionId, cancellationToken);
        }

        var suspendNode = string.IsNullOrEmpty(attempt.SuspendDataJson)
            ? new JsonObject()
            : JsonNode.Parse(attempt.SuspendDataJson)?.AsObject() ?? new JsonObject();

        bool isPastDeadline = false;
        if (suspendNode.TryGetPropertyValue("expiresAt", out var expNode) &&
            DateTimeOffset.TryParse(expNode?.GetValue<string>(), out var expiresAt))
        {
            if (now > expiresAt)
            {
                isPastDeadline = true;
            }
        }

        var questionIds = suspendNode["questionIds"]?.AsArray()
            .Select(x => x?.GetValue<string>())
            .Where(x => !string.IsNullOrEmpty(x))
            .ToList()!;

        var questions = await _db.ContentQuestions.AsNoTracking()
            .Where(q => questionIds.Contains(q.Id))
            .ToListAsync(cancellationToken);
        var customQuestions = await _db.TeacherAssessmentQuestions.AsNoTracking()
            .Where(q => questionIds.Contains(q.Id))
            .ToListAsync(cancellationToken);

        var snapshotQuestions = suspendNode["questionSnapshots"] as JsonObject;
        var blueprintId = suspendNode["blueprintId"]?.GetValue<string>();

        var resolvedQuestionSnapshots = snapshotQuestions;
        int correctCount = 0;
        int incorrectCount = 0;
        int unansweredCount = 0;
        bool hasPendingEssay = false;
        double earnedPoints = 0;
        var maxPoints = suspendNode["scoreMax"]?.GetValue<double?>();
        var questionResults = new List<QuestionResultItemDto>();

        foreach (var qId in questionIds)
        {
            var q = questions.FirstOrDefault(x => x.Id == qId);
            if (q == null)
            {
                var tq = customQuestions.FirstOrDefault(x => x.Id == qId);
                if (tq != null)
                {
                    q = new ContentQuestion
                    {
                        Id = tq.Id, SubjectId = ProductScope.SubjectId, Prompt = tq.Prompt,
                        OptionsJson = tq.OptionsJson, CorrectAnswer = tq.CorrectAnswer,
                        Type = tq.QuestionType, Explanation = tq.Explanation, ImageUrl = tq.ImageUrl
                    };
                }
            }
            var questionSnapshot = snapshotQuestions?[qId] as JsonObject;
            if (q == null && questionSnapshot == null) continue;
            q ??= new ContentQuestion { Id = qId, SubjectId = ProductScope.SubjectId };

            var gradingQuestion = q;
            if (questionSnapshot != null)
            {
                gradingQuestion = new ContentQuestion
                {
                    Id = q.Id, SubjectId = q.SubjectId, Prompt = questionSnapshot["prompt"]?.GetValue<string>() ?? q.Prompt,
                    OptionsJson = questionSnapshot["canonicalOptionsJson"]?.GetValue<string>() ?? q.OptionsJson,
                    CorrectAnswer = questionSnapshot["correctAnswer"]?.GetValue<string>() ?? q.CorrectAnswer,
                    Type = questionSnapshot["type"]?.GetValue<string>() ?? q.Type,
                    Explanation = questionSnapshot["explanation"]?.GetValue<string>() ?? q.Explanation,
                    Difficulty = q.Difficulty, Topic = q.Topic, MetadataJson = q.MetadataJson
                };
            }

            string studentAns = string.Empty;
            if (!isPastDeadline && request.Answers != null && !string.IsNullOrEmpty(qId) && request.Answers.TryGetValue(qId, out var ans))
            {
                studentAns = ans?.Trim() ?? string.Empty;
            }
            else if (suspendNode.TryGetPropertyValue("answers", out var aNode) &&
                     aNode is JsonObject ansObj &&
                     !string.IsNullOrEmpty(qId) &&
                     ansObj.TryGetPropertyValue(qId, out var valNode))
            {
                studentAns = valNode?.ToString().Trim() ?? string.Empty;
            }

            bool isAnswered = !string.IsNullOrWhiteSpace(studentAns);
            var normalizedType = NormalizeQuestionType(gradingQuestion.Type);
            bool isEssay = normalizedType == "essay";
            bool? isCorrectNullable = isEssay ? null : (isAnswered && EvaluateAnswer(gradingQuestion, studentAns));
            bool isCorrect = isCorrectNullable == true;
            var questionPoints = questionSnapshot?["points"]?.GetValue<double>() ?? 1d;
            double? pointsEarnedNullable = isEssay ? null : (isCorrect ? questionPoints : 0d);
            double pointsEarned = pointsEarnedNullable ?? 0d;
            if (!isEssay && isAnswered && !isCorrect && blueprintId == "moet_thpt_2025_official" &&
                normalizedType == "true-false-group")
            {
                var submittedParts = SplitAnswer(studentAns);
                var correctParts = SplitAnswer(gradingQuestion.CorrectAnswer);
                if (submittedParts.Count == 4 && correctParts.Count == 4)
                {
                    var matched = submittedParts.Zip(correctParts).Count(pair => pair.First == pair.Second);
                    pointsEarned = matched switch { 1 => 0.1, 2 => 0.25, 3 => 0.5, 4 => questionPoints, _ => 0 };
                    pointsEarnedNullable = pointsEarned;
                }
            }
            earnedPoints += pointsEarned;

            if (isEssay) hasPendingEssay = true;
            else if (!isAnswered) unansweredCount++;
            else if (isCorrect) correctCount++;
            else incorrectCount++;

            ExtractQuestionMetadata(gradingQuestion, out var sIds, out var cogLevel);

            questionResults.Add(new QuestionResultItemDto
            {
                QuestionId = q.Id,
                Prompt = gradingQuestion.Prompt,
                Options = SafeDeserializeStringList(questionSnapshot?["optionsJson"]?.GetValue<string>() ?? gradingQuestion.OptionsJson),
                StudentAnswer = studentAns,
                CorrectAnswer = isEssay ? string.Empty : ResolveCorrectAnswer(gradingQuestion),
                IsCorrect = isCorrect,
                Explanation = gradingQuestion.Explanation,
                Difficulty = gradingQuestion.Difficulty,
                Type = gradingQuestion.Type,
                QuestionType = gradingQuestion.Type,
                SkillIds = sIds,
                CognitiveLevel = cogLevel,
                PointsEarned = pointsEarned,
                MaxPoints = questionPoints,
                TimeSpentMs = suspendNode["questionTimeSpentMs"]?[q.Id]?.GetValue<int>() ?? 0
            });

            var resp = attempt.Responses.FirstOrDefault(r => r.QuestionId == q.Id);
            if (resp == null)
            {
                resp = new AssessmentResponse
                {
                    AttemptId = attempt.Id,
                    QuestionId = q.Id,
                    SelectedOptionIdsJson = JsonSerializer.Serialize(new List<string> { studentAns }),
                    FirstAnsweredAt = now,
                    LastAnsweredAt = now,
                    ChangeCount = isAnswered ? 1 : 0,
                    TimeSpentMs = suspendNode["questionTimeSpentMs"]?[q.Id]?.GetValue<int>() ?? 0,
                    IsCorrect = isCorrectNullable,
                    PointsEarned = pointsEarnedNullable
                };
                attempt.Responses.Add(resp);
            }
            else
            {
                resp.SelectedOptionIdsJson = JsonSerializer.Serialize(new List<string> { studentAns });
                resp.LastAnsweredAt = now;
                resp.TimeSpentMs = suspendNode["questionTimeSpentMs"]?[q.Id]?.GetValue<int>() ?? resp.TimeSpentMs;
                resp.IsCorrect = isCorrectNullable;
                resp.PointsEarned = pointsEarnedNullable;
            }
        }

        int totalQ = questionIds.Count;
        double scoreRaw = snapshotQuestions != null ? Math.Round(earnedPoints, 4) : correctCount;
        double effectiveMax = snapshotQuestions != null ? maxPoints.GetValueOrDefault() : totalQ;
        double scoreScaled = effectiveMax > 0 ? Math.Round(scoreRaw / effectiveMax * 10.0, 1) : 0.0;
        var assessmentId = suspendNode["assessmentId"]?.GetValue<string>();
        var passScorePercent = suspendNode["passScorePercent"]?.GetValue<int?>();
        if (!passScorePercent.HasValue && !string.IsNullOrWhiteSpace(assessmentId))
            passScorePercent = await _db.ContentAssessments.AsNoTracking().Where(a => a.Id == assessmentId).Select(a => (int?)a.PassScore).FirstOrDefaultAsync(cancellationToken);
        bool passed = scoreScaled >= (passScorePercent.HasValue ? passScorePercent.Value / 10.0 : 5.0);

        attempt.CompletionStatus = "completed";
        attempt.GradingStatus = hasPendingEssay ? "pending_review" : "auto_graded";
        attempt.SuccessStatus = hasPendingEssay ? "unknown" : (passed ? "passed" : "failed");
        attempt.CompletedAt = now;
        attempt.LastActivityAt = now;
        attempt.ProgressMeasure = 1.0;
        attempt.ScoreRaw = scoreRaw;
        attempt.ScoreScaled = scoreScaled;
        attempt.ScoreMin = 0.0;
        // Keep the persisted denominator aligned with the denominator used for ScoreScaled.
        // Legacy sessions without pinned question snapshots are scored per question.
        attempt.ScoreMax = effectiveMax > 0 ? effectiveMax : 10.0;
        if (suspendNode["questionTimeSpentMs"] is JsonObject recordedQuestionTimes && recordedQuestionTimes.Count > 0)
        {
            long recordedTotalMs = 0;
            foreach (var (_, value) in recordedQuestionTimes)
            {
                if (value is JsonValue jsonValue && jsonValue.TryGetValue<int>(out var milliseconds) && milliseconds > 0)
                    recordedTotalMs += milliseconds;
            }
            attempt.SessionTimeMs = (int)Math.Min(int.MaxValue, recordedTotalMs);
        }
        else if (request.SessionTimeMs > 0)
        {
            // Keep legacy sessions compatible when they have no per-question timing data.
            attempt.SessionTimeMs = request.SessionTimeMs;
        }
        attempt.IsFinalized = true;
        attempt.FinalizedAt = now;

        suspendNode["resultBreakdown"] = JsonSerializer.SerializeToNode(questionResults);
        attempt.SuspendDataJson = suspendNode.ToJsonString();

        // Persist the completed attempt before downstream mastery and plan queries read it.
        await _db.SaveChangesAsync(cancellationToken);

        // 3. Update Mastery Scores & Spaced Repetition
        if (_masteryService != null)
        {
            try
            {
                await _masteryService.UpdateMasteryFromAttemptAsync(attempt.UserId, attempt.Id, cancellationToken);
            }
            catch
            {
                // Non-blocking mastery update
            }
        }

        if (_revisionPlannerService != null && string.Equals(suspendNode["mode"]?.GetValue<string>(), "exam", StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                await _revisionPlannerService.AutoAdjustPlanAfterExamAsync(attempt.UserId, attempt.SubjectId, attempt.Id, cancellationToken);
            }
            catch
            {
                // Non-blocking revision planner update
            }
        }

        await _db.SaveChangesAsync(cancellationToken);

        ExtractAttemptContext(attempt, out var chapterId, out var lessonId);

        if (suspendNode["teacherExamId"]?.GetValue<string>() is string examId &&
            !await _db.TeacherExams.AsNoTracking().AnyAsync(e => e.Id == examId && e.PublishResults, cancellationToken))
            throw new ForbiddenException("Bài đã nộp. Giáo viên chưa công bố kết quả.");

        return new PracticeResultDto
        {
            ResultId = attempt.Id,
            SessionId = attempt.Id,
            SubjectId = attempt.SubjectId,
            ChapterId = chapterId,
            LessonId = lessonId,
            Mode = suspendNode["mode"]?.GetValue<string>() ?? "practice",
            TotalQuestions = totalQ,
            CorrectCount = correctCount,
            IncorrectCount = incorrectCount,
            UnansweredCount = unansweredCount,
            ScoreRaw = scoreRaw,
            ScoreScaled = scoreScaled,
            ScoreMax = attempt.ScoreMax,
            Passed = passed,
            TimeSpentSeconds = (int)(attempt.SessionTimeMs / 1000),
            StartedAt = attempt.StartedAt,
            CompletedAt = now,
            Questions = questionResults
        };
    }

    public async Task<PracticeResultDto> GetSessionResultAsync(
        string userId,
        string userRole,
        string sessionId,
        CancellationToken cancellationToken = default)
    {
        return await GetResultByIdAsync(userId, userRole, sessionId, cancellationToken);
    }

    public async Task<PracticeResultDto> GetResultByIdAsync(
        string userId,
        string userRole,
        string resultId,
        CancellationToken cancellationToken = default)
    {
        var cleanId = resultId.StartsWith("res_", StringComparison.OrdinalIgnoreCase) ? resultId[4..] : resultId;
        var attempt = await _db.AssessmentAttempts.AsNoTracking()
            .Include(a => a.Responses)
            .FirstOrDefaultAsync(a => a.Id == resultId || a.Id == cleanId, cancellationToken);

        if (attempt == null)
        {
            throw new NotFoundException($"Không tìm thấy kết quả làm bài '{resultId}'.");
        }

        if (!await CanAccessAttemptAsync(attempt, userId, userRole))
        {
            throw new ForbiddenException("Bạn không có quyền xem kết quả này.");
        }

        if (attempt.CompletionStatus != "completed")
        {
            throw new ValidationException("Bài thi chưa hoàn thành, không thể xem kết quả.");
        }

        var suspendNode = string.IsNullOrEmpty(attempt.SuspendDataJson)
            ? new JsonObject()
            : JsonNode.Parse(attempt.SuspendDataJson)?.AsObject() ?? new JsonObject();

        var teacherExamId = suspendNode["teacherExamId"]?.GetValue<string>();
        if (teacherExamId != null && !IsTeacherRole(userRole))
        {
            var released = await _db.TeacherExams.AsNoTracking()
                .AnyAsync(e => e.Id == teacherExamId && e.PublishResults, cancellationToken);
            if (!released) throw new ForbiddenException("Giáo viên chưa công bố kết quả.");
        }

        List<QuestionResultItemDto> questionResults = new();
        if (suspendNode.TryGetPropertyValue("resultBreakdown", out var bdNode) && bdNode != null)
        {
            try
            {
                questionResults = JsonSerializer.Deserialize<List<QuestionResultItemDto>>(bdNode.ToJsonString()) ?? new();
            }
            catch { }
        }
        if (questionResults.Count > 0 && attempt.Responses != null && attempt.Responses.Count > 0)
        {
            var respByQ = attempt.Responses.ToDictionary(r => r.QuestionId, StringComparer.Ordinal);
            foreach (var qr in questionResults)
            {
                if (respByQ.TryGetValue(qr.QuestionId, out var r))
                {
                    if (r.PointsEarned.HasValue) qr.PointsEarned = r.PointsEarned.Value;
                    if (r.IsCorrect.HasValue) qr.IsCorrect = r.IsCorrect.Value;
                }
            }
        }

        if (questionResults.Count == 0)
        {
            var questionIds = suspendNode["questionIds"]?.AsArray()
                .Select(x => x?.GetValue<string>())
                .Where(x => !string.IsNullOrEmpty(x))
                .ToList()!;

            var questions = await _db.ContentQuestions.AsNoTracking()
                .Where(q => questionIds.Contains(q.Id))
                .ToListAsync(cancellationToken);

            foreach (var q in questions)
            {
                var resp = attempt.Responses?.FirstOrDefault(r => r.QuestionId == q.Id);
                string ans = string.Empty;
                if (!string.IsNullOrEmpty(resp?.SelectedOptionIdsJson))
                {
                    ans = SafeDeserializeStringList(resp.SelectedOptionIdsJson).FirstOrDefault() ?? string.Empty;
                }

                ExtractQuestionMetadata(q, out var sIds, out var cogLevel);

                questionResults.Add(new QuestionResultItemDto
                {
                    QuestionId = q.Id,
                    Prompt = q.Prompt,
                    Options = SafeDeserializeStringList(q.OptionsJson),
                    StudentAnswer = ans,
                    CorrectAnswer = q.CorrectAnswer,
                    IsCorrect = resp?.IsCorrect ?? false,
                    Explanation = q.Explanation,
                    Difficulty = q.Difficulty,
                    Type = q.Type,
                    QuestionType = q.Type,
                    SkillIds = sIds,
                    CognitiveLevel = cogLevel
                });
            }
        }

        var isAttemptOwner = string.Equals(attempt.UserId, userId, StringComparison.Ordinal);
        if (!isAttemptOwner)
        {
            foreach (var questionResult in questionResults)
                questionResult.TimeSpentMs = 0;
        }

        ExtractAttemptContext(attempt, out var chapterId, out var lessonId);

        int totalQ = questionResults.Count;
        int correctCount = questionResults.Count(q => q.IsCorrect);
        int incorrectCount = questionResults.Count(q => !q.IsCorrect && !string.IsNullOrWhiteSpace(q.StudentAnswer));
        int unansweredCount = totalQ - correctCount - incorrectCount;

        return new PracticeResultDto
        {
            ResultId = attempt.Id,
            SessionId = attempt.Id,
            SubjectId = attempt.SubjectId,
            ChapterId = chapterId,
            LessonId = lessonId,
            Mode = suspendNode["mode"]?.GetValue<string>() ?? "practice",
            TotalQuestions = totalQ,
            CorrectCount = correctCount,
            IncorrectCount = incorrectCount,
            UnansweredCount = unansweredCount,
            ScoreRaw = attempt.ScoreRaw ?? correctCount,
            ScoreScaled = attempt.ScoreScaled ?? (totalQ > 0 ? Math.Round((double)correctCount / totalQ * 10.0, 1) : 0.0),
            ScoreMax = attempt.ScoreMax > 0 ? attempt.ScoreMax : totalQ,
            Passed = (attempt.ScoreScaled ?? 0.0) >= 5.0,
            TimeSpentSeconds = isAttemptOwner ? (int)(attempt.SessionTimeMs / 1000) : 0,
            StartedAt = attempt.StartedAt,
            CompletedAt = attempt.CompletedAt ?? attempt.LastActivityAt,
            Questions = questionResults
        };
    }

    public async Task<List<MistakeItemDto>> GetMistakesAsync(
        string userId,
        string? subjectId,
        CancellationToken cancellationToken = default)
    {
        var attemptsQuery = _db.AssessmentAttempts.AsNoTracking()
            .Where(a => a.UserId == userId && a.CompletionStatus == "completed");

        if (!string.IsNullOrEmpty(subjectId))
        {
            attemptsQuery = attemptsQuery.Where(a => a.SubjectId == subjectId);
        }

        var attemptIds = await attemptsQuery.Select(a => a.Id).ToListAsync(cancellationToken);

        var wrongResponses = await _db.AssessmentResponses.AsNoTracking()
            .Where(r => attemptIds.Contains(r.AttemptId) && r.IsCorrect == false)
            .OrderByDescending(r => r.LastAnsweredAt)
            .ToListAsync(cancellationToken);

        var questionIds = wrongResponses.Select(r => r.QuestionId).Distinct().ToList();

        var questions = await _db.ContentQuestions.AsNoTracking()
            .Where(q => questionIds.Contains(q.Id) && !q.IsDeleted && q.Status == "published")
            .ToListAsync(cancellationToken);

        var resultList = new List<MistakeItemDto>();
        var now = _clock.UtcNow;

        foreach (var q in questions)
        {
            var qResponses = wrongResponses.Where(r => r.QuestionId == q.Id).ToList();
            var lastAttempt = qResponses.Max(r => r.LastAnsweredAt) ?? now;
            int mistakeCount = qResponses.Count;

            int reviewBox = Math.Clamp(1 + (mistakeCount > 3 ? 0 : (3 - mistakeCount)), 1, 5);
            var nextReviewDate = lastAttempt.AddDays(Math.Pow(2, reviewBox - 1));
            var status = nextReviewDate <= now ? "due" : "upcoming";

            resultList.Add(new MistakeItemDto
            {
                QuestionId = q.Id,
                SubjectId = q.SubjectId ?? string.Empty,
                Prompt = q.Prompt ?? string.Empty,
                Options = SafeDeserializeStringList(q.OptionsJson),
                Difficulty = q.Difficulty ?? string.Empty,
                ImageUrl = q.ImageUrl,
                LastAttemptAt = lastAttempt,
                MistakeCount = mistakeCount,
                ReviewBox = reviewBox,
                NextReviewDate = nextReviewDate.ToString("yyyy-MM-dd"),
                Status = status
            });
        }

        return resultList;
    }

    public async Task<ReviewMistakeResponse> ReviewMistakeAsync(
        string userId,
        string questionId,
        ReviewMistakeRequest request,
        CancellationToken cancellationToken = default)
    {
        var question = await _db.ContentQuestions.AsNoTracking()
            .FirstOrDefaultAsync(q => q.Id == questionId && !q.IsDeleted && q.Status == "published", cancellationToken);

        if (question == null)
        {
            throw new NotFoundException($"Không tìm thấy câu hỏi published '{questionId}'.");
        }

        var now = _clock.UtcNow;
        var activeExamAttempts = await _db.AssessmentAttempts.AsNoTracking()
            .Where(a => a.UserId == userId &&
                        a.CompletionStatus == "in_progress" &&
                        (a.AssessmentId == "asmt_exam" || a.AssessmentId == "exam"))
            .ToListAsync(cancellationToken);

        foreach (var exam in activeExamAttempts)
        {
            if (!string.IsNullOrEmpty(exam.SuspendDataJson))
            {
                try
                {
                    using var doc = JsonDocument.Parse(exam.SuspendDataJson);
                    if (doc.RootElement.TryGetProperty("questionIds", out var qIdsElem) &&
                        qIdsElem.EnumerateArray().Any(id => id.GetString() == questionId))
                    {
                        throw new ForbiddenException("Không thể xem đáp án câu hỏi đang nằm trong bài thi thử chưa nộp.");
                    }
                }
                catch (ForbiddenException) { throw; }
                catch { }
            }
        }

        var hasMistake = await _db.AssessmentResponses.AsNoTracking()
            .AnyAsync(r => r.QuestionId == questionId &&
                           r.IsCorrect == false &&
                           _db.AssessmentAttempts.Any(a => a.Id == r.AttemptId && a.UserId == userId), cancellationToken);

        if (!hasMistake)
        {
            throw new ValidationException("Học sinh chưa từng trả lời sai câu hỏi này.");
        }

        bool isCorrect = EvaluateAnswer(question, request.Answer);
        int oldBox = 1;
        int newBox = isCorrect ? 2 : 1;
        var nextDate = now.AddDays(Math.Pow(2, newBox - 1)).ToString("yyyy-MM-dd");

        return new ReviewMistakeResponse
        {
            QuestionId = question.Id,
            IsCorrect = isCorrect,
            CorrectAnswer = question.CorrectAnswer,
            Explanation = question.Explanation,
            OldBox = oldBox,
            NewBox = newBox,
            NextReviewDate = nextDate,
            Mastered = newBox >= 5
        };
    }

    public async Task<LearnerDashboardStatsDto> GetDashboardStatsAsync(
        string userId,
        CancellationToken cancellationToken = default)
    {
        // 1. Completed Lessons
        var completedLessons = await _db.LessonProgresses.AsNoTracking()
            .CountAsync(p => p.UserId == userId && (p.OverallProgress >= 100 || p.ContentProgress >= 100), cancellationToken);

        // 2. Questions Practiced & Correct Answers
        var responses = await _db.AssessmentResponses.AsNoTracking()
            .Include(r => r.Attempt)
            .Where(r => r.Attempt != null && r.Attempt.UserId == userId)
            .ToListAsync(cancellationToken);

        int totalPracticed = responses.Count;
        int totalCorrect = responses.Count(r => r.IsCorrect == true);
        double accuracyRate = totalPracticed > 0 ? Math.Round((double)totalCorrect / totalPracticed * 100.0, 1) : 0.0;

        // 3. Mistakes & Due Reviews
        var incorrectResponses = responses.Where(r => r.IsCorrect == false).ToList();
        var mistakeQuestionIds = incorrectResponses.Select(r => r.QuestionId).Distinct().ToList();
        int totalMistakes = mistakeQuestionIds.Count;

        // Count due reviews today
        var today = _clock.UtcNow.Date;
        int dueCount = 0;
        foreach (var qId in mistakeQuestionIds)
        {
            var latestWrong = incorrectResponses
                .Where(r => r.QuestionId == qId)
                .OrderByDescending(r => r.LastAnsweredAt ?? r.FirstAnsweredAt)
                .First();
            var date = (latestWrong.LastAnsweredAt ?? latestWrong.FirstAnsweredAt ?? _clock.UtcNow).Date;
            if (date.AddDays(1) <= today)
            {
                dueCount++;
            }
        }

        // 4. Streak Days
        var activityDates = await _db.AssessmentAttempts.AsNoTracking()
            .Where(a => a.UserId == userId)
            .Select(a => a.StartedAt.Date)
            .Distinct()
            .OrderByDescending(d => d)
            .ToListAsync(cancellationToken);

        int streak = 0;
        var checkDate = today;
        if (!activityDates.Contains(checkDate))
        {
            checkDate = today.AddDays(-1);
        }

        while (activityDates.Contains(checkDate))
        {
            streak++;
            checkDate = checkDate.AddDays(-1);
        }

        // 5. Subject Progress
        var subjects = await _db.ContentSubjects.AsNoTracking()
            .Where(s => s.IsActive)
            .OrderBy(s => s.OrderIndex)
            .ToListAsync(cancellationToken);

        var subjectProgressList = new List<SubjectDashboardProgressDto>();
        foreach (var subj in subjects)
        {
            var subjCompletedLessons = await _db.LessonProgresses.AsNoTracking()
                .CountAsync(p => p.UserId == userId && p.SubjectId == subj.Id && (p.OverallProgress >= 100 || p.ContentProgress >= 100), cancellationToken);

            var subjTotalLessons = await _db.ContentLessons.AsNoTracking()
                .CountAsync(l => l.Chapter != null && l.Chapter.SubjectId == subj.Id && l.Status == "published", cancellationToken);

            var subjResponses = responses.Where(r => r.Attempt != null && r.Attempt.SubjectId == subj.Id).ToList();
            int subjPracticed = subjResponses.Count;
            int subjCorrect = subjResponses.Count(r => r.IsCorrect == true);
            double subjAccuracy = subjPracticed > 0 ? Math.Round((double)subjCorrect / subjPracticed * 100.0, 1) : 0.0;
            double progressPercent = subjTotalLessons > 0 ? Math.Round((double)subjCompletedLessons / subjTotalLessons * 100.0, 1) : 0.0;

            subjectProgressList.Add(new SubjectDashboardProgressDto
            {
                SubjectId = subj.Id,
                SubjectName = subj.Name,
                CompletedLessons = subjCompletedLessons,
                TotalLessons = subjTotalLessons,
                QuestionsPracticed = subjPracticed,
                AccuracyRate = subjAccuracy,
                ProgressPercent = progressPercent
            });
        }

        // 6. Recent Attempts
        var recentAttempts = await _db.AssessmentAttempts.AsNoTracking()
            .Where(a => a.UserId == userId && a.CompletionStatus == "completed")
            .OrderByDescending(a => a.CompletedAt ?? a.StartedAt)
            .Take(5)
            .ToListAsync(cancellationToken);

        var recentAttemptDtos = recentAttempts.Select(a => new RecentPracticeAttemptDto
        {
            AttemptId = a.Id,
            SubjectId = a.SubjectId,
            Mode = a.AssessmentId == "asmt_exam" ? "Thi thử" : "Luyện tập",
            ScoreScaled = a.ScoreScaled ?? 0.0,
            TotalQuestions = (int)(a.ScoreMax > 0 ? a.ScoreMax : 10),
            CorrectCount = (int)(a.ScoreRaw ?? 0),
            CompletedAt = a.CompletedAt ?? a.StartedAt
        }).ToList();

        long totalSessionTimeMs = await _db.AssessmentAttempts.AsNoTracking()
            .Where(a => a.UserId == userId)
            .SumAsync(a => (long)a.SessionTimeMs, cancellationToken);
        int totalStudyMinutes = (int)(totalSessionTimeMs / 60000);

        return new LearnerDashboardStatsDto
        {
            CompletedLessons = completedLessons,
            TotalQuestionsPracticed = totalPracticed,
            TotalCorrectAnswers = totalCorrect,
            AccuracyRate = accuracyRate,
            StreakDays = streak,
            TotalMistakes = totalMistakes,
            DueReviewsCount = dueCount,
            TotalStudyMinutes = totalStudyMinutes,
            SubjectProgress = subjectProgressList,
            RecentAttempts = recentAttemptDtos
        };
    }

    public async Task<List<LeaderboardItemDto>> GetLeaderboardAsync(
        string userId,
        int limit = 10,
        CancellationToken cancellationToken = default)
    {
        var users = await _db.Users.AsNoTracking()
            .Where(u => !u.IsDeleted && (u.Role == "learner" || u.Role == "student"))
            .ToListAsync(cancellationToken);

        var activeUserIds = users.Select(u => u.Id).ToList();

        var correctCounts = await _db.AssessmentResponses.AsNoTracking()
            .Where(r => r.Attempt != null && activeUserIds.Contains(r.Attempt.UserId) && r.IsCorrect == true)
            .GroupBy(r => r.Attempt!.UserId)
            .Select(g => new { UserId = g.Key, CorrectCount = g.Count() })
            .ToDictionaryAsync(g => g.UserId, g => g.CorrectCount, cancellationToken);

        var rankedList = users
            .Select(u =>
            {
                int correct = correctCounts.TryGetValue(u.Id, out var c) ? c : 0;
                int xp = correct * 10;
                return new
                {
                    User = u,
                    Xp = xp
                };
            })
            .OrderByDescending(x => x.Xp)
            .ThenBy(x => x.User.DisplayName)
            .Take(Math.Clamp(limit, 1, 50))
            .ToList();

        var result = new List<LeaderboardItemDto>();
        int rank = 1;
        foreach (var item in rankedList)
        {
            result.Add(new LeaderboardItemDto
            {
                Rank = rank++,
                Id = item.User.Id,
                Name = item.User.DisplayName ?? "Học sinh",
                Grade = item.User.Grade ?? "12",
                Xp = item.Xp,
                Streak = Math.Min(item.Xp / 50, 30),
                IsCurrentUser = item.User.Id == userId
            });
        }

        return result;
    }

    private static bool EvaluateAnswer(ContentQuestion question, string studentAnswer)
    {
        if (string.IsNullOrWhiteSpace(studentAnswer) || string.IsNullOrWhiteSpace(question.CorrectAnswer))
            return false;

        var cleanStudent = studentAnswer.Trim().ToLowerInvariant();
        var cleanCorrect = question.CorrectAnswer.Trim().ToLowerInvariant();

        if (NormalizeQuestionType(question.Type) is "multiple-choice" or "single-choice" or "mcq")
        {
            var options = SafeDeserializeStringList(question.OptionsJson);
            var answerIndex = ParseOptionIndex(cleanCorrect, options.Count);
            if (answerIndex >= 0) return string.Equals(studentAnswer.Trim(), options[answerIndex].Trim(), StringComparison.OrdinalIgnoreCase);
        }

        if (cleanStudent == cleanCorrect) return true;

        if (NormalizeQuestionType(question.Type) == "true-false")
            return NormalizeBoolean(cleanStudent) is { } studentBool && NormalizeBoolean(cleanCorrect) is { } correctBool && studentBool == correctBool;

        if (question.Type == "true-false-group" || question.Type == "true_false_group")
        {
            var partsS = cleanStudent.Split(new[] { ',', ';', '|' }, StringSplitOptions.RemoveEmptyEntries).Select(p => p.Trim()).ToList();
            var partsC = cleanCorrect.Split(new[] { ',', ';', '|' }, StringSplitOptions.RemoveEmptyEntries).Select(p => p.Trim()).ToList();
            if (partsS.Count == partsC.Count && partsS.Count > 0)
            {
                return partsS.SequenceEqual(partsC);
            }
        }

        if (question.Type == "short-answer" || question.Type == "short_answer")
        {
            var acceptedAnswers = new List<string> { cleanCorrect };
            if (!string.IsNullOrEmpty(question.MetadataJson))
            {
                try
                {
                    using var doc = JsonDocument.Parse(question.MetadataJson);
                    if (doc.RootElement.TryGetProperty("acceptedAnswers", out var accElem) && accElem.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var a in accElem.EnumerateArray())
                        {
                            var s = a.GetString();
                            if (!string.IsNullOrEmpty(s)) acceptedAnswers.Add(s.Trim().ToLowerInvariant());
                        }
                    }
                }
                catch { }
            }

            return acceptedAnswers.Contains(cleanStudent);
        }

        return false;
    }

    private static string ResolveCorrectAnswer(ContentQuestion question)
    {
        if (NormalizeQuestionType(question.Type) is not ("multiple-choice" or "single-choice" or "mcq"))
            return question.CorrectAnswer ?? string.Empty;

        var options = SafeDeserializeStringList(question.OptionsJson);
        var index = ParseOptionIndex(question.CorrectAnswer?.Trim() ?? string.Empty, options.Count);
        return index >= 0 ? options[index] : question.CorrectAnswer ?? string.Empty;
    }

    private static int ParseOptionIndex(string answer, int optionCount)
    {
        if (answer.Length == 1 && char.ToUpperInvariant(answer[0]) is >= 'A' and <= 'Z')
        {
            var index = char.ToUpperInvariant(answer[0]) - 'A';
            return index < optionCount ? index : -1;
        }
        return -1;
    }

    private static void ShuffleOptions(List<string> options)
    {
        for (var i = options.Count - 1; i > 0; i--)
        {
            var j = Random.Shared.Next(i + 1);
            (options[i], options[j]) = (options[j], options[i]);
        }
    }

    private static bool? NormalizeBoolean(string value) => value.Trim().ToLowerInvariant() switch
    {
        "true" or "đúng" or "dung" or "1" => true,
        "false" or "sai" or "0" => false,
        _ => null
    };

    private static List<string> SplitAnswer(string? answer) => (answer ?? string.Empty)
        .Split(new[] { ',', ';', '|' }, StringSplitOptions.TrimEntries)
        .Select(part => part.Trim().ToLowerInvariant()).ToList();

    private async Task<List<ContentQuestion>> SelectAdaptiveQuestionsAsync(
        IQueryable<ContentQuestion> eligibleQuery,
        CreatePracticeSessionRequest request,
        int limit,
        string currentUserId,
        CancellationToken cancellationToken)
    {
        StudentKnowledgeProfileDto? profile = null;
        if (_masteryService != null)
        {
            try
            {
                profile = await _masteryService.GetStudentKnowledgeProfileAsync(currentUserId, request.SubjectId, cancellationToken);
            }
            catch { }
        }

        var recentCutoff = _clock.UtcNow.AddDays(-3);
        var recentAnsweredIds = await _db.AssessmentResponses.AsNoTracking()
            .Where(r => r.Attempt != null && r.Attempt.UserId == currentUserId && r.Attempt.LastActivityAt >= recentCutoff)
            .Select(r => r.QuestionId)
            .Distinct()
            .ToListAsync(cancellationToken);

        var allAvailable = await eligibleQuery.ToListAsync(cancellationToken);
        if (allAvailable.Count == 0) return new List<ContentQuestion>();

        var status = profile?.OverallStatus ?? "insufficient_data";
        var weakTopicNames = profile?.WeakTopics.Select(w => w.TopicName.ToLowerInvariant()).ToList() ?? new List<string>();

        var rng = new Random();
        var scoredList = allAvailable.Select(q =>
        {
            double score = rng.NextDouble() * 5.0;
            var qDiff = q.Difficulty?.ToLowerInvariant() ?? "thong_hieu";

            if (status == "needs_reinforcement" || (status == "progressing" && (profile?.OverallMasteryScore ?? 0) < 60))
            {
                if (qDiff == "nhan_biet" || qDiff == "easy") score += 35;
                else if (qDiff == "thong_hieu" || qDiff == "medium") score += 20;
                else score -= 20;
            }
            else if (status == "mastered" || (status == "proficient" && (profile?.OverallMasteryScore ?? 0) >= 80))
            {
                if (qDiff == "van_dung" || qDiff == "hard") score += 35;
                else if (qDiff == "van_dung_cao" || qDiff == "very-hard" || qDiff == "very_hard") score += 25;
                else if (qDiff == "thong_hieu" || qDiff == "medium") score += 15;
                else score += 5;
            }
            else
            {
                if (qDiff == "thong_hieu" || qDiff == "medium") score += 35;
                else if (qDiff == "van_dung" || qDiff == "hard") score += 20;
                else if (qDiff == "nhan_biet" || qDiff == "easy") score += 15;
            }

            if (!string.IsNullOrWhiteSpace(q.Topic) && weakTopicNames.Any(w => q.Topic.ToLowerInvariant().Contains(w)))
            {
                score += 25;
            }

            if (recentAnsweredIds.Contains(q.Id))
            {
                score -= 40;
            }

            return new { Question = q, Score = score };
        })
        .OrderByDescending(x => x.Score)
        .Take(limit)
        .Select(x => x.Question)
        .ToList();

        return scoredList;
    }
}
