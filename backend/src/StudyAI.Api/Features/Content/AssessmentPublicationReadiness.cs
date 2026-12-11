using StudyAI.Common.Utilities;

namespace StudyAI.Features.Content;

/// <summary>Shared publication and runtime eligibility rules for Content assessments and exam templates.</summary>
public static class AssessmentPublicationReadiness
{
    public static List<AssessmentReadinessIssueDto> Evaluate(ContentAssessment assessment)
    {
        var issues = new List<AssessmentReadinessIssueDto>();
        var isTemplate = string.Equals(assessment.AssessmentPurpose, AssessmentPurposes.ExamTemplate, StringComparison.OrdinalIgnoreCase);
        var scope = NormalizeScope(assessment.TemplateScope, isTemplate);

        if (!isTemplate || scope == TemplateScopes.Lesson)
        {
            var lesson = assessment.Lesson;
            var chapter = lesson?.Chapter;
            if (lesson == null || lesson.Status != "published")
                issues.Add(Issue("lesson_unpublished", null, "Bài học liên kết chưa được xuất bản."));
            if (chapter == null || !chapter.IsActive || chapter.Status != "published")
                issues.Add(Issue("chapter_unpublished", null, "Chương liên kết chưa được kích hoạt và xuất bản."));
            ValidateCurriculumChain(assessment, chapter, issues);
        }
        else if (scope == TemplateScopes.Chapter)
        {
            var chapter = assessment.Chapter ?? assessment.Lesson?.Chapter;
            if (chapter == null || !chapter.IsActive || chapter.Status != "published")
                issues.Add(Issue("chapter_unpublished", null, "Chương liên kết chưa được kích hoạt và xuất bản."));
            ValidateCurriculumChain(assessment, chapter, issues);
        }
        else
        {
            // curriculum-wide exam template (Toán 12 GDPT 2018)
            var subjectId = ResolveAssessmentSubjectId(assessment);
            if (string.IsNullOrWhiteSpace(subjectId) || !ProductScope.IsSupportedSubjectId(subjectId))
                issues.Add(Issue("assessment_scope_unsupported", null, "Đề mẫu tổng hợp nằm ngoài phạm vi Toán lớp 12 được hỗ trợ."));
        }

        var links = assessment.AssessmentQuestions.OrderBy(x => x.OrderIndex).ToList();
        var usesPinnedQuestions = links.Count > 0;
        if (!usesPinnedQuestions)
        {
            var legacy = assessment.Questions.OrderBy(q => q.OrderIndex).ToList();
            if (legacy.Count == 0)
                issues.Add(Issue("no_questions", null, "Đề chưa có câu hỏi khả dụng."));
            foreach (var q in legacy) ValidateQuestion(assessment, scope, q, null, issues);
        }
        else
        {
            foreach (var link in links)
            {
                var q = link.Question;
                ValidateQuestion(assessment, scope, q, link.QuestionId, issues);
                if (q == null || q.IsDeleted) continue;
                if (link.PinnedVersion != q.Version)
                    issues.Add(Issue("pinned_version_stale", q.Id, $"Câu hỏi {q.Id}: phiên bản đã ghim ({link.PinnedVersion}) khác phiên bản hiện tại ({q.Version}); hãy gỡ và gắn lại câu hỏi để xác nhận phiên bản."));
                if (string.IsNullOrWhiteSpace(link.PinnedFingerprint) || string.IsNullOrWhiteSpace(q.ContentFingerprint) ||
                    !string.Equals(link.PinnedFingerprint, q.ContentFingerprint, StringComparison.OrdinalIgnoreCase))
                    issues.Add(Issue("pinned_fingerprint_stale", q.Id, $"Câu hỏi {q.Id}: dấu vân tay nội dung đã ghim không khớp; hãy gỡ và gắn lại câu hỏi."));
                if (string.IsNullOrWhiteSpace(link.PinnedQuestionType) || string.IsNullOrWhiteSpace(link.PinnedOptionsJson) || string.IsNullOrWhiteSpace(link.PinnedCorrectAnswer))
                    issues.Add(Issue("pinned_snapshot_incomplete", q.Id, $"Câu hỏi {q.Id}: bản ghim thiếu dữ liệu cần thiết; hãy gỡ và gắn lại câu hỏi."));
                else if (!string.Equals(link.PinnedQuestionType, q.Type, StringComparison.OrdinalIgnoreCase) ||
                         !string.Equals(link.PinnedOptionsJson, q.OptionsJson, StringComparison.Ordinal) ||
                         !string.Equals(link.PinnedCorrectAnswer, q.CorrectAnswer, StringComparison.Ordinal))
                    issues.Add(Issue("pinned_snapshot_stale", q.Id, $"Câu hỏi {q.Id}: bản ghim khác nội dung câu hỏi hiện tại; hãy gỡ và gắn lại câu hỏi sau khi rà soát."));
                if (link.Points <= 0)
                    issues.Add(Issue("invalid_points", q.Id, $"Câu hỏi {q.Id}: điểm phải lớn hơn 0."));
            }
        }
        return issues;
    }

    private static void ValidateCurriculumChain(ContentAssessment assessment, ContentChapter? chapter, List<AssessmentReadinessIssueDto> issues)
    {
        var edition = chapter?.CurriculumEdition;
        var curriculum = edition?.Curriculum;
        var assessmentSubjectId = ResolveAssessmentSubjectId(assessment);
        if (string.IsNullOrWhiteSpace(assessmentSubjectId))
            issues.Add(Issue("assessment_scope_missing", null, "Không xác định được môn học của đề; hãy liên kết đề với chương trình Toán 12 đã xuất bản."));
        else if (!ProductScope.IsSupportedSubjectId(assessmentSubjectId))
            issues.Add(Issue("assessment_scope_unsupported", null, "Bài đánh giá nằm ngoài phạm vi Toán lớp 12 được hỗ trợ."));
        if (edition != null && (edition.Status != "published" || curriculum?.Status != "published"))
            issues.Add(Issue("curriculum_unpublished", null, "Chương trình hoặc phiên bản chương trình liên kết chưa được xuất bản."));
        if (curriculum?.GradeLevel?.Status == "archived" || curriculum?.Subject?.Status == "archived")
            issues.Add(Issue("curriculum_archived", null, "Môn học hoặc khối lớp của chương trình đã lưu trữ."));
    }

    private static void ValidateQuestion(ContentAssessment assessment, string scope, ContentQuestion? q, string? id, List<AssessmentReadinessIssueDto> issues)
    {
        var questionId = q?.Id ?? id;
        if (q == null || q.IsDeleted)
        {
            issues.Add(Issue("question_missing", questionId, $"Câu hỏi {questionId ?? "(không rõ mã)"} không tồn tại hoặc đã bị xóa."));
            return;
        }
        if (q.Status != "published")
            issues.Add(Issue("question_not_published", q.Id, $"Câu hỏi {q.Id} chưa được xuất bản (trạng thái: {q.Status}); hãy dùng quy trình duyệt câu hỏi được cấp quyền."));
        if (string.IsNullOrWhiteSpace(q.CorrectAnswer))
            issues.Add(Issue("question_ungraded", q.Id, $"Câu hỏi {q.Id} chưa có đáp án chấm điểm."));
        if (NormalizeType(q.Type) is not ("multiple-choice" or "multiple-select" or "true-false" or "true-false-group" or "short-answer"))
            issues.Add(Issue("question_type_unsupported", q.Id, $"Câu hỏi {q.Id} có dạng '{q.Type}' chưa được hỗ trợ trong bài thi."));

        if (scope == TemplateScopes.Lesson)
        {
            if ((!string.IsNullOrWhiteSpace(q.LessonId) && !string.Equals(q.LessonId, assessment.LessonId, StringComparison.Ordinal)) ||
                (string.IsNullOrWhiteSpace(q.LessonId) && !string.Equals(q.AssessmentId, assessment.Id, StringComparison.Ordinal)))
                issues.Add(Issue("question_scope_mismatch", q.Id, $"Câu hỏi {q.Id} không thuộc bài học hoặc đề đánh giá này."));
            var chapterId = assessment.Lesson?.ChapterId ?? assessment.ChapterId;
            if (!string.IsNullOrWhiteSpace(q.ChapterId) && !string.IsNullOrWhiteSpace(chapterId) &&
                !string.Equals(q.ChapterId, chapterId, StringComparison.Ordinal))
                issues.Add(Issue("question_scope_mismatch", q.Id, $"Câu hỏi {q.Id} không thuộc chương của đề đánh giá này."));
        }
        else if (scope == TemplateScopes.Chapter)
        {
            var chapterId = assessment.ChapterId ?? assessment.Lesson?.ChapterId;
            if (string.IsNullOrWhiteSpace(chapterId) || !string.Equals(q.ChapterId, chapterId, StringComparison.Ordinal))
                issues.Add(Issue("question_scope_mismatch", q.Id, $"Câu hỏi {q.Id} không thuộc chương của đề mẫu này."));
        }
        // For TemplateScopes.Curriculum, any Toán 12 question is valid (checked below by SubjectId + Grade).

        var subjectId = ResolveAssessmentSubjectId(assessment);
        if (ProductScope.IsSupportedSubjectId(subjectId) &&
            !string.Equals(q.SubjectId, ProductScope.SubjectId, StringComparison.Ordinal))
            issues.Add(Issue("question_subject_mismatch", q.Id, $"Câu hỏi {q.Id} không thuộc đúng môn học của đề."));
        else if (!string.IsNullOrWhiteSpace(subjectId) &&
                 !ProductScope.IsSupportedSubjectId(subjectId) &&
                 !string.Equals(q.SubjectId, subjectId, StringComparison.Ordinal))
            issues.Add(Issue("question_subject_mismatch", q.Id, $"Câu hỏi {q.Id} không thuộc đúng môn học của đề."));
        if (!ProductScope.IsSupportedGrade(q.Grade))
            issues.Add(Issue("question_grade_mismatch", q.Id, $"Câu hỏi {q.Id} nằm ngoài phạm vi lớp 12."));
    }

    public static string NormalizeScope(string? scope, bool isTemplate)
    {
        if (!isTemplate) return TemplateScopes.Lesson;
        return scope?.Trim().ToLowerInvariant() switch
        {
            TemplateScopes.Chapter => TemplateScopes.Chapter,
            TemplateScopes.Curriculum => TemplateScopes.Curriculum,
            _ => TemplateScopes.Lesson,
        };
    }

    /// <summary>
    /// Content questions use the legacy canonical subject id, while curriculum
    /// entities use a catalog subject id. Resolve the product subject only from
    /// the explicit chapter binding, curriculum scope, or the catalog subject code.
    /// </summary>
    public static string? ResolveAssessmentSubjectId(ContentAssessment assessment)
    {
        var chapter = assessment.Chapter ?? assessment.Lesson?.Chapter;
        if (!string.IsNullOrWhiteSpace(chapter?.SubjectId))
            return chapter.SubjectId;

        var curriculumSubjectCode = chapter?.CurriculumEdition?.Curriculum?.Subject?.Code;
        if (!string.IsNullOrWhiteSpace(curriculumSubjectCode))
        {
            return ProductScope.IsSupportedSubjectId(curriculumSubjectCode)
                ? ProductScope.SubjectId
                : curriculumSubjectCode;
        }

        if (string.Equals(assessment.AssessmentPurpose, AssessmentPurposes.ExamTemplate, StringComparison.OrdinalIgnoreCase) &&
            string.Equals(assessment.TemplateScope, TemplateScopes.Curriculum, StringComparison.OrdinalIgnoreCase))
        {
            return ProductScope.SubjectId;
        }

        return null;
    }

    private static string NormalizeType(string? type) => (type ?? string.Empty).Trim().ToLowerInvariant().Replace('_', '-');
    private static AssessmentReadinessIssueDto Issue(string code, string? questionId, string message) => new() { Code = code, QuestionId = questionId, Message = message };
}

public sealed class AssessmentReadinessDto
{
    public string AssessmentId { get; set; } = string.Empty;
    public bool IsReady { get; set; }
    public List<AssessmentReadinessIssueDto> Issues { get; set; } = new();
}

public sealed class AssessmentReadinessIssueDto
{
    public string Code { get; set; } = string.Empty;
    public string? QuestionId { get; set; }
    public string Message { get; set; } = string.Empty;
}
