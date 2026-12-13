namespace StudyAI.Features.Teacher;

public interface ITeacherWorkspaceService
{
    Task<List<TeacherAssessmentSourceDto>> GetPublishedAssessmentSourcesAsync(CancellationToken ct = default);
    Task<List<TeacherAssessmentQuestionDto>> GetSourceAssessmentQuestionsAsync(string sourceAssessmentId, CancellationToken ct = default);
    Task<List<TeacherExamDto>> GetExamsAsync(string teacherUserId, bool isAdmin, string? classroomId = null, CancellationToken ct = default);
    Task<StudyAI.Common.Utilities.PagedResult<TeacherExamDto>> GetExamsPagedAsync(string teacherUserId, bool isAdmin, string? classroomId = null, string? status = null, string? search = null, int page = 1, int pageSize = 20, CancellationToken ct = default);
    Task<TeacherExamDetailDto> GetExamDetailAsync(string examId, string teacherUserId, bool isAdmin, CancellationToken ct = default);
    Task<TeacherExamDto> CreateExamAsync(CreateTeacherExamRequestDto req, string teacherUserId, bool isAdmin, CancellationToken ct = default);
    Task<TeacherExamDetailDto> UpdateExamAsync(string examId, UpdateTeacherExamRequestDto req, string teacherUserId, bool isAdmin, CancellationToken ct = default);
    Task<TeacherExamDto> UpdateExamStatusAsync(string examId, UpdateTeacherExamStatusRequestDto req, string teacherUserId, bool isAdmin, CancellationToken ct = default);
    Task<List<ClassroomMaterialDto>> GetMaterialsAsync(string teacherUserId, bool isAdmin, string? classroomId = null, CancellationToken ct = default, string? courseId = null);
    Task<StudyAI.Common.Utilities.PagedResult<ClassroomMaterialDto>> GetMaterialsPagedAsync(string teacherUserId, bool isAdmin, string? courseId = null, string? category = null, string? materialType = null, string? status = null, string? search = null, int page = 1, int pageSize = 20, CancellationToken ct = default);
    Task<ClassroomMaterialDetailDto> GetMaterialDetailAsync(string materialId, string userId, bool isAdmin, CancellationToken ct = default);
    Task<ClassroomMaterialDetailDto> CreateLectureAsync(UpsertLectureRequestDto req, string teacherUserId, bool isAdmin, CancellationToken ct = default);
    Task<ClassroomMaterialDetailDto> UpdateLectureAsync(string materialId, UpsertLectureRequestDto req, string teacherUserId, bool isAdmin, CancellationToken ct = default);
    Task<ClassroomMaterialDto> UpdateMaterialStatusAsync(string materialId, UpdateMaterialStatusRequestDto req, string teacherUserId, bool isAdmin, CancellationToken ct = default);
    Task<UploadedMediaDto> UploadMediaAsync(Microsoft.AspNetCore.Http.IFormFile file, string userId, CancellationToken ct = default);
    Task<(Stream Stream, string MimeType, string FileName)> GetMediaAsync(string mediaId, CancellationToken ct = default);
    Task<ClassroomMaterialDto> CreateMaterialAsync(CreateClassroomMaterialRequestDto req, string teacherUserId, bool isAdmin, CancellationToken ct = default);
    Task<ClassroomMaterialDto> UploadMaterialAsync(Microsoft.AspNetCore.Http.IFormFile file, string? classroomId, string title, string category, string teacherUserId, bool isAdmin, CancellationToken ct = default, string? courseId = null);
    Task<(Stream Stream, string MimeType, string FileName)> DownloadMaterialAsync(string materialId, string userId, bool isAdmin, CancellationToken ct = default);
    Task<ClassroomMaterialDto> RevokeMaterialAsync(string materialId, string teacherUserId, bool isAdmin, CancellationToken ct = default);
    Task<List<ClassroomAnnouncementDto>> GetAnnouncementsAsync(string teacherUserId, bool isAdmin, string? classroomId = null, CancellationToken ct = default, string? courseId = null);
    Task<ClassroomAnnouncementDto> CreateAnnouncementAsync(CreateClassroomAnnouncementRequestDto req, string teacherUserId, bool isAdmin, CancellationToken ct = default);
    Task<List<TeacherScheduleItemDto>> GetScheduleAsync(string teacherUserId, bool isAdmin, CancellationToken ct = default);
    Task<TeacherAiAssistantResponseDto> RunAiAssistantAsync(TeacherAiAssistantRequestDto req, string teacherUserId, bool isAdmin, CancellationToken ct = default);
}
