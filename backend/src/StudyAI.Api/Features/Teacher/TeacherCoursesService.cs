using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Models;

namespace StudyAI.Features.Teacher;

public interface ITeacherCoursesService
{
    Task<IReadOnlyList<TeacherCourse>> ListMineAsync(string teacherId, CancellationToken cancellationToken);
    Task<CourseWorkflowResult<TeacherCourse>> CreateAsync(string teacherId, SaveCourseRequest request, CancellationToken cancellationToken);
    Task<CourseWorkflowResult<TeacherCourse>> UpdateAsync(string teacherId, string id, SaveCourseRequest request, CancellationToken cancellationToken);
    Task<CourseWorkflowResult<TeacherCourse>> SubmitAsync(string teacherId, string id, CancellationToken cancellationToken);
    Task<CourseWorkflowResult<TeacherCourse>> PublishAsync(string teacherId, string id, CancellationToken cancellationToken);
    Task<IReadOnlyList<TeacherCourse>> ListPublishedAsync(CancellationToken cancellationToken);
    Task<TeacherCourse?> GetPublishedByIdAsync(string id, CancellationToken cancellationToken);
    Task<(IReadOnlyList<TeacherCourse> Items, int TotalCount)> ListForAdminAsync(string? status, int page, int pageSize, CancellationToken cancellationToken);
    Task<CourseWorkflowResult<AdminCourseDetail>> GetAdminDetailAsync(string id, CancellationToken cancellationToken);
    Task<CourseWorkflowResult<TeacherCourse>> ApproveAsync(string reviewerId, string id, CancellationToken cancellationToken);
    Task<CourseWorkflowResult<TeacherCourse>> RejectAsync(string reviewerId, string id, string reason, CancellationToken cancellationToken);
}

public sealed record SaveCourseRequest(string Title, string? Description, string? Subject, string? Grade, decimal PriceVnd, string? ClassroomId = null);
public sealed record RejectCourseRequest(string Reason);
public sealed record AdminCourseDetail(TeacherCourse Course, object? Teacher);
public sealed record CourseWorkflowResult<T>(T? Value, CourseWorkflowStatus Status, string? Detail = null)
{
    public static CourseWorkflowResult<T> Success(T value) => new(value, CourseWorkflowStatus.Success);
    public static CourseWorkflowResult<T> NotFound() => new(default, CourseWorkflowStatus.NotFound);
    public static CourseWorkflowResult<T> Forbidden() => new(default, CourseWorkflowStatus.Forbidden);
    public static CourseWorkflowResult<T> Conflict(string detail) => new(default, CourseWorkflowStatus.Conflict, detail);
    public static CourseWorkflowResult<T> Invalid(string detail) => new(default, CourseWorkflowStatus.Invalid, detail);
}

public enum CourseWorkflowStatus { Success, NotFound, Forbidden, Conflict, Invalid }

public sealed class TeacherCoursesService(IApplicationDbContext db, IAuditWriter auditWriter) : ITeacherCoursesService
{
    public async Task<IReadOnlyList<TeacherCourse>> ListMineAsync(string teacherId, CancellationToken cancellationToken) =>
        await db.TeacherCourses.AsNoTracking().Where(c => c.TeacherId == teacherId)
            .OrderByDescending(c => c.UpdatedAt).ToListAsync(cancellationToken);

    public async Task<CourseWorkflowResult<TeacherCourse>> CreateAsync(string teacherId, SaveCourseRequest request, CancellationToken cancellationToken)
    {
        var validation = Validate(request);
        if (validation is not null) return CourseWorkflowResult<TeacherCourse>.Invalid(validation);
        var classroomError = await ValidateClassroomAsync(teacherId, request.ClassroomId, cancellationToken);
        if (classroomError is not null) return classroomError;
        var now = DateTime.UtcNow;
        var course = new TeacherCourse
        {
            Id = $"crs_{Guid.NewGuid():N}", TeacherId = teacherId, Title = request.Title.Trim(),
            Description = (request.Description ?? "").Trim(), Subject = (request.Subject ?? "").Trim(),
            Grade = (request.Grade ?? "").Trim(), PriceVnd = request.PriceVnd,
            ClassroomId = string.IsNullOrWhiteSpace(request.ClassroomId) ? null : request.ClassroomId.Trim(),
            Status = "draft", CreatedAt = now, UpdatedAt = now
        };
        db.TeacherCourses.Add(course);
        await db.SaveChangesAsync(cancellationToken);
        return CourseWorkflowResult<TeacherCourse>.Success(course);
    }

    public async Task<CourseWorkflowResult<TeacherCourse>> UpdateAsync(string teacherId, string id, SaveCourseRequest request, CancellationToken cancellationToken)
    {
        var course = await db.TeacherCourses.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (course is null) return CourseWorkflowResult<TeacherCourse>.NotFound();
        if (course.TeacherId != teacherId) return CourseWorkflowResult<TeacherCourse>.Forbidden();
        if (course.Status is not ("draft" or "rejected")) return CourseWorkflowResult<TeacherCourse>.Conflict("Chỉ có thể chỉnh sửa khóa học ở trạng thái nháp hoặc bị từ chối.");
        var validation = Validate(request);
        if (validation is not null) return CourseWorkflowResult<TeacherCourse>.Invalid(validation);
        var classroomError = await ValidateClassroomAsync(teacherId, request.ClassroomId, cancellationToken);
        if (classroomError is not null) return classroomError;
        Apply(course, request);
        course.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return CourseWorkflowResult<TeacherCourse>.Success(course);
    }

    public async Task<CourseWorkflowResult<TeacherCourse>> SubmitAsync(string teacherId, string id, CancellationToken cancellationToken)
    {
        var course = await db.TeacherCourses.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (course is null) return CourseWorkflowResult<TeacherCourse>.NotFound();
        if (course.TeacherId != teacherId) return CourseWorkflowResult<TeacherCourse>.Forbidden();
        if (course.Status is not ("draft" or "rejected")) return CourseWorkflowResult<TeacherCourse>.Conflict("Chỉ có thể gửi duyệt khóa học ở trạng thái nháp hoặc bị từ chối.");
        course.Status = "pending";
        course.RejectionReason = null;
        course.SubmittedAt = DateTime.UtcNow;
        course.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return CourseWorkflowResult<TeacherCourse>.Success(course);
    }

    public async Task<CourseWorkflowResult<TeacherCourse>> PublishAsync(string teacherId, string id, CancellationToken cancellationToken)
    {
        var course = await db.TeacherCourses.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (course is null) return CourseWorkflowResult<TeacherCourse>.NotFound();
        if (course.TeacherId != teacherId) return CourseWorkflowResult<TeacherCourse>.Forbidden();
        if (course.Status is not ("draft" or "rejected"))
            return CourseWorkflowResult<TeacherCourse>.Conflict("Chỉ có thể xuất bản khóa học ở trạng thái nháp hoặc bị từ chối.");
        var validation = Validate(new SaveCourseRequest(course.Title, course.Description, course.Subject, course.Grade, course.PriceVnd, course.ClassroomId));
        if (validation is not null) return CourseWorkflowResult<TeacherCourse>.Invalid(validation);
        var classroomError = await ValidateClassroomAsync(teacherId, course.ClassroomId, cancellationToken);
        if (classroomError is not null) return classroomError;

        var now = DateTime.UtcNow;
        var previous = course.Status;
        course.Status = "approved";
        course.RejectionReason = null;
        course.SubmittedAt = now;
        course.PublishedAt = now;
        course.UpdatedAt = now;
        try { await db.SaveChangesAsync(cancellationToken); }
        catch (DbUpdateConcurrencyException) { return CourseWorkflowResult<TeacherCourse>.Conflict("Khóa học đã bị thay đổi đồng thời. Vui lòng tải lại."); }
        await auditWriter.WriteStaffAuditAsync("teacher_publish_course", "teacher_course", course.Id,
            JsonSerializer.Serialize(new { status = previous }),
            JsonSerializer.Serialize(new { actorUserId = teacherId, status = "approved", publishedAt = now }), cancellationToken);
        return CourseWorkflowResult<TeacherCourse>.Success(course);
    }

    public async Task<IReadOnlyList<TeacherCourse>> ListPublishedAsync(CancellationToken cancellationToken) =>
        await db.TeacherCourses.AsNoTracking().Where(c => c.Status == "approved")
            .OrderByDescending(c => c.PublishedAt).ToListAsync(cancellationToken);

    public async Task<TeacherCourse?> GetPublishedByIdAsync(string id, CancellationToken cancellationToken) =>
        await db.TeacherCourses.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id && c.Status == "approved", cancellationToken);

    public async Task<(IReadOnlyList<TeacherCourse> Items, int TotalCount)> ListForAdminAsync(string? status, int page, int pageSize, CancellationToken cancellationToken)
    {
        var query = db.TeacherCourses.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(c => c.Status == status.Trim().ToLowerInvariant());
        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query.OrderByDescending(c => c.SubmittedAt ?? c.UpdatedAt)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(cancellationToken);
        return (items, totalCount);
    }

    public async Task<CourseWorkflowResult<AdminCourseDetail>> GetAdminDetailAsync(string id, CancellationToken cancellationToken)
    {
        var course = await db.TeacherCourses.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (course is null) return CourseWorkflowResult<AdminCourseDetail>.NotFound();
        var teacher = await db.Users.AsNoTracking().Where(u => u.Id == course.TeacherId)
            .Select(u => new { u.Id, u.DisplayName, u.Email }).FirstOrDefaultAsync(cancellationToken);
        return CourseWorkflowResult<AdminCourseDetail>.Success(new AdminCourseDetail(course, teacher));
    }

    public Task<CourseWorkflowResult<TeacherCourse>> ApproveAsync(string reviewerId, string id, CancellationToken cancellationToken) =>
        ReviewAsync(reviewerId, id, null, cancellationToken);

    public Task<CourseWorkflowResult<TeacherCourse>> RejectAsync(string reviewerId, string id, string reason, CancellationToken cancellationToken) =>
        ReviewAsync(reviewerId, id, reason, cancellationToken);

    private async Task<CourseWorkflowResult<TeacherCourse>> ReviewAsync(string reviewerId, string id, string? reason, CancellationToken cancellationToken)
    {
        var course = await db.TeacherCourses.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (course is null) return CourseWorkflowResult<TeacherCourse>.NotFound();
        if (course.TeacherId == reviewerId) return CourseWorkflowResult<TeacherCourse>.Forbidden();
        if (course.Status != "pending") return CourseWorkflowResult<TeacherCourse>.Conflict(reason is null
            ? "Chỉ có thể phê duyệt khóa học đang chờ duyệt." : "Chỉ có thể từ chối khóa học đang chờ duyệt.");
        var now = DateTime.UtcNow;
        course.Status = reason is null ? "approved" : "rejected";
        course.RejectionReason = reason;
        course.ReviewedBy = reviewerId;
        course.ReviewedAt = now;
        if (reason is null) course.PublishedAt = now;
        course.UpdatedAt = now;
        try { await db.SaveChangesAsync(cancellationToken); }
        catch (DbUpdateConcurrencyException) { return CourseWorkflowResult<TeacherCourse>.Conflict("Khóa học đã bị thay đổi đồng thời. Vui lòng tải lại."); }
        await auditWriter.WriteStaffAuditAsync(reason is null ? "admin_approve_course" : "admin_reject_course",
            "teacher_course", course.Id, JsonSerializer.Serialize(new { status = "pending" }),
            reason is null ? JsonSerializer.Serialize(new { status = "approved" }) : JsonSerializer.Serialize(new { status = "rejected", reason }), cancellationToken);
        return CourseWorkflowResult<TeacherCourse>.Success(course);
    }

    private static string? Validate(SaveCourseRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Title) || request.Title.Trim().Length > 200)
            return "Tiêu đề khóa học không hợp lệ (1–200 ký tự).";
        if (request.Description is { Length: > 2000 } || (request.Description?.Trim().Length ?? 0) > 2000)
            return "Mô tả khóa học tối đa 2.000 ký tự.";
        if ((request.Subject?.Trim().Length ?? 0) > 100)
            return "Tên môn học tối đa 100 ký tự.";
        if ((request.Grade?.Trim().Length ?? 0) > 32)
            return "Tên khối lớp tối đa 32 ký tự.";
        if (request.PriceVnd < 0 || request.PriceVnd > 100_000_000m || decimal.Truncate(request.PriceVnd) != request.PriceVnd)
            return "Giá khóa học phải là số nguyên từ 0 đến 100.000.000 VND.";
        return null;
    }

    private static void Apply(TeacherCourse course, SaveCourseRequest request)
    {
        course.Title = request.Title.Trim(); course.Description = (request.Description ?? "").Trim();
        course.Subject = (request.Subject ?? "").Trim(); course.Grade = (request.Grade ?? "").Trim();
        course.PriceVnd = request.PriceVnd;
        course.ClassroomId = string.IsNullOrWhiteSpace(request.ClassroomId) ? null : request.ClassroomId.Trim();
    }

    private async Task<CourseWorkflowResult<TeacherCourse>?> ValidateClassroomAsync(string teacherId, string? classroomId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(classroomId)) return null;
        var cls = await db.Classrooms.AsNoTracking().FirstOrDefaultAsync(c => c.Id == classroomId.Trim(), ct);
        if (cls is null) return CourseWorkflowResult<TeacherCourse>.Invalid("Lớp học liên kết không tồn tại.");
        if (cls.TeacherId != teacherId) return CourseWorkflowResult<TeacherCourse>.Forbidden();
        if (cls.Status != "active") return CourseWorkflowResult<TeacherCourse>.Invalid("Chỉ có thể liên kết với lớp học đang hoạt động.");
        return null;
    }
}
