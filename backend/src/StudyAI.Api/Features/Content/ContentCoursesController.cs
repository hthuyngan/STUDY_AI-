using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyAI.Features.Teacher;

namespace StudyAI.Features.Content;

[ApiController]
[Route("api/v1/content/courses")]
[Authorize(Roles = "content")]
public class ContentCoursesController(ITeacherCoursesService courses, StudyAI.Data.IApplicationDbContext db) : ControllerBase
{
    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "";

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] string? status = null, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        page = Math.Max(1, page); pageSize = Math.Clamp(pageSize, 1, 100);
        var result = await courses.ListForAdminAsync(status, page, pageSize, ct);
        var teachers = await db.Users.AsNoTracking().Where(user => result.Items.Select(course => course.TeacherId).Contains(user.Id))
            .ToDictionaryAsync(user => user.Id, user => user.DisplayName ?? "Giáo viên", ct);
        var items = result.Items.Select(course => new
        {
            course.Id, course.TeacherId, teacherName = teachers.GetValueOrDefault(course.TeacherId, "Giáo viên"),
            course.Title, course.Description, course.Subject, course.Grade, course.PriceVnd, course.Status,
            course.RejectionReason, course.SubmittedAt, course.ReviewedAt, course.ReviewedBy, course.PublishedAt, course.CreatedAt, course.UpdatedAt
        });
        return Ok(new { items, totalCount = result.TotalCount, page, pageSize });
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> Detail(string id, CancellationToken ct) => Map(await courses.GetAdminDetailAsync(id, ct));

    [HttpPost("{id}/approve")]
    public async Task<IActionResult> Approve(string id, CancellationToken ct) => Map(await courses.ApproveAsync(CurrentUserId, id, ct));

    [HttpPost("{id}/reject")]
    public async Task<IActionResult> Reject(string id, [FromBody] RejectCourseRequest req, CancellationToken ct)
    {
        var reason = (req.Reason ?? "").Trim();
        if (string.IsNullOrWhiteSpace(reason) || reason.Length > 1000)
            return BadRequest(new { detail = "Lý do từ chối không được để trống và tối đa 1000 ký tự." });
        return Map(await courses.RejectAsync(CurrentUserId, id, reason, ct));
    }

    private IActionResult Map<T>(CourseWorkflowResult<T> result) => result.Status switch
    {
        CourseWorkflowStatus.Success when result.Value is AdminCourseDetail detail => Ok(new { course = detail.Course, teacher = detail.Teacher, enrolledCount = detail.EnrolledCount }),
        CourseWorkflowStatus.Success => Ok(result.Value),
        CourseWorkflowStatus.NotFound => NotFound(),
        CourseWorkflowStatus.Forbidden => Forbid(),
        _ => Conflict(new { detail = result.Detail })
    };
}
