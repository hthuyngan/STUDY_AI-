using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace StudyAI.Features.Teacher;

[Authorize]
[ApiController]
[Route("api/v1/classrooms/{id}")]
public class TeacherStudentsController : ControllerBase
{
    private readonly ITeacherStudentsService _studentsService;

    public TeacherStudentsController(ITeacherStudentsService studentsService)
    {
        _studentsService = studentsService;
    }

    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? string.Empty;
    private string CurrentUserRole => User.FindFirstValue(ClaimTypes.Role) ?? "learner";

    [HttpGet("students")]
    public async Task<IActionResult> GetClassroomStudents(string id, CancellationToken cancellationToken = default)
    {
        try
        {
            var result = await _studentsService.GetClassroomStudentsAsync(CurrentUserId, CurrentUserRole, id, cancellationToken);
            return Ok(result);
        }
        catch (UnauthorizedException) { return Unauthorized(); }
        catch (NotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (ForbiddenException ex) { return StatusCode(StatusCodes.Status403Forbidden, new { message = ex.Message }); }
    }

    [HttpPost("students")]
    [Authorize(Roles = "teacher,admin")]
    public Task<IActionResult> EnrollStudent(string id, [FromBody] EnrollStudentRequestDto dto, CancellationToken cancellationToken = default)
    {
        return Task.FromResult<IActionResult>(StatusCode(StatusCodes.Status410Gone, new { code = "course_enrollment_required", detail = "Học sinh đăng ký khóa học trực tiếp; không thể thêm vào lớp độc lập." }));
    }

    [HttpDelete("students/{studentId}")]
    [Authorize(Roles = "teacher,admin")]
    public Task<IActionResult> RemoveStudent(string id, string studentId, CancellationToken cancellationToken = default)
    {
        return Task.FromResult<IActionResult>(StatusCode(StatusCodes.Status410Gone, new { code = "course_enrollment_required", detail = "Trạng thái đăng ký thuộc về hồ sơ khóa học." }));
    }

    [HttpPost("transfer-student")]
    [Authorize(Roles = "teacher,admin")]
    public Task<IActionResult> TransferStudent(string id, [FromBody] TransferStudentRequestDto dto, CancellationToken cancellationToken = default)
    {
        return Task.FromResult<IActionResult>(StatusCode(StatusCodes.Status410Gone, new { code = "course_enrollment_required", detail = "Chuyển học sinh giữa các lớp độc lập đã ngừng hoạt động." }));
    }
}
