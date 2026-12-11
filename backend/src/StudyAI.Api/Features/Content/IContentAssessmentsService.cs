using System.Text.Json.Nodes;

namespace StudyAI.Features.Content;

public record DeleteAssessmentResultDto(bool IsArchived, string Detail);

public interface IContentAssessmentsService
{
    Task<StudyAI.Common.Utilities.PagedResult<ContentAssessmentItemDto>> ListAssessmentsAsync(
        string? lessonId = null,
        string? status = null,
        string? search = null,
        string? assessmentPurpose = null,
        string? templateScope = null,
        string? chapterId = null,
        int page = 1,
        int pageSize = 20,
        CancellationToken ct = default);

    Task<ContentAssessmentItemDto> GetAssessmentDetailAsync(string id, CancellationToken ct = default);
    Task<AssessmentReadinessDto> GetAssessmentReadinessAsync(string id, CancellationToken ct = default);
    Task<ContentAssessmentItemDto> CreateAssessmentAsync(CreateAssessmentRequestDto req, string currentUserId, CancellationToken ct = default);
    Task<ContentAssessmentItemDto> UpdateAssessmentAsync(string id, UpdateAssessmentRequestDto req, string currentUserId, CancellationToken ct = default);
    Task<DeleteAssessmentResultDto> DeleteAssessmentAsync(string id, string currentUserId, CancellationToken ct = default);
    Task<ContentAssessmentItemDto> UpdateAssessmentStatusAsync(string id, JsonObject body, string currentUserId, CancellationToken ct = default);
    Task<ContentAssessmentItemDto> AddAssessmentQuestionAsync(string id, AddAssessmentQuestionRequestDto req, string currentUserId, CancellationToken ct = default);
    Task<ContentAssessmentItemDto> ComposeAssessmentQuestionsAsync(string id, ComposeAssessmentQuestionsRequestDto req, string currentUserId, CancellationToken ct = default);
}
