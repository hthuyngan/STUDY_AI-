using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Teacher;
using StudyAI.Models;

namespace StudyAI.UnitTests;

public sealed class TeacherCourseSelfPublishTests
{
    [Fact]
    public async Task OwnerCanPublishValidDraftAndActionIsAudited()
    {
        await using var db = CreateDb();
        db.TeacherCourses.Add(Course("owner"));
        await db.SaveChangesAsync();
        var audit = new CapturingAuditWriter();

        var result = await new TeacherCoursesService(db, audit).PublishAsync("owner", "course-1", CancellationToken.None);

        Assert.Equal(CourseWorkflowStatus.Success, result.Status);
        Assert.Equal("approved", result.Value!.Status);
        Assert.NotNull(result.Value.PublishedAt);
        Assert.Equal("teacher_publish_course", audit.Action);
        Assert.Single(await new TeacherCoursesService(db, audit).ListPublishedAsync(CancellationToken.None));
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
