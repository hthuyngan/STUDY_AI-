using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;

namespace StudyAI.Features.Content;

public class ContentAssessmentsService : IContentAssessmentsService
{
    private readonly IApplicationDbContext _db;
    private readonly IAuditWriter _auditWriter;
    private readonly IClock _clock;
    private readonly IIdGenerator _idGenerator;

    public ContentAssessmentsService(
        IApplicationDbContext db,
        IAuditWriter auditWriter,
        IClock clock,
        IIdGenerator idGenerator)
    {
        _db = db;
        _auditWriter = auditWriter;
        _clock = clock;
        _idGenerator = idGenerator;
    }

    private static bool IsValidAssessmentStatus(string? status)
    {
        return status is "draft" or "in-review" or "approved" or "published" or "archived";
    }

    private static List<AssessmentOptionDto> ParseAssessmentOptions(string optionsJson)
    {
        var result = new List<AssessmentOptionDto>();
        if (string.IsNullOrWhiteSpace(optionsJson)) return result;

        try
        {
            using var doc = JsonDocument.Parse(optionsJson);
            if (doc.RootElement.ValueKind == JsonValueKind.Array)
            {
                int idx = 0;
                var letters = new[] { "A", "B", "C", "D" };
                foreach (var el in doc.RootElement.EnumerateArray())
                {
                    if (el.ValueKind == JsonValueKind.Object)
                    {
                        var id = el.TryGetProperty("id", out var idProp) ? idProp.GetString() ?? $"opt-{idx}" : $"opt-{idx}";
                        var label = el.TryGetProperty("label", out var lProp) ? lProp.GetString() ?? (idx < letters.Length ? letters[idx] : $"O{idx + 1}") : (idx < letters.Length ? letters[idx] : $"O{idx + 1}");
                        var text = el.TryGetProperty("text", out var tProp) ? tProp.GetString() ?? "" : "";
                        result.Add(new AssessmentOptionDto { Id = id, Label = label, Text = text });
                    }
                    else if (el.ValueKind == JsonValueKind.String)
                    {
                        var text = el.GetString() ?? "";
                        var label = idx < letters.Length ? letters[idx] : $"O{idx + 1}";
                        result.Add(new AssessmentOptionDto { Id = $"opt-{idx}", Label = label, Text = text });
                    }
                    idx++;
                }
            }
        }
        catch
        {
        }
        return result;
    }

    private static string NormalizePurpose(string? purpose) =>
        string.Equals(purpose?.Trim(), AssessmentPurposes.ExamTemplate, StringComparison.OrdinalIgnoreCase)
            ? AssessmentPurposes.ExamTemplate
            : AssessmentPurposes.LessonAssessment;

    private async Task<bool> IsAssessmentUsedAsync(string assessmentId, CancellationToken ct)
    {
        return await _db.TeacherExams.AsNoTracking().AnyAsync(e => e.SourceAssessmentId == assessmentId, ct) ||
               await _db.AssessmentAttempts.AsNoTracking().AnyAsync(a => a.AssessmentId == assessmentId, ct);
    }

    private static ContentAssessmentItemDto FormatAssessmentSummary(ContentAssessment a, bool isUsed = false)
    {
        var count = a.AssessmentQuestions.Count > 0
            ? a.AssessmentQuestions.Count
            : a.Questions.Count(q => !q.IsDeleted);
        var chapter = a.Chapter ?? a.Lesson?.Chapter;
        var subjectId = chapter?.SubjectId
            ?? (a.TemplateScope == TemplateScopes.Curriculum ? StudyAI.Common.Utilities.ProductScope.SubjectId : "");
        var subjectName = chapter?.Subject?.Name
            ?? (a.TemplateScope == TemplateScopes.Curriculum ? "Toán 12" : "");
        return new ContentAssessmentItemDto
        {
            Id = a.Id,
            Title = a.Title,
            AssessmentPurpose = a.AssessmentPurpose,
            TemplateScope = a.TemplateScope,
            LessonId = a.LessonId,
            LessonTitle = a.Lesson?.Title ?? (a.TemplateScope == TemplateScopes.Curriculum ? "Tổng hợp Toán 12" : a.Chapter?.Title ?? a.Title),
            SubjectId = subjectId,
            SubjectName = subjectName,
            ChapterId = a.ChapterId ?? a.Lesson?.ChapterId,
            ChapterName = chapter?.Title,
            QuestionCount = count,
            PassingScore = a.PassScore,
            DurationMinutes = a.DurationMinutes,
            Status = a.Status,
            IsUsed = isUsed,
            RowVersion = a.RowVersion is { Length: > 0 } ? Convert.ToBase64String(a.RowVersion) : string.Empty,
            CreatedAt = a.CreatedAt.ToString("o"),
            UpdatedAt = a.UpdatedAt.ToString("o"),
            Questions = new List<AssessmentQuestionDto>()
        };
    }

    private static ContentAssessmentItemDto FormatAssessmentDetail(ContentAssessment a, bool isUsed = false)
    {
        var composed = a.AssessmentQuestions
            .OrderBy(aq => aq.OrderIndex)
            .Select(aq => new AssessmentComposedQuestionDto
            {
                QuestionId = aq.QuestionId,
                Prompt = aq.Question?.Prompt ?? string.Empty,
                OrderIndex = aq.OrderIndex,
                Points = aq.Points,
                PinnedVersion = aq.PinnedVersion,
                PinnedFingerprint = aq.PinnedFingerprint,
                QuestionStatus = aq.Question?.Status ?? string.Empty
            })
            .ToList();

        var questions = a.AssessmentQuestions.Count > 0
            ? a.AssessmentQuestions
                .OrderBy(aq => aq.OrderIndex)
                .Where(aq => aq.Question != null && !aq.Question.IsDeleted)
                .Select(aq =>
                {
                    var q = aq.Question!;
                    var options = ParseAssessmentOptions(q.OptionsJson);
                    return new AssessmentQuestionDto
                    {
                        Id = q.Id,
                        Prompt = q.Prompt,
                        Topic = q.Topic,
                        Options = options,
                        CorrectOptionId = q.CorrectAnswer,
                        Explanation = q.Explanation ?? ""
                    };
                }).ToList()
            : a.Questions
                .Where(q => !q.IsDeleted)
                .OrderBy(q => q.OrderIndex)
                .ThenBy(q => q.CreatedAt)
                .Select(q =>
                {
                    var options = ParseAssessmentOptions(q.OptionsJson);
                    return new AssessmentQuestionDto
                    {
                        Id = q.Id,
                        Prompt = q.Prompt,
                        Topic = q.Topic,
                        Options = options,
                        CorrectOptionId = q.CorrectAnswer,
                        Explanation = q.Explanation ?? ""
                    };
                }).ToList();

        var chapter = a.Chapter ?? a.Lesson?.Chapter;
        var subjectId = chapter?.SubjectId
            ?? (a.TemplateScope == TemplateScopes.Curriculum ? StudyAI.Common.Utilities.ProductScope.SubjectId : "");
        var subjectName = chapter?.Subject?.Name
            ?? (a.TemplateScope == TemplateScopes.Curriculum ? "Toán 12" : "");

        return new ContentAssessmentItemDto
        {
            Id = a.Id,
            Title = a.Title,
            AssessmentPurpose = a.AssessmentPurpose,
            TemplateScope = a.TemplateScope,
            LessonId = a.LessonId,
            LessonTitle = a.Lesson?.Title ?? (a.TemplateScope == TemplateScopes.Curriculum ? "Tổng hợp Toán 12" : a.Chapter?.Title ?? a.Title),
            SubjectId = subjectId,
            SubjectName = subjectName,
            ChapterId = a.ChapterId ?? a.Lesson?.ChapterId,
            ChapterName = chapter?.Title,
            QuestionCount = composed.Count > 0 ? composed.Count : questions.Count,
            PassingScore = a.PassScore,
            DurationMinutes = a.DurationMinutes,
            Status = a.Status,
            IsUsed = isUsed,
            RowVersion = a.RowVersion is { Length: > 0 } ? Convert.ToBase64String(a.RowVersion) : string.Empty,
            CreatedAt = a.CreatedAt.ToString("o"),
            UpdatedAt = a.UpdatedAt.ToString("o"),
            Questions = questions,
            ComposedQuestions = composed
        };
    }

    public async Task<StudyAI.Common.Utilities.PagedResult<ContentAssessmentItemDto>> ListAssessmentsAsync(
        string? lessonId = null,
        string? status = null,
        string? search = null,
        string? assessmentPurpose = null,
        string? templateScope = null,
        string? chapterId = null,
        int page = 1,
        int pageSize = 20,
        CancellationToken ct = default)
    {
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 1, 100);

        var query = _db.ContentAssessments
            .AsNoTracking()
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(assessmentPurpose) && assessmentPurpose != "all")
        {
            var normalizedPurpose = NormalizePurpose(assessmentPurpose);
            query = query.Where(a => a.AssessmentPurpose == normalizedPurpose);
        }

        if (!string.IsNullOrWhiteSpace(templateScope) && templateScope != "all")
        {
            var normalizedScope = templateScope.Trim().ToLowerInvariant();
            query = query.Where(a => a.TemplateScope == normalizedScope);
        }

        if (!string.IsNullOrWhiteSpace(chapterId) && chapterId != "all")
        {
            var cid = chapterId.Trim();
            query = query.Where(a => a.ChapterId == cid || (a.Lesson != null && a.Lesson.ChapterId == cid));
        }

        if (!string.IsNullOrWhiteSpace(lessonId) && lessonId != "all")
            query = query.Where(a => a.LessonId == lessonId);

        if (!string.IsNullOrWhiteSpace(status) && status != "all")
            query = query.Where(a => a.Status == status);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var q = search.Trim().ToLower();
            query = query.Where(a =>
                a.Title.ToLower().Contains(q) ||
                (a.Lesson != null && a.Lesson.Title.ToLower().Contains(q)) ||
                (a.Chapter != null && a.Chapter.Title.ToLower().Contains(q)));
        }

        var total = await query.CountAsync(ct);

        var rows = await query
            .OrderByDescending(a => a.UpdatedAt)
            .ThenBy(a => a.Id)
            .Skip((safePage - 1) * safePageSize)
            .Take(safePageSize)
            .Select(a => new
            {
                a.Id,
                a.Title,
                a.AssessmentPurpose,
                a.TemplateScope,
                a.LessonId,
                LessonTitle = a.Lesson != null
                    ? a.Lesson.Title
                    : (a.TemplateScope == TemplateScopes.Curriculum ? "Tổng hợp Toán 12" : (a.Chapter != null ? a.Chapter.Title : a.Title)),
                ChapterId = a.ChapterId ?? (a.Lesson != null ? a.Lesson.ChapterId : null),
                ChapterName = a.Chapter != null
                    ? a.Chapter.Title
                    : (a.Lesson != null && a.Lesson.Chapter != null ? a.Lesson.Chapter.Title : null),
                SubjectId = (a.Chapter != null ? a.Chapter.SubjectId : (a.Lesson != null && a.Lesson.Chapter != null ? a.Lesson.Chapter.SubjectId : null))
                    ?? (a.TemplateScope == TemplateScopes.Curriculum ? StudyAI.Common.Utilities.ProductScope.SubjectId : ""),
                SubjectName = (a.Chapter != null && a.Chapter.Subject != null
                        ? a.Chapter.Subject.Name
                        : (a.Lesson != null && a.Lesson.Chapter != null && a.Lesson.Chapter.Subject != null ? a.Lesson.Chapter.Subject.Name : null))
                    ?? (a.TemplateScope == TemplateScopes.Curriculum ? "Toán 12" : ""),
                ComposedCount = a.AssessmentQuestions.Count(),
                LegacyCount = a.Questions.Count(q => !q.IsDeleted),
                a.PassScore,
                a.DurationMinutes,
                a.Status,
                IsUsed = _db.TeacherExams.Any(e => e.SourceAssessmentId == a.Id) ||
                         _db.AssessmentAttempts.Any(at => at.AssessmentId == a.Id),
                a.RowVersion,
                a.CreatedAt,
                a.UpdatedAt
            })
            .ToListAsync(ct);

        var items = rows.Select(r => new ContentAssessmentItemDto
        {
            Id = r.Id,
            Title = r.Title,
            AssessmentPurpose = r.AssessmentPurpose,
            TemplateScope = r.TemplateScope,
            LessonId = r.LessonId,
            LessonTitle = r.LessonTitle,
            SubjectId = r.SubjectId,
            SubjectName = r.SubjectName,
            ChapterId = r.ChapterId,
            ChapterName = r.ChapterName,
            QuestionCount = r.ComposedCount > 0 ? r.ComposedCount : r.LegacyCount,
            PassingScore = r.PassScore,
            DurationMinutes = r.DurationMinutes,
            Status = r.Status,
            IsUsed = r.IsUsed,
            RowVersion = r.RowVersion is { Length: > 0 } ? Convert.ToBase64String(r.RowVersion) : string.Empty,
            CreatedAt = r.CreatedAt.ToString("o"),
            UpdatedAt = r.UpdatedAt.ToString("o"),
            Questions = new List<AssessmentQuestionDto>()
        }).ToList();

        return new StudyAI.Common.Utilities.PagedResult<ContentAssessmentItemDto>(items, total, safePage, safePageSize);
    }

    public async Task<ContentAssessmentItemDto> GetAssessmentDetailAsync(string id, CancellationToken ct = default)
    {
        var a = await _db.ContentAssessments
            .AsNoTracking()
            .Include(x => x.Chapter)
                .ThenInclude(c => c!.Subject)
            .Include(x => x.Lesson)
                .ThenInclude(l => l!.Chapter)
                    .ThenInclude(c => c!.Subject)
            .Include(x => x.Questions.Where(q => !q.IsDeleted))
            .Include(x => x.AssessmentQuestions)
                .ThenInclude(aq => aq.Question)
            .FirstOrDefaultAsync(x => x.Id == id, ct);

        if (a == null)
            throw new NotFoundException("Bài kiểm tra / đánh giá không tồn tại.");

        return FormatAssessmentDetail(a, await IsAssessmentUsedAsync(id, ct));
    }

    public async Task<AssessmentReadinessDto> GetAssessmentReadinessAsync(string id, CancellationToken ct = default)
    {
        var assessment = await _db.ContentAssessments.AsNoTracking()
            .Include(a => a.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(a => a.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum)
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .Include(a => a.Questions)
            .Include(a => a.AssessmentQuestions).ThenInclude(link => link.Question)
            .FirstOrDefaultAsync(a => a.Id == id, ct)
            ?? throw new NotFoundException("Bài kiểm tra / đánh giá không tồn tại.");
        var issues = AssessmentPublicationReadiness.Evaluate(assessment);
        return new AssessmentReadinessDto { AssessmentId = assessment.Id, IsReady = issues.Count == 0, Issues = issues };
    }

    public async Task<ContentAssessmentItemDto> CreateAssessmentAsync(CreateAssessmentRequestDto req, string currentUserId, CancellationToken ct = default)
    {
        var purpose = NormalizePurpose(req.AssessmentPurpose);
        var scope = AssessmentPublicationReadiness.NormalizeScope(req.TemplateScope, purpose == AssessmentPurposes.ExamTemplate);

        if (req.PassingScore is < 0 or > 100)
            throw new ValidationException("PassingScore", "Điểm đạt phải nằm trong khoảng 0 đến 100.");
        if (req.DurationMinutes is <= 0 or > 480)
            throw new ValidationException("DurationMinutes", "Thời lượng phải nằm trong khoảng 1 đến 480 phút.");
        if (!string.IsNullOrWhiteSpace(req.Status) && !IsValidAssessmentStatus(req.Status))
            throw new ValidationException("Status", "Trạng thái bài đánh giá không hợp lệ.");
        if (string.Equals(req.Status?.Trim(), "published", StringComparison.OrdinalIgnoreCase))
            throw new ConflictException("Không thể tạo đề ở trạng thái đã xuất bản. Hãy tạo bản nháp, gắn câu hỏi và kiểm tra điều kiện trước khi xuất bản.");

        ContentLesson? lesson = null;
        ContentChapter? chapter = null;
        string? resolvedLessonId = string.IsNullOrWhiteSpace(req.LessonId) ? null : req.LessonId.Trim();
        string? resolvedChapterId = string.IsNullOrWhiteSpace(req.ChapterId) ? null : req.ChapterId.Trim();

        if (purpose == AssessmentPurposes.LessonAssessment || scope == TemplateScopes.Lesson)
        {
            if (string.IsNullOrWhiteSpace(resolvedLessonId))
                throw new ValidationException("LessonId", "Bài học (LessonId) không được để trống.");

            lesson = await _db.ContentLessons
                .Include(l => l.Chapter)
                    .ThenInclude(c => c!.Subject)
                .FirstOrDefaultAsync(l => l.Id == resolvedLessonId, ct);

            if (lesson == null)
                throw new NotFoundException("Bài học được liên kết không tồn tại.");

            resolvedChapterId ??= lesson.ChapterId;
            chapter = lesson.Chapter;

            if (purpose == AssessmentPurposes.LessonAssessment)
            {
                var existing = await _db.ContentAssessments
                    .FirstOrDefaultAsync(a => a.LessonId == resolvedLessonId && a.AssessmentPurpose == AssessmentPurposes.LessonAssessment, ct);
                if (existing != null)
                    throw new ConflictException("Bài học này đã có bài đánh giá chính. Vui lòng cập nhật bài đánh giá hiện có hoặc tạo Đề kiểm tra mẫu.");
            }
        }
        else if (scope == TemplateScopes.Chapter)
        {
            if (string.IsNullOrWhiteSpace(resolvedChapterId) && !string.IsNullOrWhiteSpace(resolvedLessonId))
            {
                lesson = await _db.ContentLessons.Include(l => l.Chapter).ThenInclude(c => c!.Subject)
                    .FirstOrDefaultAsync(l => l.Id == resolvedLessonId, ct);
                resolvedChapterId = lesson?.ChapterId;
            }

            if (string.IsNullOrWhiteSpace(resolvedChapterId))
                throw new ValidationException("ChapterId", "Đề mẫu theo chương bắt buộc chọn chương liên kết.");

            chapter = await _db.ContentChapters
                .Include(c => c.Subject)
                .FirstOrDefaultAsync(c => c.Id == resolvedChapterId, ct)
                ?? throw new NotFoundException("Chương được liên kết không tồn tại.");
            resolvedLessonId = null;
        }
        else
        {
            // TemplateScopes.Curriculum
            if (string.IsNullOrWhiteSpace(req.Title))
                throw new ValidationException("Title", "Tên đề mẫu tổng hợp không được để trống.");
            resolvedLessonId = null;
            resolvedChapterId = null;
        }

        var defaultTitle = lesson != null
            ? $"Bài kiểm tra: {lesson.Title}"
            : chapter != null
                ? $"Đề mẫu chương: {chapter.Title}"
                : "Đề kiểm tra tổng hợp Toán 12";
        var title = !string.IsNullOrWhiteSpace(req.Title) ? req.Title.Trim() : defaultTitle;
        var now = _clock.UtcNow;
        var assessment = new ContentAssessment
        {
            Id = _idGenerator.NewId("asm"),
            LessonId = resolvedLessonId,
            ChapterId = resolvedChapterId,
            AssessmentPurpose = purpose,
            TemplateScope = scope,
            Title = title,
            PassScore = req.PassingScore ?? 80,
            DurationMinutes = req.DurationMinutes ?? 15,
            Status = !string.IsNullOrWhiteSpace(req.Status) ? req.Status.Trim() : "draft",
            CreatedAt = now,
            UpdatedAt = now
        };

        _db.ContentAssessments.Add(assessment);

        await _auditWriter.WriteStaffAuditAsync(
            "assessment_created",
            "content_assessment",
            assessment.Id,
            null,
            JsonSerializer.Serialize(new { assessment.Id, assessment.AssessmentPurpose, assessment.TemplateScope, assessment.LessonId, assessment.ChapterId, assessment.Title }),
            ct);

        await _db.SaveChangesAsync(ct);
        assessment.Lesson = lesson;
        assessment.Chapter = chapter;
        return FormatAssessmentDetail(assessment);
    }

    public async Task<ContentAssessmentItemDto> UpdateAssessmentAsync(string id, UpdateAssessmentRequestDto req, string currentUserId, CancellationToken ct = default)
    {
        if (req.PassingScore is < 0 or > 100)
            throw new ValidationException("PassingScore", "Điểm đạt phải nằm trong khoảng 0 đến 100.");
        if (req.DurationMinutes is <= 0 or > 480)
            throw new ValidationException("DurationMinutes", "Thời lượng phải nằm trong khoảng 1 đến 480 phút.");
        if (!string.IsNullOrWhiteSpace(req.Status) && !IsValidAssessmentStatus(req.Status))
            throw new ValidationException("Status", "Trạng thái bài đánh giá không hợp lệ.");

        var assessment = await _db.ContentAssessments
            .Include(a => a.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(a => a.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .Include(a => a.Lesson)
                .ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum)
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .Include(a => a.Questions.Where(q => !q.IsDeleted))
            .Include(a => a.AssessmentQuestions).ThenInclude(link => link.Question)
            .FirstOrDefaultAsync(a => a.Id == id, ct);

        if (assessment == null)
            throw new NotFoundException("Bài kiểm tra / đánh giá không tồn tại.");

        var isUsed = await IsAssessmentUsedAsync(id, ct);
        if (assessment.Status == "published" && isUsed)
        {
            var isOnlyStatusArchive = !string.IsNullOrWhiteSpace(req.Status) &&
                string.IsNullOrWhiteSpace(req.Title) &&
                !req.PassingScore.HasValue &&
                !req.DurationMinutes.HasValue &&
                req.LessonId == null &&
                req.ChapterId == null &&
                req.TemplateScope == null;
            if (!isOnlyStatusArchive)
                throw new ConflictException("Đề đã xuất bản và có lịch sử sử dụng; không thể chỉnh sửa nội dung làm ảnh hưởng kết quả lịch sử.");
        }

        if (string.Equals(req.Status?.Trim(), "published", StringComparison.OrdinalIgnoreCase))
            EnsurePublicationReady(assessment);

        if (!string.IsNullOrWhiteSpace(req.Title))
            assessment.Title = req.Title.Trim();

        if (req.PassingScore.HasValue)
            assessment.PassScore = req.PassingScore.Value;

        if (req.DurationMinutes.HasValue)
            assessment.DurationMinutes = req.DurationMinutes.Value;

        if (!string.IsNullOrWhiteSpace(req.Status))
            assessment.Status = req.Status.Trim();

        assessment.UpdatedAt = _clock.UtcNow;

        await _auditWriter.WriteStaffAuditAsync(
            "assessment_updated",
            "content_assessment",
            assessment.Id,
            null,
            JsonSerializer.Serialize(new { assessment.Id, assessment.Title, assessment.Status }),
            ct);

        await _db.SaveChangesAsync(ct);
        return FormatAssessmentDetail(assessment, isUsed);
    }

    public async Task<DeleteAssessmentResultDto> DeleteAssessmentAsync(string id, string currentUserId, CancellationToken ct = default)
    {
        var assessment = await _db.ContentAssessments
            .Include(a => a.AssessmentQuestions)
            .FirstOrDefaultAsync(a => a.Id == id, ct);
        if (assessment == null)
            throw new NotFoundException("Bài kiểm tra / đánh giá không tồn tại.");

        var isUsed = await IsAssessmentUsedAsync(id, ct);
        if (isUsed)
        {
            assessment.Status = "archived";
            assessment.UpdatedAt = _clock.UtcNow;

            await _auditWriter.WriteStaffAuditAsync(
                "assessment_archived",
                "content_assessment",
                id,
                null,
                JsonSerializer.Serialize(new { assessment.Id, assessment.Title, reason = "referenced_by_exam_or_attempt" }),
                ct);

            await _db.SaveChangesAsync(ct);
            return new DeleteAssessmentResultDto(true, "Đề đã có lịch sử sử dụng nên được chuyển sang trạng thái lưu trữ.");
        }

        if (assessment.AssessmentQuestions.Count > 0)
            _db.AssessmentQuestions.RemoveRange(assessment.AssessmentQuestions);

        // Detach any legacy inline questions instead of deleting bank questions
        var legacyQuestions = await _db.ContentQuestions.Where(q => q.AssessmentId == id).ToListAsync(ct);
        foreach (var lq in legacyQuestions)
            lq.AssessmentId = null;

        _db.ContentAssessments.Remove(assessment);

        await _auditWriter.WriteStaffAuditAsync(
            "assessment_deleted",
            "content_assessment",
            id,
            null,
            JsonSerializer.Serialize(new { assessment.Id, assessment.Title }),
            ct);

        await _db.SaveChangesAsync(ct);
        return new DeleteAssessmentResultDto(false, "Đã xóa đề thành công.");
    }

    public async Task<ContentAssessmentItemDto> UpdateAssessmentStatusAsync(string id, JsonObject body, string currentUserId, CancellationToken ct = default)
    {
        var status = body?["status"]?.ToString();
        if (string.IsNullOrWhiteSpace(status))
            throw new ValidationException("status", "Trạng thái mới không được để trống.");
        if (!IsValidAssessmentStatus(status))
            throw new ValidationException("status", "Trạng thái bài đánh giá không hợp lệ.");

        var assessment = await _db.ContentAssessments
            .Include(a => a.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(a => a.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .Include(a => a.Lesson)
                .ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum)
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .Include(a => a.Questions.Where(q => !q.IsDeleted))
            .Include(a => a.AssessmentQuestions)
                .ThenInclude(aq => aq.Question)
            .FirstOrDefaultAsync(a => a.Id == id, ct);

        if (assessment == null)
            throw new NotFoundException("Bài kiểm tra / đánh giá không tồn tại.");

        var normalizedStatus = status.Trim();
        if (string.Equals(normalizedStatus, "published", StringComparison.OrdinalIgnoreCase))
            EnsurePublicationReady(assessment);

        assessment.Status = normalizedStatus;
        assessment.UpdatedAt = _clock.UtcNow;

        await _auditWriter.WriteStaffAuditAsync(
            "assessment_status_changed",
            "content_assessment",
            assessment.Id,
            null,
            JsonSerializer.Serialize(new { assessment.Id, status = assessment.Status }),
            ct);

        await _db.SaveChangesAsync(ct);
        return FormatAssessmentDetail(assessment);
    }

    public async Task<ContentAssessmentItemDto> AddAssessmentQuestionAsync(string id, AddAssessmentQuestionRequestDto req, string currentUserId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(req.Prompt))
            throw new ValidationException("Prompt", "Nội dung câu hỏi không được để trống.");

        var assessment = await _db.ContentAssessments
            .Include(a => a.Lesson)
                .ThenInclude(l => l!.Chapter)
                    .ThenInclude(c => c!.Subject)
            .Include(a => a.Questions.Where(q => !q.IsDeleted))
            .FirstOrDefaultAsync(a => a.Id == id, ct);

        if (assessment == null)
            throw new NotFoundException("Bài kiểm tra / đánh giá không tồn tại.");

        if (assessment.Status == "published")
            throw new ConflictException("Không thể thêm câu hỏi vào đề đang xuất bản. Hãy gỡ xuất bản, cập nhật cấu trúc và kiểm tra lại điều kiện trước khi xuất bản.");

        var optStrings = req.Options?.Select(o => o.Text).ToList() ?? new List<string>();
        var optJson = req.Options != null ? JsonSerializer.Serialize(req.Options) : JsonSerializer.Serialize(optStrings);

        var now = _clock.UtcNow;
        var q = new ContentQuestion
        {
            Id = _idGenerator.NewId("q"),
            AssessmentId = assessment.Id,
            LessonId = assessment.LessonId,
            SubjectId = assessment.Lesson?.Chapter?.SubjectId,
            ChapterId = assessment.Lesson?.ChapterId,
            Prompt = req.Prompt.Trim(),
            Topic = req.Topic ?? assessment.Lesson?.Title,
            OptionsJson = optJson,
            CorrectAnswer = req.CorrectOptionId ?? "",
            Explanation = req.Explanation,
            Difficulty = "medium",
            Type = "multiple-choice",
            Status = "draft",
            AuthorId = currentUserId,
            CreatedAt = now,
            UpdatedAt = now
        };

        _db.ContentQuestions.Add(q);
        assessment.UpdatedAt = now;

        await _auditWriter.WriteStaffAuditAsync(
            "assessment_question_added",
            "content_question",
            q.Id,
            null,
            JsonSerializer.Serialize(new { assessmentId = id, questionId = q.Id }),
            ct);

        await _db.SaveChangesAsync(ct);
        assessment.Questions.Add(q);
        return FormatAssessmentDetail(assessment);
    }

    public async Task<ContentAssessmentItemDto> ComposeAssessmentQuestionsAsync(
        string id,
        ComposeAssessmentQuestionsRequestDto req,
        string currentUserId,
        CancellationToken ct = default)
    {
        var assessment = await _db.ContentAssessments
            .Include(a => a.Lesson)
                .ThenInclude(l => l!.Chapter)
                    .ThenInclude(c => c!.Subject)
            .Include(a => a.Questions.Where(q => !q.IsDeleted))
            .Include(a => a.AssessmentQuestions)
            .FirstOrDefaultAsync(a => a.Id == id, ct);

        if (assessment == null)
            throw new NotFoundException("Bài kiểm tra / đánh giá không tồn tại.");

        if (!string.IsNullOrWhiteSpace(req.RowVersion))
        {
            byte[] clientVer;
            try { clientVer = Convert.FromBase64String(req.RowVersion.Trim()); }
            catch (FormatException) { throw new ValidationException("RowVersion", "RowVersion không đúng định dạng Base64."); }
            if (assessment.RowVersion.Length == 0 || !assessment.RowVersion.SequenceEqual(clientVer))
                throw new ConflictException("Bài đánh giá đã bị thay đổi bởi phiên khác (xung đột RowVersion).");
        }

        if (assessment.Status == "published")
            throw new ConflictException("Không thể thay đổi danh sách câu hỏi của bài đánh giá đang xuất bản. Vui lòng gỡ xuất bản trước.");

        var rawItems = req.Items ?? new List<ComposeAssessmentQuestionsItemDto>();
        var normalizedItems = new List<(string QuestionId, int Points)>();
        foreach (var item in rawItems)
        {
            if (item == null || string.IsNullOrWhiteSpace(item.QuestionId))
                throw new ValidationException("Items", "Mã câu hỏi trong danh sách không được để trống.");
            normalizedItems.Add((item.QuestionId.Trim(), Math.Max(1, item.Points)));
        }

        var itemIds = normalizedItems.Select(i => i.QuestionId).ToList();
        if (itemIds.Distinct(StringComparer.Ordinal).Count() != itemIds.Count)
            throw new ValidationException("Items", "Danh sách câu hỏi không được chứa mã trùng lặp.");

        var loadedQuestions = await _db.ContentQuestions
            .Where(q => itemIds.Contains(q.Id) && !q.IsDeleted)
            .ToDictionaryAsync(q => q.Id, ct);

        foreach (var qid in itemIds)
        {
            if (!loadedQuestions.TryGetValue(qid, out var q))
                throw new NotFoundException($"Câu hỏi '{qid}' không tồn tại hoặc đã bị xóa.");

            ValidateMappedQuestionEligibility(assessment, q, qid);
        }

        foreach (var existing in assessment.AssessmentQuestions.ToList())
        {
            _db.AssessmentQuestions.Remove(existing);
            assessment.AssessmentQuestions.Remove(existing);
        }

        var now = _clock.UtcNow;
        for (int i = 0; i < normalizedItems.Count; i++)
        {
            var (qid, pts) = normalizedItems[i];
            var q = loadedQuestions[qid];
            var link = new AssessmentQuestion
            {
                Id = _idGenerator.NewId("aq"),
                AssessmentId = assessment.Id,
                QuestionId = q.Id,
                OrderIndex = i + 1,
                PinnedVersion = q.Version,
                PinnedFingerprint = q.ContentFingerprint,
                PinnedQuestionType = q.Type,
                PinnedOptionsJson = q.OptionsJson,
                PinnedCorrectAnswer = q.CorrectAnswer,
                Points = pts,
                CreatedAt = now
            };
            _db.AssessmentQuestions.Add(link);
        }

        assessment.UpdatedAt = now;

        await _auditWriter.WriteStaffAuditAsync(
            "assessment_questions_composed",
            "content_assessment",
            assessment.Id,
            null,
            JsonSerializer.Serialize(new { assessmentId = assessment.Id, questionIds = itemIds, actor = currentUserId }),
            ct);

        await _db.SaveChangesAsync(ct);
        return FormatAssessmentDetail(assessment);
    }

    public static void ValidateMappedQuestionEligibility(ContentAssessment assessment, ContentQuestion? q, string questionId)
    {
        if (q == null || q.IsDeleted)
            throw new ValidationException("Items", $"Câu hỏi '{questionId}' không tồn tại hoặc đã bị xóa.");

        if (q.Status != "published" && q.Status != "approved")
            throw new ValidationException("Items", $"Câu hỏi '{questionId}' chưa được phê duyệt/xuất bản (trạng thái hiện tại: {q.Status}).");

        var isTemplate = string.Equals(assessment.AssessmentPurpose, AssessmentPurposes.ExamTemplate, StringComparison.OrdinalIgnoreCase);
        var scope = AssessmentPublicationReadiness.NormalizeScope(assessment.TemplateScope, isTemplate);

        if (scope == TemplateScopes.Lesson)
        {
            if (!string.IsNullOrWhiteSpace(assessment.LessonId) &&
                !string.Equals(q.LessonId, assessment.LessonId, StringComparison.Ordinal) &&
                !string.Equals(q.AssessmentId, assessment.Id, StringComparison.Ordinal))
                throw new ValidationException("Items", $"Câu hỏi '{questionId}' không thuộc bài học của bài đánh giá này.");
        }
        else if (scope == TemplateScopes.Chapter)
        {
            var chapterId = assessment.ChapterId ?? assessment.Lesson?.ChapterId;
            if (string.IsNullOrWhiteSpace(chapterId) || !string.Equals(q.ChapterId, chapterId, StringComparison.Ordinal))
                throw new ValidationException("Items", $"Câu hỏi '{questionId}' không thuộc chương của đề kiểm tra mẫu này.");
        }

        var assessmentSubjectId = AssessmentPublicationReadiness.ResolveAssessmentSubjectId(assessment);
        if (!string.IsNullOrWhiteSpace(assessmentSubjectId))
        {
            if (string.IsNullOrWhiteSpace(q.SubjectId) ||
                !string.Equals(q.SubjectId, assessmentSubjectId, StringComparison.Ordinal))
            {
                throw new ValidationException("Items", $"Câu hỏi '{questionId}' thiếu SubjectId hoặc không thuộc môn học của bài đánh giá này.");
            }
        }
    }

    private static void EnsurePublicationReady(ContentAssessment assessment)
    {
        var issues = AssessmentPublicationReadiness.Evaluate(assessment);
        if (issues.Count > 0)
            throw new ConflictException("Chưa thể xuất bản đề: " + string.Join(" ", issues.Select(issue => issue.Message)));
    }
}
