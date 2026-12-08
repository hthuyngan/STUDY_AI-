using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StudyAI.Models;

namespace StudyAI.Features.Teacher;

[ApiController]
[Route("api/v1/teacher/courses")]
[Authorize(Roles = "teacher")]
public class TeacherCoursesController(ITeacherCoursesService courses) : ControllerBase
{
    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "";

    [HttpGet]
    public async Task<IActionResult> ListMine(CancellationToken ct) => Ok(new { items = await courses.ListMineAsync(CurrentUserId, ct) });

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] SaveCourseRequest req, CancellationToken ct)
    {
        var result = await courses.CreateAsync(CurrentUserId, req, ct);
        return result.Status switch
        {
            CourseWorkflowStatus.Success => StatusCode(201, result.Value),
            _ => BadRequest(new { detail = result.Detail })
        };
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(string id, [FromBody] SaveCourseRequest req, CancellationToken ct) =>
        Map(await courses.UpdateAsync(CurrentUserId, id, req, ct));

    [HttpPost("{id}/submit")]
    public async Task<IActionResult> Submit(string id, CancellationToken ct) =>
        Map(await courses.SubmitAsync(CurrentUserId, id, ct));

    private IActionResult Map(CourseWorkflowResult<TeacherCourse> result) => result.Status switch
    {
        CourseWorkflowStatus.Success => Ok(result.Value),
        CourseWorkflowStatus.NotFound => NotFound(),
        CourseWorkflowStatus.Forbidden => Forbid(),
        CourseWorkflowStatus.Invalid => BadRequest(new { detail = result.Detail }),
        _ => Conflict(new { detail = result.Detail })
    };
}

[ApiController]
[Route("api/v1/student/courses")]
[Authorize(Roles = "learner")]
public class StudentCoursesController(ITeacherCoursesService courses) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> ListPublished(CancellationToken ct) => Ok(new { items = await courses.ListPublishedAsync(ct) });

    [HttpGet("{id}")]
    public async Task<IActionResult> GetPublished(string id, CancellationToken ct)
    {
        var course = await courses.GetPublishedByIdAsync(id, ct);
        return course is null ? NotFound(new { message = "Không tìm thấy khóa học đã phê duyệt." }) : Ok(course);
    }
}
