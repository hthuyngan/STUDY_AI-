using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace StudyAI.Features.Teacher;

[Authorize(Roles = "teacher,admin,learner")]
[ApiController]
public class TeacherAssignmentsController : ControllerBase
{
    private readonly ITeacherAssignmentsService _assignmentsService;

    public TeacherAssignmentsController(ITeacherAssignmentsService assignmentsService)
    {
        _assignmentsService = assignmentsService;
    }

    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? string.Empty;
    private string CurrentUserRole => User.FindFirstValue(ClaimTypes.Role) ?? "learner";

    [HttpGet("api/v1/assignments")]
    public async Task<IActionResult> ListAssignments(
        [FromQuery] string? classroomId = null,
        [FromQuery] string? courseId = null,
        [FromQuery] string? status = null,
        [FromQuery] string? search = null,
        [FromQuery] int? page = null,
        [FromQuery] int? pageSize = null,
        CancellationToken cancellationToken = default)
    {
        try
        {
            if (!string.IsNullOrWhiteSpace(classroomId) && !string.IsNullOrWhiteSpace(courseId))
                return BadRequest(new { code = "single_scope_required", detail = "Chỉ truyền một phạm vi khóa học." });
            var scopeId = courseId ?? classroomId;
            if (page.HasValue || pageSize.HasValue)
            {
                var paged = await _assignmentsService.ListAssignmentsPagedAsync(
                    CurrentUserId, CurrentUserRole, scopeId, status, search,
                    page ?? 1, pageSize ?? 20, cancellationToken);
                return Ok(paged);
            }

            var result = await _assignmentsService.ListAssignmentsAsync(CurrentUserId, CurrentUserRole, scopeId, cancellationToken);
            return Ok(result);
        }
        catch (UnauthorizedException) { return Unauthorized(); }
    }

    [HttpGet("api/v1/assignments/{id}")]
    public async Task<IActionResult> GetAssignment(string id, CancellationToken cancellationToken = default)
    {
        try
        {
            var result = await _assignmentsService.GetAssignmentAsync(CurrentUserId, CurrentUserRole, id, cancellationToken);
            return Ok(result);
        }
        catch (UnauthorizedException) { return Unauthorized(); }
        catch (CourseScopeRequiredException ex) { return StatusCode(StatusCodes.Status410Gone, new { code = "course_scope_required", detail = ex.Message }); }
        catch (NotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (ForbiddenException ex) { return StatusCode(StatusCodes.Status403Forbidden, new { message = ex.Message }); }
    }

    [HttpPut("api/v1/assignments/{id}")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<IActionResult> UpdateAssignment(string id, [FromBody] UpdateAssignmentRequestDto dto, CancellationToken cancellationToken = default)
    {
        try
        {
            var result = await _assignmentsService.UpdateAssignmentAsync(CurrentUserId, CurrentUserRole, id, dto, cancellationToken);
            return Ok(result);
        }
        catch (UnauthorizedException) { return Unauthorized(); }
        catch (CourseScopeRequiredException ex) { return StatusCode(StatusCodes.Status410Gone, new { code = "course_scope_required", detail = ex.Message }); }
        catch (NotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (ForbiddenException ex) { return StatusCode(StatusCodes.Status403Forbidden, new { message = ex.Message }); }
    }

    [HttpDelete("api/v1/assignments/{id}")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<IActionResult> DeleteAssignment(string id, CancellationToken cancellationToken = default)
    {
        try
        {
            var result = await _assignmentsService.DeleteAssignmentAsync(CurrentUserId, CurrentUserRole, id, cancellationToken);
            if (result.IsArchived)
            {
                return Ok(new { message = result.Message, archived = true });
            }
            return NoContent();
        }
        catch (UnauthorizedException) { return Unauthorized(); }
        catch (NotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (ForbiddenException ex) { return StatusCode(StatusCodes.Status403Forbidden, new { message = ex.Message }); }
    }

    [HttpGet("api/v1/classrooms/{id}/assignments")]
    public async Task<IActionResult> GetClassroomAssignments(string id, CancellationToken cancellationToken = default)
    {
        try
        {
            var result = await _assignmentsService.GetClassroomAssignmentsAsync(CurrentUserId, CurrentUserRole, id, cancellationToken);
            return Ok(result);
        }
        catch (UnauthorizedException) { return Unauthorized(); }
        catch (NotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (ForbiddenException ex) { return StatusCode(StatusCodes.Status403Forbidden, new { message = ex.Message }); }
    }

    [HttpPost("api/v1/classrooms/{id}/assignments")]
    [Authorize(Roles = "teacher,admin")]
    public Task<IActionResult> CreateClassroomAssignment(string id, [FromBody] CreateAssignmentRequestDto dto, CancellationToken cancellationToken = default)
    {
        return Task.FromResult<IActionResult>(StatusCode(StatusCodes.Status410Gone, new { code = "course_scope_required", detail = "Tạo bài tập trong một khóa học đã được duyệt." }));
    }

    [HttpPost("api/v1/teacher/courses/{id}/assignments")]
    [Authorize(Roles = "teacher,admin")]
    public async Task<IActionResult> CreateCourseAssignment(string id, [FromBody] CreateAssignmentRequestDto dto, CancellationToken cancellationToken = default)
    {
        try
        {
            var result = await _assignmentsService.CreateCourseAssignmentAsync(CurrentUserId, CurrentUserRole, id, dto, cancellationToken);
            return CreatedAtAction(nameof(GetAssignment), new { id = result.Id }, result);
        }
        catch (UnauthorizedException) { return Unauthorized(); }
        catch (NotFoundException ex) { return NotFound(new { message = ex.Message }); }
        catch (ForbiddenException ex) { return StatusCode(StatusCodes.Status403Forbidden, new { message = ex.Message }); }
        catch (ValidationException ex) { return BadRequest(new { message = ex.Message }); }
    }
}
