using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyAI.Data;

namespace StudyAI.Features.Admin;

[ApiController]
[Route("api/v1/admin/courses")]
[Authorize(Policy = "AdminOnly")]
public class AdminCoursesController(StudyAIDbContext db, IAuditWriter auditWriter) : ControllerBase
{
    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? "";

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] string? status = null, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = db.TeacherCourses.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status))
        {
            var s = status.Trim().ToLowerInvariant();
            query = query.Where(c => c.Status == s);
        }

        var totalCount = await query.CountAsync(ct);
        var items = await query
            .OrderByDescending(c => c.SubmittedAt ?? c.UpdatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return Ok(new { items, totalCount, page, pageSize });
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> Detail(string id, CancellationToken ct)
    {
        var course = await db.TeacherCourses.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id, ct);
        if (course == null) return NotFound();

        var teacher = await db.Users.AsNoTracking()
            .Where(u => u.Id == course.TeacherId)
            .Select(u => new { u.Id, u.DisplayName, u.Email })
            .FirstOrDefaultAsync(ct);

        return Ok(new { course, teacher });
    }

    [HttpPost("{id}/approve")]
    public async Task<IActionResult> Approve(string id, CancellationToken ct)
    {
        var course = await db.TeacherCourses.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (course == null) return NotFound();
        if (course.TeacherId == CurrentUserId)
            return Forbid();
        if (course.Status != "pending")
            return Conflict(new { detail = "Chỉ có thể phê duyệt khóa học đang chờ duyệt." });

        var now = DateTime.UtcNow;
        course.Status = "approved";
        course.RejectionReason = null;
        course.ReviewedBy = CurrentUserId;
        course.ReviewedAt = now;
        course.PublishedAt = now;
        course.UpdatedAt = now;

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(new { detail = "Khóa học đã bị thay đổi đồng thời. Vui lòng tải lại." });
        }

        await auditWriter.WriteStaffAuditAsync(
            "admin_approve_course",
            "teacher_course",
            course.Id,
            JsonSerializer.Serialize(new { status = "pending" }),
            JsonSerializer.Serialize(new { status = "approved" }),
            ct);

        return Ok(course);
    }

    [HttpPost("{id}/reject")]
    public async Task<IActionResult> Reject(string id, [FromBody] RejectCourseRequest req, CancellationToken ct)
    {
        var reason = (req.Reason ?? "").Trim();
        if (string.IsNullOrWhiteSpace(reason) || reason.Length > 1000)
            return BadRequest(new { detail = "Lý do từ chối không được để trống và tối đa 1000 ký tự." });

        var course = await db.TeacherCourses.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (course == null) return NotFound();
        if (course.TeacherId == CurrentUserId)
            return Forbid();
        if (course.Status != "pending")
            return Conflict(new { detail = "Chỉ có thể từ chối khóa học đang chờ duyệt." });

        var now = DateTime.UtcNow;
        course.Status = "rejected";
        course.RejectionReason = reason;
        course.ReviewedBy = CurrentUserId;
        course.ReviewedAt = now;
        course.UpdatedAt = now;

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict(new { detail = "Khóa học đã bị thay đổi đồng thời. Vui lòng tải lại." });
        }

        await auditWriter.WriteStaffAuditAsync(
            "admin_reject_course",
            "teacher_course",
            course.Id,
            JsonSerializer.Serialize(new { status = "pending" }),
            JsonSerializer.Serialize(new { status = "rejected", reason }),
            ct);

        return Ok(course);
    }

    public sealed record RejectCourseRequest(string Reason);
}
