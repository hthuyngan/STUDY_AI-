using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Models;

namespace StudyAI.Features.Teacher;

[ApiController]
[Route("api/v1/teacher/courses")]
[Authorize(Roles = "teacher")]
public class TeacherCoursesController(StudyAIDbContext db) : ControllerBase
{
    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "";

    [HttpGet]
    public async Task<IActionResult> ListMine(CancellationToken ct)
    {
        var items = await db.TeacherCourses.AsNoTracking()
            .Where(c => c.TeacherId == CurrentUserId)
            .OrderByDescending(c => c.UpdatedAt)
            .ToListAsync(ct);
        return Ok(new { items });
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] SaveCourseRequest req, CancellationToken ct)
    {
        var title = (req.Title ?? "").Trim();
        if (string.IsNullOrWhiteSpace(title) || title.Length > 200)
            return BadRequest(new { detail = "Tiêu đề khóa học không hợp lệ." });
        if (req.PriceVnd < 0)
            return BadRequest(new { detail = "Giá khóa học không được âm." });

        var now = DateTime.UtcNow;
        var course = new TeacherCourse
        {
            Id = $"crs_{Guid.NewGuid():N}",
            TeacherId = CurrentUserId,
            Title = title,
            Description = (req.Description ?? "").Trim(),
            Subject = (req.Subject ?? "").Trim(),
            Grade = (req.Grade ?? "").Trim(),
            PriceVnd = req.PriceVnd,
            Status = "draft",
            CreatedAt = now,
            UpdatedAt = now
        };
        db.TeacherCourses.Add(course);
        await db.SaveChangesAsync(ct);
        return StatusCode(201, course);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(string id, [FromBody] SaveCourseRequest req, CancellationToken ct)
    {
        var course = await db.TeacherCourses.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (course == null) return NotFound();
        if (course.TeacherId != CurrentUserId) return Forbid();
        if (course.Status is not ("draft" or "rejected"))
            return Conflict(new { detail = "Chỉ có thể chỉnh sửa khóa học ở trạng thái nháp hoặc bị từ chối." });

        var title = (req.Title ?? "").Trim();
        if (string.IsNullOrWhiteSpace(title) || title.Length > 200)
            return BadRequest(new { detail = "Tiêu đề khóa học không hợp lệ." });
        if (req.PriceVnd < 0)
            return BadRequest(new { detail = "Giá khóa học không được âm." });

        course.Title = title;
        course.Description = (req.Description ?? "").Trim();
        course.Subject = (req.Subject ?? "").Trim();
        course.Grade = (req.Grade ?? "").Trim();
        course.PriceVnd = req.PriceVnd;
        course.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return Ok(course);
    }

    [HttpPost("{id}/submit")]
    public async Task<IActionResult> Submit(string id, CancellationToken ct)
    {
        var course = await db.TeacherCourses.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (course == null) return NotFound();
        if (course.TeacherId != CurrentUserId) return Forbid();
        if (course.Status is not ("draft" or "rejected"))
            return Conflict(new { detail = "Chỉ có thể gửi duyệt khóa học ở trạng thái nháp hoặc bị từ chối." });

        course.Status = "pending";
        course.RejectionReason = null;
        course.SubmittedAt = DateTime.UtcNow;
        course.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return Ok(course);
    }

    public sealed record SaveCourseRequest(string Title, string? Description, string? Subject, string? Grade, decimal PriceVnd);
}

[ApiController]
[Route("api/v1/student/courses")]
[Authorize(Roles = "learner")]
public class StudentCoursesController(StudyAIDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> ListPublished(CancellationToken ct)
    {
        var items = await db.TeacherCourses.AsNoTracking()
            .Where(c => c.Status == "approved")
            .OrderByDescending(c => c.PublishedAt)
            .ToListAsync(ct);
        return Ok(new { items });
    }
}
