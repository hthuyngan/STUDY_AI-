using System.Security.Claims;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace StudyAI.Features.Content;

[ApiController]
[Route("api/v1/content/assessments")]
[Authorize(Policy = "ContentAuthor")]
public class ContentAssessmentsController : ControllerBase
{
    private readonly IContentAssessmentsService _assessmentsService;

    public ContentAssessmentsController(IContentAssessmentsService assessmentsService)
    {
        _assessmentsService = assessmentsService;
    }

    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "staff";

    private bool IsAdminOrContentAdmin => User.IsInRole("admin") || User.IsInRole("content_admin");
    private bool IsContentStaffOrAdmin => IsAdminOrContentAdmin || User.IsInRole("content");

    [HttpGet]
    public async Task<IActionResult> ListAssessments(
        [FromQuery] string? lessonId = null,
        [FromQuery] string? status = null,
        [FromQuery] string? search = null,
        [FromQuery] string? assessmentPurpose = null,
        [FromQuery] string? templateScope = null,
        [FromQuery] string? chapterId = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken ct = default)
    {
        var result = await _assessmentsService.ListAssessmentsAsync(
            lessonId, status, search, assessmentPurpose, templateScope, chapterId, page, pageSize, ct);
        return Ok(result);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetAssessmentDetail(string id, CancellationToken ct = default)
    {
        if (!IsContentStaffOrAdmin)
            return StatusCode(StatusCodes.Status403Forbidden, new { detail = "Chỉ Content staff hoặc quản trị viên được quản lý bài đánh giá." });

        var result = await _assessmentsService.GetAssessmentDetailAsync(id, ct);
        return Ok(result);
    }

    [HttpGet("{id}/readiness")]
    public async Task<IActionResult> GetAssessmentReadiness(string id, CancellationToken ct = default)
    {
        if (!IsContentStaffOrAdmin)
            return StatusCode(StatusCodes.Status403Forbidden, new { detail = "Chỉ Content staff hoặc quản trị viên được kiểm tra điều kiện xuất bản." });

        return Ok(await _assessmentsService.GetAssessmentReadinessAsync(id, ct));
    }

    [HttpPost]
    public async Task<IActionResult> CreateAssessment([FromBody] CreateAssessmentRequestDto req, CancellationToken ct = default)
    {
        if (!IsContentStaffOrAdmin)
            return StatusCode(StatusCodes.Status403Forbidden, new { detail = "Chỉ Content staff hoặc quản trị viên được tạo bài đánh giá." });

        var result = await _assessmentsService.CreateAssessmentAsync(req, CurrentUserId, ct);
        return StatusCode(201, result);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateAssessment(string id, [FromBody] UpdateAssessmentRequestDto req, CancellationToken ct = default)
    {
        if (!IsContentStaffOrAdmin)
            return StatusCode(StatusCodes.Status403Forbidden, new { detail = "Chỉ Content staff hoặc quản trị viên được cập nhật bài đánh giá." });

        var result = await _assessmentsService.UpdateAssessmentAsync(id, req, CurrentUserId, ct);
        return Ok(result);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteAssessment(string id, CancellationToken ct = default)
    {
        if (!IsContentStaffOrAdmin)
            return StatusCode(StatusCodes.Status403Forbidden, new { detail = "Chỉ Content staff hoặc quản trị viên được xóa/lưu trữ đề." });

        var res = await _assessmentsService.DeleteAssessmentAsync(id, CurrentUserId, ct);
        return Ok(new { success = true, archived = res.IsArchived, detail = res.Detail });
    }

    [HttpPut("{id}/status")]
    public async Task<IActionResult> UpdateAssessmentStatus(string id, [FromBody] JsonObject body, CancellationToken ct = default)
    {
        if (!IsContentStaffOrAdmin)
            return StatusCode(StatusCodes.Status403Forbidden, new { detail = "Chỉ Content staff hoặc quản trị viên được đổi trạng thái bài đánh giá." });

        var result = await _assessmentsService.UpdateAssessmentStatusAsync(id, body, CurrentUserId, ct);
        return Ok(result);
    }

    [HttpPost("{id}/questions")]
    public async Task<IActionResult> AddAssessmentQuestion(string id, [FromBody] AddAssessmentQuestionRequestDto req, CancellationToken ct = default)
    {
        if (!IsContentStaffOrAdmin)
            return StatusCode(StatusCodes.Status403Forbidden, new { detail = "Chỉ Content staff hoặc quản trị viên được thêm câu hỏi." });

        var result = await _assessmentsService.AddAssessmentQuestionAsync(id, req, CurrentUserId, ct);
        return StatusCode(201, result);
    }

    [HttpPut("{id}/questions")]
    public async Task<IActionResult> ComposeAssessmentQuestions(string id, [FromBody] ComposeAssessmentQuestionsRequestDto req, CancellationToken ct = default)
    {
        if (!IsContentStaffOrAdmin)
            return StatusCode(StatusCodes.Status403Forbidden, new { detail = "Chỉ Content staff hoặc quản trị viên được cấu hình câu hỏi bài đánh giá." });

        var result = await _assessmentsService.ComposeAssessmentQuestionsAsync(id, req, CurrentUserId, ct);
        return Ok(result);
    }
}
