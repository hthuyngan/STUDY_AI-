namespace StudyAI.Features.Student;

public interface IStudentWorkspaceService
{
    Task<List<StudentMistakeItemDto>> GetMistakesAsync(string userId, CancellationToken ct = default);
    Task ResolveMistakeAsync(string userId, int responseId, CancellationToken ct = default);
    Task<List<LearnerClassroomSummaryDto>> GetMyClassroomsAsync(string userId, CancellationToken ct = default);
    Task<StudentCourseWorkspaceDto> GetCourseWorkspaceAsync(string userId, string courseId, CancellationToken ct = default);
    Task<StudentCourseMaterialDetailDto> GetCourseMaterialDetailAsync(string userId, string courseId, string materialId, CancellationToken ct = default);
    Task<(Stream Stream, string MimeType, string FileName)> DownloadCourseMaterialAsync(string userId, string courseId, string materialId, CancellationToken ct = default);
}
