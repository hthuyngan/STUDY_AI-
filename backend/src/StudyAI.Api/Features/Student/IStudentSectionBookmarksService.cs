namespace StudyAI.Features.Student;

public interface IStudentSectionBookmarksService
{
    Task<List<SectionBookmarkDto>> GetBookmarksAsync(string userId, string? lessonId = null, string? subjectId = null, string? search = null, CancellationToken ct = default);
    Task<ToggleBookmarkResponseDto> ToggleBookmarkAsync(string userId, ToggleBookmarkRequestDto dto, CancellationToken ct = default);
    Task<bool> RemoveBookmarkAsync(string userId, string bookmarkIdOrLessonId, string? sectionId = null, CancellationToken ct = default);
    Task<bool> IsSectionBookmarkedAsync(string userId, string lessonId, string sectionId, CancellationToken ct = default);
}

