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
    Task<IReadOnlyList<StudentCourseCatalogDto>> ListPublishedAsync(CancellationToken cancellationToken);
    Task<StudentCourseCatalogDto?> GetPublishedByIdAsync(string id, CancellationToken cancellationToken);
    Task<(IReadOnlyList<TeacherCourse> Items, int TotalCount)> ListForAdminAsync(string? status, int page, int pageSize, CancellationToken cancellationToken);
    Task<CourseWorkflowResult<AdminCourseDetail>> GetAdminDetailAsync(string id, CancellationToken cancellationToken);
    Task<CourseWorkflowResult<TeacherCourse>> ApproveAsync(string reviewerId, string id, CancellationToken cancellationToken);
    Task<CourseWorkflowResult<TeacherCourse>> RejectAsync(string reviewerId, string id, string reason, CancellationToken cancellationToken);
}

public sealed record SaveCourseRequest(
    string Title,
    string? Description,
    string? Subject,
    string? Grade,
    decimal PriceVnd,
    string? ClassroomId = null,
    string? LearningObjectives = null,
    int? MaxStudents = null,
    DateTimeOffset? StartDate = null,
    DateTimeOffset? EndDate = null,
    string? ScheduleJson = null);
public sealed record StudentCourseCatalogDto(
    string Id, string Title, string Description, string Subject, string Grade, decimal PriceVnd,
    string? LearningObjectives, int? MaxStudents, int EnrolledCount, DateTimeOffset? StartDate,
    DateTimeOffset? EndDate, string? ScheduleJson, DateTime? PublishedAt, string TeacherName);
public sealed record RejectCourseRequest(string Reason);
public sealed record AdminCourseDetail(TeacherCourse Course, object? Teacher, int EnrolledCount);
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
        var now = DateTime.UtcNow;
        var course = new TeacherCourse
        {
            Id = $"crs_{Guid.NewGuid():N}", TeacherId = teacherId, Title = request.Title.Trim(),
            Description = (request.Description ?? "").Trim(),
            Subject = string.IsNullOrWhiteSpace(request.Subject) ? "Toán học" : request.Subject.Trim(),
            Grade = string.IsNullOrWhiteSpace(request.Grade) ? "12" : request.Grade.Trim(),
            PriceVnd = request.PriceVnd,
            LearningObjectives = string.IsNullOrWhiteSpace(request.LearningObjectives) ? null : request.LearningObjectives.Trim(),
            MaxStudents = request.MaxStudents,
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            ScheduleJson = string.IsNullOrWhiteSpace(request.ScheduleJson) ? null : request.ScheduleJson.Trim(),
            ClassroomId = null,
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
        var validation = Validate(new SaveCourseRequest(course.Title, course.Description, course.Subject, course.Grade, course.PriceVnd, null, course.LearningObjectives, course.MaxStudents, course.StartDate, course.EndDate, course.ScheduleJson));
        if (validation is not null) return CourseWorkflowResult<TeacherCourse>.Invalid(validation);

        return CourseWorkflowResult<TeacherCourse>.Conflict("Khóa học phải được gửi duyệt và phê duyệt bởi Content Manager.");
    }

    public async Task<IReadOnlyList<StudentCourseCatalogDto>> ListPublishedAsync(CancellationToken cancellationToken) =>
        await (from c in db.TeacherCourses.AsNoTracking()
               join u in db.Users.AsNoTracking() on c.TeacherId equals u.Id into teachers
               from teacher in teachers.DefaultIfEmpty()
               where c.Status == "approved"
               orderby c.PublishedAt descending
               select new StudentCourseCatalogDto(
                   c.Id, c.Title, c.Description, c.Subject, c.Grade, c.PriceVnd, c.LearningObjectives,
                   c.MaxStudents,
                   db.CourseEnrollments.Count(e => e.CourseId == c.Id && (e.Status == "active" || e.Status == "settled")),
                   c.StartDate, c.EndDate, c.ScheduleJson, c.PublishedAt,
                   teacher == null ? "Giáo viên" : teacher.DisplayName ?? "Giáo viên")).ToListAsync(cancellationToken);

    public async Task<StudentCourseCatalogDto?> GetPublishedByIdAsync(string id, CancellationToken cancellationToken) =>
        await (from c in db.TeacherCourses.AsNoTracking()
               join u in db.Users.AsNoTracking() on c.TeacherId equals u.Id into teachers
               from teacher in teachers.DefaultIfEmpty()
               where c.Id == id && c.Status == "approved"
               select new StudentCourseCatalogDto(
                   c.Id, c.Title, c.Description, c.Subject, c.Grade, c.PriceVnd, c.LearningObjectives,
                   c.MaxStudents,
                   db.CourseEnrollments.Count(e => e.CourseId == c.Id && (e.Status == "active" || e.Status == "settled")),
                   c.StartDate, c.EndDate, c.ScheduleJson, c.PublishedAt,
                   teacher == null ? "Giáo viên" : teacher.DisplayName ?? "Giáo viên")).FirstOrDefaultAsync(cancellationToken);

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
            .Select(u => new { u.DisplayName }).FirstOrDefaultAsync(cancellationToken);
        var enrolledCount = await db.CourseEnrollments.CountAsync(e => e.CourseId == id && (e.Status == "active" || e.Status == "settled"), cancellationToken);
        return CourseWorkflowResult<AdminCourseDetail>.Success(new AdminCourseDetail(course, teacher, enrolledCount));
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
        await auditWriter.WriteStaffAuditAsync(reason is null ? "content_approve_course" : "content_reject_course",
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
        if ((request.ScheduleJson?.Trim().Length ?? 0) > 2000)
            return "Mô tả lịch học tối đa 2.000 ký tự.";
        if (!IsValidStructuredSchedule(request.ScheduleJson))
            return "Lịch học phải có tối đa 14 buổi hợp lệ, giờ kết thúc sau giờ bắt đầu và hình thức học được hỗ trợ.";
        if (request.PriceVnd < 0 || request.PriceVnd > 100_000_000m || decimal.Truncate(request.PriceVnd) != request.PriceVnd)
            return "Giá khóa học phải là số nguyên từ 0 đến 100.000.000 VND.";
        if (request.MaxStudents is <= 0 or > 10000)
            return "Sĩ số tối đa phải từ 1 đến 10.000 học viên.";
        if (request.StartDate.HasValue && request.EndDate.HasValue && request.EndDate <= request.StartDate)
            return "Ngày kết thúc phải sau ngày bắt đầu.";
        return null;
    }

    private static bool IsValidStructuredSchedule(string? value)
    {
        if (string.IsNullOrWhiteSpace(value) || !value.TrimStart().StartsWith('{')) return true;
        try
        {
            using var document = JsonDocument.Parse(value);
            var root = document.RootElement;
            if (!root.TryGetProperty("version", out var version) || version.GetInt32() != 1 ||
                !root.TryGetProperty("recurringSlots", out var slots) || slots.ValueKind != JsonValueKind.Array || slots.GetArrayLength() > 14)
                return false;
            foreach (var slot in slots.EnumerateArray())
            {
                if (!slot.TryGetProperty("weekday", out var weekday) || weekday.GetInt32() is < 1 or > 7 ||
                    !slot.TryGetProperty("startTime", out var start) || start.ValueKind != JsonValueKind.String ||
                    !slot.TryGetProperty("endTime", out var end) || end.ValueKind != JsonValueKind.String ||
                    !slot.TryGetProperty("delivery", out var delivery) || delivery.ValueKind != JsonValueKind.String)
                    return false;
                if (!TimeOnly.TryParseExact(start.GetString(), "HH:mm", System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out var startTime) ||
                    !TimeOnly.TryParseExact(end.GetString(), "HH:mm", System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out var endTime) ||
                    endTime <= startTime || delivery.GetString() is not ("online" or "in_person" or "hybrid"))
                    return false;
                if (slot.TryGetProperty("location", out var location) && location.ValueKind == JsonValueKind.String && location.GetString()!.Length > 200)
                    return false;
            }
            if (root.TryGetProperty("legacyNote", out var note) && note.ValueKind == JsonValueKind.String && note.GetString()!.Length > 1500)
                return false;
            return true;
        }
        catch (JsonException) { return false; }
        catch (InvalidOperationException) { return false; }
        catch (FormatException) { return false; }
    }

    private static void Apply(TeacherCourse course, SaveCourseRequest request)
    {
        course.Title = request.Title.Trim(); course.Description = (request.Description ?? "").Trim();
        course.Subject = string.IsNullOrWhiteSpace(request.Subject) ? "Toán học" : request.Subject.Trim();
        course.Grade = string.IsNullOrWhiteSpace(request.Grade) ? "12" : request.Grade.Trim();
        course.PriceVnd = request.PriceVnd;
        course.LearningObjectives = string.IsNullOrWhiteSpace(request.LearningObjectives) ? null : request.LearningObjectives.Trim();
        course.MaxStudents = request.MaxStudents;
        course.StartDate = request.StartDate;
        course.EndDate = request.EndDate;
        course.ScheduleJson = string.IsNullOrWhiteSpace(request.ScheduleJson) ? null : request.ScheduleJson.Trim();
    }
}
