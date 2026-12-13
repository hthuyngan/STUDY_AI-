using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyAI.Models;
using StudyAI.Features.Payments;

namespace StudyAI.Features.Teacher;

[ApiController]
[Route("api/v1/teacher/courses")]
[Authorize(Roles = "teacher")]
public class TeacherCoursesController(ITeacherCoursesService courses, CourseFinanceService finance, StudyAI.Data.IApplicationDbContext db) : ControllerBase
{
    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "";

    [HttpGet]
    public async Task<IActionResult> ListMine(CancellationToken ct) => Ok(new { items = await courses.ListMineAsync(CurrentUserId, ct) });

    [HttpGet("summary")]
    public async Task<IActionResult> Summaries(CancellationToken ct)
    {
        var items = await db.TeacherCourses.AsNoTracking().Where(course => course.TeacherId == CurrentUserId)
            .OrderByDescending(course => course.UpdatedAt)
            .Select(course => new TeacherCourseSummaryDto(
                course.Id, course.Title, course.Status,
                db.CourseEnrollments.Count(enrollment => enrollment.CourseId == course.Id && (enrollment.Status == "active" || enrollment.Status == "settled")),
                db.Assignments.Count(assignment => assignment.CourseId == course.Id && assignment.Status == "active"),
                course.StartDate, course.EndDate))
            .ToListAsync(ct);
        return Ok(new { items });
    }

    [HttpGet("{id}/analytics")]
    public async Task<IActionResult> Analytics(string id, CancellationToken ct)
    {
        var course = await db.TeacherCourses.AsNoTracking().Where(item => item.Id == id && item.TeacherId == CurrentUserId)
            .Select(item => new { item.Id, item.Title, item.Status }).SingleOrDefaultAsync(ct);
        if (course is null) return NotFound();
        var enrollments = db.CourseEnrollments.AsNoTracking().Where(item => item.CourseId == id && (item.Status == "active" || item.Status == "settled"));
        var activeAssignments = db.Assignments.AsNoTracking().Where(item => item.CourseId == id && item.Status == "active");
        var graded = db.AssignmentSubmissions.AsNoTracking().Where(item => item.Assignment != null && item.Assignment.CourseId == id && item.Status == "graded" && item.Score.HasValue);
        return Ok(new
        {
            courseId = course.Id, course.Title, course.Status,
            enrolledStudents = await enrollments.CountAsync(ct),
            activeAssignments = await activeAssignments.CountAsync(ct),
            assignmentsWithSubmissions = await activeAssignments.CountAsync(item => item.Submissions.Any(submission => submission.Status != "draft"), ct),
            submissionsAwaitingGrade = await db.AssignmentSubmissions.CountAsync(item => item.Assignment != null && item.Assignment.CourseId == id && item.Status == "submitted", ct),
            gradedSubmissions = await graded.CountAsync(ct),
            averagePublishedScore = await graded.AverageAsync(item => (double?)item.Score, ct),
            publishedExams = await db.TeacherExams.CountAsync(item => item.CourseId == id && item.Status == "published", ct)
        });
    }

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

    [HttpGet("{id}/enrollments")]
    public async Task<IActionResult> Enrollments(string id, CancellationToken ct)
    {
        try { return Ok(new { items = await finance.ListForTeacherAsync(CurrentUserId, id, ct) }); }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }

    [HttpPost("{id}/complete")]
    public async Task<IActionResult> Complete(string id, CancellationToken ct) => await MapFinance(async () => { await finance.CompleteCourseAsync(CurrentUserId, id, ct); return Ok(new { status = "completed" }); });

    [HttpPost("{id}/cancel")]
    public async Task<IActionResult> Cancel(string id, CancellationToken ct) => await MapFinance(async () => { await finance.CancelCourseAsync(CurrentUserId, id, ct); return Ok(new { status = "cancelled" }); });

    private async Task<IActionResult> MapFinance(Func<Task<IActionResult>> action)
    {
        try { return await action(); }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }

    private IActionResult Map(CourseWorkflowResult<TeacherCourse> result) => result.Status switch
    {
        CourseWorkflowStatus.Success => Ok(result.Value),
        CourseWorkflowStatus.NotFound => NotFound(),
        CourseWorkflowStatus.Forbidden => Forbid(),
        CourseWorkflowStatus.Invalid => BadRequest(new { detail = result.Detail }),
        _ => Conflict(new { detail = result.Detail })
    };
}

public sealed record TeacherCourseSummaryDto(string Id, string Title, string Status, int StudentCount, int ActiveAssignmentsCount, DateTimeOffset? StartDate, DateTimeOffset? EndDate);

[ApiController]
[Route("api/v1/student/courses")]
[Authorize(Roles = "learner")]
public class StudentCoursesController(ITeacherCoursesService courses, CourseFinanceService finance, ITeacherSubmissionsService submissions, IStudentWorkspaceService workspace) : ControllerBase
{
    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "";
    [HttpGet]
    public async Task<IActionResult> ListPublished(CancellationToken ct) => Ok(new { items = await courses.ListPublishedAsync(ct) });

    [HttpGet("enrolled")]
    public async Task<IActionResult> ListEnrolled(CancellationToken ct) => Ok(new { items = await finance.ListEnrolledForStudentAsync(CurrentUserId, ct) });

    [HttpGet("{id}/grades")]
    public async Task<IActionResult> MyGrades(string id, CancellationToken ct)
    {
        try { return Ok(new { items = await submissions.GetMyCourseGradesAsync(CurrentUserId, id, ct) }); }
        catch (NotFoundException) { return NotFound(new { detail = "Không tìm thấy khóa học hoặc bạn chưa đăng ký." }); }
    }

    [HttpGet("{id}/workspace")]
    public async Task<IActionResult> Workspace(string id, CancellationToken ct)
    {
        try { return Ok(await workspace.GetCourseWorkspaceAsync(CurrentUserId, id, ct)); }
        catch (NotFoundException) { return NotFound(new { detail = "Không tìm thấy khóa học hoặc bạn chưa đăng ký." }); }
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetPublished(string id, CancellationToken ct)
    {
        var course = await courses.GetPublishedByIdAsync(id, ct);
        return course is null ? NotFound(new { message = "Không tìm thấy khóa học đã phê duyệt." }) : Ok(course);
    }

    [HttpPost("{id}/enroll")]
    public async Task<IActionResult> Enroll(string id, CancellationToken ct)
    {
        try { return Ok(await finance.EnrollAsync(CurrentUserId, id, ct)); }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return Conflict(new { detail = ex.Message }); }
    }
}
