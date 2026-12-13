using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace StudyAI.Features.Teacher;

[ApiController]
[Route("api/v1/teacher/workspace")]
[Authorize]
public class TeacherWorkspaceController : ControllerBase
{
    private readonly ITeacherWorkspaceService _service;

    public TeacherWorkspaceController(ITeacherWorkspaceService service)
    {
        _service = service;
    }

    private string CurrentUserId =>
        User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? string.Empty;

    private bool IsAdmin => User.IsInRole("admin");

    [HttpGet("assessment-sources")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<ActionResult<List<TeacherAssessmentSourceDto>>> GetPublishedAssessmentSources(CancellationToken ct = default)
        => Ok(await _service.GetPublishedAssessmentSourcesAsync(ct));

    [HttpGet("assessment-sources/{sourceAssessmentId}/questions")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<ActionResult<List<TeacherAssessmentQuestionDto>>> GetSourceAssessmentQuestions(string sourceAssessmentId, CancellationToken ct = default)
        => Ok(await _service.GetSourceAssessmentQuestionsAsync(sourceAssessmentId, ct));

    [HttpGet("exams")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<IActionResult> GetExams(
        [FromQuery] string? classroomId = null,
        [FromQuery] string? courseId = null,
        [FromQuery] string? status = null,
        [FromQuery] string? search = null,
        [FromQuery] int? page = null,
        [FromQuery] int? pageSize = null,
        CancellationToken ct = default)
    {
        if (!string.IsNullOrWhiteSpace(classroomId) && !string.IsNullOrWhiteSpace(courseId))
            return BadRequest(new { code = "single_scope_required", detail = "Chỉ truyền một phạm vi khóa học." });
        var scopeId = courseId ?? classroomId;
        if (page.HasValue || pageSize.HasValue)
        {
            return Ok(await _service.GetExamsPagedAsync(CurrentUserId, IsAdmin, scopeId, status, search, page ?? 1, pageSize ?? 20, ct));
        }
        return Ok(await _service.GetExamsAsync(CurrentUserId, IsAdmin, scopeId, ct));
    }

    [HttpGet("exams/{examId}")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<ActionResult<TeacherExamDetailDto>> GetExamDetail(string examId, CancellationToken ct = default)
        => Ok(await _service.GetExamDetailAsync(examId, CurrentUserId, IsAdmin, ct));

    [HttpPost("exams")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<ActionResult<TeacherExamDto>> CreateExam([FromBody] CreateTeacherExamRequestDto req, CancellationToken ct)
    {
        var created = await _service.CreateExamAsync(req, CurrentUserId, IsAdmin, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("exams/{examId}")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<ActionResult<TeacherExamDetailDto>> UpdateExam(string examId, [FromBody] UpdateTeacherExamRequestDto req, CancellationToken ct)
        => Ok(await _service.UpdateExamAsync(examId, req, CurrentUserId, IsAdmin, ct));

    [HttpPatch("exams/{examId}/status")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<ActionResult<TeacherExamDto>> UpdateExamStatus(string examId, [FromBody] UpdateTeacherExamStatusRequestDto req, CancellationToken ct)
        => Ok(await _service.UpdateExamStatusAsync(examId, req, CurrentUserId, IsAdmin, ct));

    [HttpGet("materials")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<IActionResult> GetMaterials(
        [FromQuery] string? classroomId = null,
        [FromQuery] string? courseId = null,
        [FromQuery] string? category = null,
        [FromQuery] string? materialType = null,
        [FromQuery] string? status = null,
        [FromQuery] string? search = null,
        [FromQuery] int? page = null,
        [FromQuery] int? pageSize = null,
        CancellationToken ct = default)
    {
        if (!string.IsNullOrWhiteSpace(classroomId) && !string.IsNullOrWhiteSpace(courseId))
            return BadRequest(new { code = "single_scope_required", detail = "Chỉ truyền một phạm vi khóa học." });
        if (page.HasValue || pageSize.HasValue || !string.IsNullOrWhiteSpace(category) || !string.IsNullOrWhiteSpace(materialType) || !string.IsNullOrWhiteSpace(status) || !string.IsNullOrWhiteSpace(search))
            return Ok(await _service.GetMaterialsPagedAsync(CurrentUserId, IsAdmin, courseId ?? classroomId, category, materialType, status, search, page ?? 1, pageSize ?? 20, ct));
        return Ok(await _service.GetMaterialsAsync(CurrentUserId, IsAdmin, classroomId, ct, courseId));
    }

    [HttpGet("materials/{materialId}")]
    [Authorize(Roles = "teacher,admin,learner")]
    public async Task<ActionResult<ClassroomMaterialDetailDto>> GetMaterialDetail(string materialId, CancellationToken ct = default)
        => Ok(await _service.GetMaterialDetailAsync(materialId, CurrentUserId, IsAdmin, ct));

    [HttpPost("lectures")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<ActionResult<ClassroomMaterialDetailDto>> CreateLecture([FromBody] UpsertLectureRequestDto req, CancellationToken ct)
    {
        var created = await _service.CreateLectureAsync(req, CurrentUserId, IsAdmin, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("lectures/{materialId}")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<ActionResult<ClassroomMaterialDetailDto>> UpdateLecture(string materialId, [FromBody] UpsertLectureRequestDto req, CancellationToken ct)
        => Ok(await _service.UpdateLectureAsync(materialId, req, CurrentUserId, IsAdmin, ct));

    [HttpPatch("materials/{materialId}/status")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<ActionResult<ClassroomMaterialDto>> UpdateMaterialStatus(string materialId, [FromBody] UpdateMaterialStatusRequestDto req, CancellationToken ct)
        => Ok(await _service.UpdateMaterialStatusAsync(materialId, req, CurrentUserId, IsAdmin, ct));

    [HttpPost("uploads/image")]
    [Authorize(Roles = "teacher,admin,learner")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(11 * 1024 * 1024)]
    public async Task<ActionResult<UploadedMediaDto>> UploadMedia([FromForm] IFormFile file, CancellationToken ct = default)
    {
        var uploaded = await _service.UploadMediaAsync(file, CurrentUserId, ct);
        return StatusCode(StatusCodes.Status201Created, uploaded);
    }

    [HttpGet("uploads/{mediaId}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetMedia(string mediaId, CancellationToken ct = default)
    {
        var (stream, mimeType, fileName) = await _service.GetMediaAsync(mediaId, ct);
        return File(stream, mimeType);
    }

    [HttpPost("materials")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<ActionResult<ClassroomMaterialDto>> CreateMaterial([FromBody] CreateClassroomMaterialRequestDto req, CancellationToken ct)
    {
        var created = await _service.CreateMaterialAsync(req, CurrentUserId, IsAdmin, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPost("materials/upload")]
    [Authorize(Roles = "teacher,admin")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(16 * 1024 * 1024)]
    public async Task<ActionResult<ClassroomMaterialDto>> UploadMaterial(
        [FromForm] IFormFile file,
        [FromForm] string? classroomId,
        [FromForm] string title,
        [FromForm] string? category = "lecture_note",
        [FromForm] string? courseId = null,
        CancellationToken ct = default)
    {
        var created = await _service.UploadMaterialAsync(file, classroomId, title, category ?? "lecture_note", CurrentUserId, IsAdmin, ct, courseId);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpGet("materials/{materialId}/download")]
    [Authorize(Roles = "teacher,admin,learner")]
    public async Task<IActionResult> DownloadMaterial(string materialId, CancellationToken ct = default)
    {
        var (stream, mimeType, fileName) = await _service.DownloadMaterialAsync(materialId, CurrentUserId, IsAdmin, ct);
        return File(stream, mimeType, fileName);
    }

    [HttpDelete("materials/{materialId}")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<ActionResult<ClassroomMaterialDto>> RevokeMaterial(string materialId, CancellationToken ct)
        => Ok(await _service.RevokeMaterialAsync(materialId, CurrentUserId, IsAdmin, ct));

    [HttpGet("announcements")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<ActionResult<List<ClassroomAnnouncementDto>>> GetAnnouncements([FromQuery] string? classroomId = null, [FromQuery] string? courseId = null, CancellationToken ct = default)
    {
        if (!string.IsNullOrWhiteSpace(classroomId) && !string.IsNullOrWhiteSpace(courseId))
            return BadRequest(new { code = "single_scope_required", detail = "Chỉ truyền một phạm vi khóa học." });
        return Ok(await _service.GetAnnouncementsAsync(CurrentUserId, IsAdmin, classroomId, ct, courseId));
    }

    [HttpPost("announcements")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<ActionResult<ClassroomAnnouncementDto>> CreateAnnouncement([FromBody] CreateClassroomAnnouncementRequestDto req, CancellationToken ct)
    {
        var created = await _service.CreateAnnouncementAsync(req, CurrentUserId, IsAdmin, ct);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpGet("schedule")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<ActionResult<List<TeacherScheduleItemDto>>> GetSchedule(CancellationToken ct)
        => Ok(await _service.GetScheduleAsync(CurrentUserId, IsAdmin, ct));

    [HttpPost("ai-assistant")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<ActionResult<TeacherAiAssistantResponseDto>> RunAiAssistant([FromBody] TeacherAiAssistantRequestDto req, CancellationToken ct)
        => Ok(await _service.RunAiAssistantAsync(req, CurrentUserId, IsAdmin, ct));
}
