using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace StudyAI.Features.Student;

[ApiController]
[Route("api/v1/learner/workspace")]
[Authorize(Roles = "learner,admin")]
public class StudentWorkspaceController : ControllerBase
{
    private readonly IStudentWorkspaceService _service;

    public StudentWorkspaceController(IStudentWorkspaceService service)
    {
        _service = service;
    }

    private string RequireUserId()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrWhiteSpace(userId))
            throw new UnauthorizedException();
        return userId;
    }

    [HttpGet("mistakes")]
    public async Task<ActionResult<List<StudentMistakeItemDto>>> GetMistakes(CancellationToken ct)
        => Ok(await _service.GetMistakesAsync(RequireUserId(), ct));

    [HttpPatch("mistakes/{responseId}/resolve")]
    public async Task<IActionResult> ResolveMistake(string responseId, CancellationToken ct)
    {
        if (!int.TryParse(responseId, out var id))
            throw new ValidationException("ResponseId", "Mã câu sai không hợp lệ.");
        await _service.ResolveMistakeAsync(RequireUserId(), id, ct);
        return NoContent();
    }

    [HttpGet("classrooms")]
    public async Task<ActionResult<List<LearnerClassroomSummaryDto>>> GetMyClassrooms(CancellationToken ct)
        => Ok(await _service.GetMyClassroomsAsync(RequireUserId(), ct));

    [HttpGet("courses/{courseId}")]
    [Authorize(Roles = "learner")]
    public async Task<ActionResult<StudentCourseWorkspaceDto>> GetCourseWorkspace(string courseId, CancellationToken ct)
        => Ok(await _service.GetCourseWorkspaceAsync(RequireUserId(), courseId, ct));

    [HttpGet("courses/{courseId}/materials/{materialId}")]
    [Authorize(Roles = "learner")]
    public async Task<ActionResult<StudentCourseMaterialDetailDto>> GetCourseMaterialDetail(string courseId, string materialId, CancellationToken ct)
        => Ok(await _service.GetCourseMaterialDetailAsync(RequireUserId(), courseId, materialId, ct));

    [HttpGet("courses/{courseId}/materials/{materialId}/download")]
    [Authorize(Roles = "learner")]
    public async Task<IActionResult> DownloadCourseMaterial(string courseId, string materialId, CancellationToken ct)
    {
        var (stream, mimeType, fileName) = await _service.DownloadCourseMaterialAsync(RequireUserId(), courseId, materialId, ct);
        return File(stream, mimeType, fileName);
    }

    [HttpPost("classrooms/join")]
    public ActionResult JoinClassroom()
        => StatusCode(StatusCodes.Status410Gone, new { detail = "Tính năng tham gia bằng mã lớp đã ngừng hoạt động. Vui lòng đăng ký trực tiếp tại mục Khóa học." });
}
