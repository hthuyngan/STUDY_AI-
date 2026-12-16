namespace StudyAI.Features.Student;

public class StudentMistakeItemDto
{
    public string ResponseId { get; set; } = string.Empty;
    public string QuestionId { get; set; } = string.Empty;
    public string Prompt { get; set; } = string.Empty;
    public string? StudentAnswer { get; set; }
    public string? CorrectAnswer { get; set; }
    public string? Explanation { get; set; }
    public string? ChapterTitle { get; set; }
    public int WrongCount { get; set; }
    public bool IsResolved { get; set; }
    public string LastAttemptAt { get; set; } = string.Empty;
}

public class LearnerClassroomSummaryDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Code { get; set; }
    public string? TeacherName { get; set; }
    public string EnrolledAt { get; set; } = string.Empty;
    public List<LearnerClassAnnouncementDto> Announcements { get; set; } = new();
    public List<LearnerClassMaterialDto> Materials { get; set; } = new();
}

public class LearnerClassAnnouncementDto
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public bool IsPinned { get; set; }
    public string CreatedAt { get; set; } = string.Empty;
}

public class LearnerClassMaterialDto
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public string StoragePathOrUrl { get; set; } = string.Empty;
}

public sealed class StudentCourseWorkspaceDto
{
    public string CourseId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string EnrollmentStatus { get; set; } = string.Empty;
    public string? OnlineCourseUrl { get; set; }
    public List<StudentCourseNoticeDto> Notices { get; set; } = new();
    public List<StudentCourseMaterialDto> Materials { get; set; } = new();
    public List<StudentCourseAssignmentDto> Assignments { get; set; } = new();
    public List<StudentCourseExamDto> Exams { get; set; } = new();
    public List<StudentCourseExamResultDto> ExamResults { get; set; } = new();
}

public sealed class StudentCourseNoticeDto
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public bool IsPinned { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

public sealed class StudentCourseMaterialDto
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string MaterialType { get; set; } = "file";
    public string? Description { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string StoragePathOrUrl { get; set; } = string.Empty;
}

public sealed class StudentCourseMaterialDetailDto
{
    public string Id { get; set; } = string.Empty;
    public string CourseId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string MaterialType { get; set; } = "lecture";
    public string? Description { get; set; }
    public string? ContentHtml { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class StudentCourseAssignmentDto
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTimeOffset DueDate { get; set; }
    public double MaxScore { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? SubmissionStatus { get; set; }
    public double? Score { get; set; }
    public string? Feedback { get; set; }
}

public sealed class StudentCourseExamDto
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public DateTimeOffset? OpenAt { get; set; }
    public DateTimeOffset? CloseAt { get; set; }
    public int DurationMinutes { get; set; }
    public bool ResultsPublished { get; set; }
}

public sealed class StudentCourseExamResultDto
{
    public string ExamId { get; set; } = string.Empty;
    public string ExamTitle { get; set; } = string.Empty;
    public int AttemptNumber { get; set; }
    public double Score { get; set; }
    public double MaxScore { get; set; }
    public DateTimeOffset CompletedAt { get; set; }
}
