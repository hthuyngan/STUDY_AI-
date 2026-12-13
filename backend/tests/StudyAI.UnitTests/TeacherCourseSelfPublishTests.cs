using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Teacher;
using StudyAI.Models;

namespace StudyAI.UnitTests;

public sealed class TeacherCourseSelfPublishTests
{
    [Fact]
    public async Task OwnerCannotBypassAdminApproval()
    {
        await using var db = CreateDb();
        db.TeacherCourses.Add(Course("owner"));
        await db.SaveChangesAsync();
        var audit = new CapturingAuditWriter();

        var result = await new TeacherCoursesService(db, audit).PublishAsync("owner", "course-1", CancellationToken.None);

        Assert.Equal(CourseWorkflowStatus.Conflict, result.Status);
        Assert.Equal("draft", (await db.TeacherCourses.SingleAsync()).Status);
        Assert.Null(audit.Action);
        Assert.Empty(await new TeacherCoursesService(db, audit).ListPublishedAsync(CancellationToken.None));
    }

    [Fact]
    public async Task NonOwnerCannotPublishAndInvalidCourseStaysPrivate()
    {
        await using var db = CreateDb();
        db.TeacherCourses.AddRange(Course("owner", "course-1"), Course("owner", "course-2", title: " "));
        await db.SaveChangesAsync();
        var service = new TeacherCoursesService(db, new CapturingAuditWriter());

        var forbidden = await service.PublishAsync("other", "course-1", CancellationToken.None);
        var invalid = await service.PublishAsync("owner", "course-2", CancellationToken.None);

        Assert.Equal(CourseWorkflowStatus.Forbidden, forbidden.Status);
        Assert.Equal(CourseWorkflowStatus.Invalid, invalid.Status);
        Assert.Empty(await service.ListPublishedAsync(CancellationToken.None));
    }

    [Fact]
    public async Task PublishedCatalogIncludesTeachingDetailsTeacherAndActiveCapacity()
    {
        await using var db = CreateDb();
        var course = Course("teacher");
        course.Status = "approved";
        course.MaxStudents = 12;
        course.LearningObjectives = "Solve quadratic equations";
        course.ScheduleJson = "Thứ 2 và Thứ 5, 19:00–20:30 · Học trực tuyến";
        course.StartDate = DateTimeOffset.UtcNow.AddDays(5);
        course.EndDate = DateTimeOffset.UtcNow.AddDays(35);
        db.TeacherCourses.Add(course);
        db.Users.Add(new User { Id = "teacher", DisplayName = "Nguyễn An", Role = "teacher" });
        db.CourseEnrollments.Add(new CourseEnrollment { CourseId = course.Id, StudentId = "student-1", TeacherId = "teacher", Status = "active" });
        db.CourseEnrollments.Add(new CourseEnrollment { CourseId = course.Id, StudentId = "student-2", TeacherId = "teacher", Status = "refunded" });
        await db.SaveChangesAsync();

        var service = new TeacherCoursesService(db, new CapturingAuditWriter());
        var list = await service.ListPublishedAsync(CancellationToken.None);
        var detail = await service.GetPublishedByIdAsync(course.Id, CancellationToken.None);

        var catalogCourse = Assert.Single(list);
        Assert.Equal("Nguyễn An", catalogCourse.TeacherName);
        Assert.Equal(1, catalogCourse.EnrolledCount);
        Assert.Equal(12, catalogCourse.MaxStudents);
        Assert.Equal("Solve quadratic equations", catalogCourse.LearningObjectives);
        Assert.Equal(course.ScheduleJson, catalogCourse.ScheduleJson);
        Assert.Equal(catalogCourse, detail);
    }

    [Fact]
    public async Task CourseScheduleDescriptionIsBoundedAndPersisted()
    {
        await using var db = CreateDb();
        var service = new TeacherCoursesService(db, new CapturingAuditWriter());
        const string schedule = "{\"version\":1,\"recurringSlots\":[{\"weekday\":2,\"startTime\":\"18:00\",\"endTime\":\"19:30\",\"delivery\":\"online\",\"location\":\"\"}],\"legacyNote\":null}";

        var created = await service.CreateAsync("teacher", new SaveCourseRequest(
            "Lớp Toán", "Mô tả", "Toán", "12", 0, ScheduleJson: schedule), CancellationToken.None);
        var invalid = await service.CreateAsync("teacher", new SaveCourseRequest(
            "Lớp quá dài", null, "Toán", "12", 0, ScheduleJson: new string('x', 2001)), CancellationToken.None);
        var invalidTime = await service.CreateAsync("teacher", new SaveCourseRequest(
            "Lịch không hợp lệ", null, "Toán", "12", 0, ScheduleJson: "{\"version\":1,\"recurringSlots\":[{\"weekday\":2,\"startTime\":\"20:00\",\"endTime\":\"19:30\",\"delivery\":\"online\"}]}"), CancellationToken.None);

        Assert.Equal(CourseWorkflowStatus.Success, created.Status);
        Assert.Equal(schedule, created.Value!.ScheduleJson);
        Assert.Equal(CourseWorkflowStatus.Invalid, invalid.Status);
        Assert.Equal(CourseWorkflowStatus.Invalid, invalidTime.Status);
        Assert.Single(await db.TeacherCourses.ToListAsync());
    }

    private static StudyAIDbContext CreateDb() => new(new DbContextOptionsBuilder<StudyAIDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString("N")).Options);

    private static TeacherCourse Course(string owner, string id = "course-1", string title = "Toán 12") => new()
    {
        Id = id, TeacherId = owner, Title = title, Description = "Mô tả", Subject = "Toán", Grade = "12",
        PriceVnd = 0, Status = "draft", CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow
    };


    private sealed class CapturingAuditWriter : IAuditWriter
    {
        public string? Action { get; private set; }
        public Task WriteStaffAuditAsync(string action, string targetType, string? targetId = null, string? beforeState = null,
            string? afterState = null, CancellationToken cancellationToken = default)
        {
            Action = action;
            return Task.CompletedTask;
        }
    }
}
