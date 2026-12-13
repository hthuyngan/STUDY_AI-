namespace StudyAI.Features.Teacher;

public class TeacherAssessmentSourceDto
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string AssessmentPurpose { get; set; } = "exam_template";
    public string TemplateScope { get; set; } = "lesson";
    public string LessonTitle { get; set; } = string.Empty;
    public string? ChapterId { get; set; }
    public string? ChapterName { get; set; }
    public int QuestionCount { get; set; }
    public int DurationMinutes { get; set; }
}

public class TeacherExamDto
{
    public string Id { get; set; } = string.Empty;
    public string? ClassroomId { get; set; }
    public string? CourseId { get; set; }
    public string ScopeName { get; set; } = string.Empty;
    public string? SourceAssessmentId { get; set; }
    public string? LinkedAssignmentId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Instructions { get; set; }
    public int DurationMinutes { get; set; }
    public bool ShuffleQuestions { get; set; }
    public string? OpenAt { get; set; }
    public string? CloseAt { get; set; }
    public bool PublishResults { get; set; }
    public string Status { get; set; } = string.Empty;
    public int QuestionCount { get; set; }
    public double TotalPoints { get; set; }
    public string CreatedAt { get; set; } = string.Empty;
}

public class TeacherAssessmentQuestionDto
{
    public string Id { get; set; } = string.Empty;
    public int OrderIndex { get; set; }
    public string QuestionType { get; set; } = "multiple-choice";
    public string Prompt { get; set; } = string.Empty;
    public string? ImageUrl { get; set; }
    public List<string> Options { get; set; } = new();
    public string CorrectAnswer { get; set; } = string.Empty;
    public List<string> AcceptedAnswers { get; set; } = new();
    public double Points { get; set; } = 1.0;
    public string? Explanation { get; set; }
}

public class TeacherExamDetailDto : TeacherExamDto
{
    public List<TeacherAssessmentQuestionDto> Questions { get; set; } = new();
}

public class CreateTeacherExamRequestDto
{
    public string? ClassroomId { get; set; }
    public string? CourseId { get; set; }
    public string? SourceAssessmentId { get; set; }
    public string? LinkedAssignmentId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Instructions { get; set; }
    public int DurationMinutes { get; set; } = 45;
    public bool ShuffleQuestions { get; set; } = true;
    public DateTimeOffset? OpenAt { get; set; }
    public DateTimeOffset? CloseAt { get; set; }
    public bool PublishResults { get; set; } = false;
    public string? Status { get; set; }
    public List<TeacherAssessmentQuestionDto>? Questions { get; set; }
}

public class UpdateTeacherExamRequestDto
{
    public string? CourseId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Instructions { get; set; }
    public int DurationMinutes { get; set; } = 45;
    public bool ShuffleQuestions { get; set; } = true;
    public DateTimeOffset? OpenAt { get; set; }
    public DateTimeOffset? CloseAt { get; set; }
    public bool PublishResults { get; set; }
    public string Status { get; set; } = "draft";
    public List<TeacherAssessmentQuestionDto> Questions { get; set; } = new();
}

public class GradeExamAttemptQuestionDto
{
    public string QuestionId { get; set; } = string.Empty;
    public double PointsEarned { get; set; }
    public string? Feedback { get; set; }
}

public class GradeExamAttemptRequestDto
{
    public string? TeacherFeedback { get; set; }
    public List<GradeExamAttemptQuestionDto> Questions { get; set; } = new();
}

public class UpdateTeacherExamStatusRequestDto
{
    public string Status { get; set; } = string.Empty;
    public bool? PublishResults { get; set; }
}

public class ClassroomMaterialDto
{
    public string Id { get; set; } = string.Empty;
    public string? ClassroomId { get; set; }
    public string? CourseId { get; set; }
    public string? CourseName { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string MaterialType { get; set; } = "file"; // file, lecture, link
    public string? Description { get; set; }
    public string Status { get; set; } = "published"; // draft, published, revoked
    public string FileName { get; set; } = string.Empty;
    public string MimeType { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public string? FileHashSha256 { get; set; }
    public string StoragePathOrUrl { get; set; } = string.Empty;
    public bool IsRevoked { get; set; }
    public string CreatedAt { get; set; } = string.Empty;
    public string UpdatedAt { get; set; } = string.Empty;
}

public class ClassroomMaterialDetailDto : ClassroomMaterialDto
{
    public string? ContentHtml { get; set; }
}

public class UpsertLectureRequestDto
{
    public string CourseId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Category { get; set; } = "lecture_note";
    public string ContentHtml { get; set; } = string.Empty;
    public string Status { get; set; } = "draft"; // draft, published
}

public class UpdateMaterialStatusRequestDto
{
    public string Status { get; set; } = string.Empty; // draft, published, revoked
}

public class UploadedMediaDto
{
    public string Id { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public string MimeType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
}

public class CreateClassroomMaterialRequestDto
{
    public string? ClassroomId { get; set; }
    public string? CourseId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = "lecture_note";
    public string FileName { get; set; } = string.Empty;
    public string MimeType { get; set; } = "application/pdf";
    public long FileSizeBytes { get; set; }
    public string? FileHashSha256 { get; set; }
    public string StoragePathOrUrl { get; set; } = string.Empty;
}

public class ClassroomAnnouncementDto
{
    public string Id { get; set; } = string.Empty;
    public string? ClassroomId { get; set; }
    public string? CourseId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public bool IsPinned { get; set; }
    public string? AttachmentUrl { get; set; }
    public string CreatedAt { get; set; } = string.Empty;
}

public class CreateClassroomAnnouncementRequestDto
{
    public string? ClassroomId { get; set; }
    public string? CourseId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public bool IsPinned { get; set; }
    public string? AttachmentUrl { get; set; }
}

public class TeacherScheduleItemDto
{
    public string Id { get; set; } = string.Empty;
    public string Kind { get; set; } = string.Empty; // assignment_due, exam_window, pending_grading
    public string Title { get; set; } = string.Empty;
    public string ClassroomId { get; set; } = string.Empty;
    public string ClassroomName { get; set; } = string.Empty;
    public string ScheduledAt { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? Details { get; set; }
}

public class TeacherAiAssistantRequestDto
{
    public string? CourseId { get; set; }
    public string? ClassroomId { get; set; }
    public string Mode { get; set; } = "lesson_plan"; // lesson_plan, generate_exercises, exam_matrix, feedback_draft
    public string Prompt { get; set; } = string.Empty;
}

public class TeacherAiAssistantResponseDto
{
    public string Content { get; set; } = string.Empty;
    public bool RequiresTeacherConfirmation { get; set; } = true;
    public string ClassroomName { get; set; } = string.Empty;
    public string? CourseId { get; set; }
    public string? CourseName { get; set; }
    public int StudentCount { get; set; }
    public string Provider { get; set; } = string.Empty;
    public string Status { get; set; } = "completed";
    public bool IsAiGenerated { get; set; } = true;
}
