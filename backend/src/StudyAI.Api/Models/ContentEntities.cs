namespace StudyAI.Models;

public class ContentSubject
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Grade { get; set; } = string.Empty;
    public int OrderIndex { get; set; } = 0;
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public ICollection<ContentChapter> Chapters { get; set; } = new List<ContentChapter>();
}

public class ContentChapter
{
    public string Id { get; set; } = string.Empty;
    public string? SubjectId { get; set; }
    /// <summary>P02 canonical parent. Null only for unmigrated legacy chapters.</summary>
    public string? CurriculumEditionId { get; set; }
    /// <summary>Stable business key within an edition.</summary>
    public string? Code { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int OrderIndex { get; set; } = 0;
    public bool IsActive { get; set; } = true;
    public string Status { get; set; } = "published"; // draft, published, archived
    public string? SourceName { get; set; }
    public string? SourceUrl { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();

    public ContentSubject? Subject { get; set; }
    public CurriculumEdition? CurriculumEdition { get; set; }
    public ICollection<ContentTopic> Topics { get; set; } = new List<ContentTopic>();
    public ICollection<ContentLesson> Lessons { get; set; } = new List<ContentLesson>();
}

public class ContentTopic
{
    public string Id { get; set; } = string.Empty;
    public string ChapterId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int OrderIndex { get; set; } = 0;
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public ContentChapter? Chapter { get; set; }
    public ICollection<ContentLesson> Lessons { get; set; } = new List<ContentLesson>();
}

public class ContentLesson
{
    public string Id { get; set; } = string.Empty;
    public string ChapterId { get; set; } = string.Empty;
    /// <summary>Stable business key within a chapter.</summary>
    public string? Code { get; set; }
    public string? TopicId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public int OrderIndex { get; set; } = 0;
    public string Status { get; set; } = "draft"; // draft, in-review, approved, published, archived
    public string AuthorId { get; set; } = string.Empty;
    public string? ReviewedBy { get; set; }
    public string? SourceName { get; set; }
    public string? SourceUrl { get; set; }
    public string? SourceLicense { get; set; }

    public string? LearningObjectivesJson { get; set; }
    public string? Introduction { get; set; }
    public string? DefinitionsJson { get; set; }
    public string? FormulasJson { get; set; }
    public string? ExamplesJson { get; set; }
    public string? ImportantNotesJson { get; set; }
    public string? SummaryPointsJson { get; set; }

    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();

    public ContentChapter? Chapter { get; set; }
    public ContentTopic? Topic { get; set; }
    public User? Author { get; set; }
    public ICollection<ContentAssessment> Assessments { get; set; } = new List<ContentAssessment>();
    public ICollection<ContentQuestion> Questions { get; set; } = new List<ContentQuestion>();
    public ICollection<ContentLessonVideo> Videos { get; set; } = new List<ContentLessonVideo>();
    public ICollection<LessonContentBlock> ContentBlocks { get; set; } = new List<LessonContentBlock>();
    public ICollection<LessonObjective> LessonObjectives { get; set; } = new List<LessonObjective>();
    public ICollection<LessonKnowledgeUnit> LessonKnowledgeUnits { get; set; } = new List<LessonKnowledgeUnit>();
    public ICollection<LessonSkill> LessonSkills { get; set; } = new List<LessonSkill>();
    public ICollection<LessonPrerequisite> Prerequisites { get; set; } = new List<LessonPrerequisite>();
    public ICollection<LessonPrerequisite> DependentLessons { get; set; } = new List<LessonPrerequisite>();
}

public class ContentLessonVideo
{
    public string Id { get; set; } = string.Empty;
    public string LessonId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Provider { get; set; } = "youtube"; // youtube, khan_academy, html5, external
    public string SourceUrl { get; set; } = string.Empty;
    public string? EmbedUrl { get; set; }
    public string? YouTubeVideoId { get; set; }
    public string? ChannelName { get; set; }
    public bool IsPrimary { get; set; } = false;
    public string? AttributionText { get; set; }
    public string Language { get; set; } = "vi";
    public int DurationSeconds { get; set; } = 0;
    public string? ThumbnailUrl { get; set; }
    public int SortOrder { get; set; } = 1;
    public bool EmbedAllowed { get; set; } = true;
    public string VerificationStatus { get; set; } = "verified"; // verified, pending_verification, missing
    public DateTimeOffset? VerifiedAt { get; set; }
    public DateTimeOffset? LastVerifiedAt { get; set; }
    public bool IsPublished { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    // P04 generalized LessonResource fields (in-place additive columns on content_lesson_videos)
    public string ResourceType { get; set; } = LessonResourceTypes.Video; // video, image, document, link, attachment
    public string Status { get; set; } = LessonResourceStatuses.Draft; // draft, pending_review, verified, rejected, published, archived
    public string? MimeType { get; set; }
    public string? StorageKey { get; set; }
    public string? Checksum { get; set; }
    public string? SourceName { get; set; }
    public string? SourceLicense { get; set; }
    public string? CreatedBy { get; set; }
    public string? ReviewedBy { get; set; }
    public DateTimeOffset? ReviewedAt { get; set; }
    public string? RejectionReason { get; set; }
    public bool IsArchived { get; set; } = false;
    public DateTimeOffset? ArchivedAt { get; set; }
    public string? ArchivedBy { get; set; }
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();

    public ContentLesson? Lesson { get; set; }
}

public static class LessonResourceTypes
{
    public const string Video = "video";
    public const string Image = "image";
    public const string Document = "document";
    public const string Link = "link";
    public const string Attachment = "attachment";

    public static readonly HashSet<string> All = new(StringComparer.OrdinalIgnoreCase)
    {
        Video, Image, Document, Link, Attachment
    };
}

public static class LessonResourceStatuses
{
    public const string Draft = "draft";
    public const string PendingReview = "pending_review";
    public const string Verified = "verified";
    public const string Rejected = "rejected";
    public const string Published = "published";
    public const string Archived = "archived";
}

public static class AssessmentPurposes
{
    public const string LessonAssessment = "lesson_assessment";
    public const string ExamTemplate = "exam_template";
}

public static class TemplateScopes
{
    public const string Lesson = "lesson";
    public const string Chapter = "chapter";
    public const string Curriculum = "curriculum";
}

public class ContentAssessment
{
    public string Id { get; set; } = string.Empty;
    public string? LessonId { get; set; }
    public string? ChapterId { get; set; }
    public string AssessmentPurpose { get; set; } = AssessmentPurposes.LessonAssessment; // lesson_assessment | exam_template
    public string TemplateScope { get; set; } = TemplateScopes.Lesson; // lesson | chapter | curriculum
    public string Title { get; set; } = string.Empty;
    public int PassScore { get; set; } = 80;
    public string Status { get; set; } = "draft"; // draft, in-review, published, archived
    public int DurationMinutes { get; set; } = 15;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();

    public ContentLesson? Lesson { get; set; }
    public ContentChapter? Chapter { get; set; }
    public ICollection<ContentQuestion> Questions { get; set; } = new List<ContentQuestion>();
    public ICollection<AssessmentQuestion> AssessmentQuestions { get; set; } = new List<AssessmentQuestion>();
}

public class AssessmentQuestion
{
    public string Id { get; set; } = string.Empty;
    public string AssessmentId { get; set; } = string.Empty;
    public string QuestionId { get; set; } = string.Empty;
    public int OrderIndex { get; set; } = 1;
    public int PinnedVersion { get; set; } = 1;
    public string? PinnedFingerprint { get; set; }
    public string? PinnedQuestionType { get; set; }
    public string? PinnedOptionsJson { get; set; }
    public string? PinnedCorrectAnswer { get; set; }
    public int Points { get; set; } = 1;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public ContentAssessment? Assessment { get; set; }
    public ContentQuestion? Question { get; set; }
}

public class ContentQuestion
{
    public string Id { get; set; } = string.Empty;
    public string? Code { get; set; }
    public string? AssessmentId { get; set; }
    public string? LessonId { get; set; }
    public string? SubjectId { get; set; }
    public string? ChapterId { get; set; }
    public string? Grade { get; set; }

    public string Prompt { get; set; } = string.Empty;
    public string OptionsJson { get; set; } = "[]";
    public string CorrectAnswer { get; set; } = string.Empty;
    public string? Explanation { get; set; }
    public string? Topic { get; set; }
    public string Difficulty { get; set; } = "medium"; // easy, medium, hard, very-hard (nhan_biet, thong_hieu, van_dung, van_dung_cao)
    public string Type { get; set; } = "multiple-choice"; // multiple-choice, multiple-select, true-false, short-answer, essay
    public string Status { get; set; } = "published"; // draft, in-review, approved, rejected, published
    public int OrderIndex { get; set; } = 0;

    // Attachments & rich media
    public string? ImageUrl { get; set; }
    public string? MetadataJson { get; set; }

    // Soft delete
    public bool IsDeleted { get; set; } = false;
    public DateTimeOffset? DeletedAt { get; set; }
    public string? DeletedBy { get; set; }

    // Workflow & provenance
    public string? AuthorId { get; set; }
    public string? ReviewedBy { get; set; }
    public string? RejectionReason { get; set; }
    public string SourceType { get; set; } = "manual"; // manual, csv, json, ai-generated, vnhsge, external_licensed
    public string? SourceBatchId { get; set; }
    public string? SourceUrl { get; set; }
    public string CopyrightStatus { get; set; } = "proprietary"; // verified, pending_proof, proprietary, public_domain
    public string? CopyrightProofRef { get; set; }
    public int Version { get; set; } = 1;
    public string? QuestionKey { get; set; }
    public string? ContentFingerprint { get; set; }
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();

    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public ContentAssessment? Assessment { get; set; }
    public ContentLesson? Lesson { get; set; }
    public User? Author { get; set; }
    public ICollection<QuestionSkill> QuestionSkills { get; set; } = new List<QuestionSkill>();
}
