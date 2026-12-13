using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Data;
using StudyAI.Features.Teacher;

namespace StudyAI.IntegrationTests;

public sealed class CourseAssignmentSqlIntegrationTests(StudyAIApiFixture fixture) : IClassFixture<StudyAIApiFixture>
{
    [Fact]
    public async Task CourseAssignmentCreationIsPersistedAndRejectsForeignCourseOwner()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseAssignmentSqlIntegrationTests));
        Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);

        var suffix = Guid.NewGuid().ToString("N");
        var teacherId = $"assign-teacher-{suffix}";
        var foreignTeacherId = $"assign-other-{suffix}";
        var courseId = $"assign-course-{suffix}";
        var foreignCourseId = $"assign-foreign-{suffix}";
        db.Users.AddRange(
            new StudyAI.Models.User { Id = teacherId, Role = "teacher", Email = $"{teacherId}@example.test" },
            new StudyAI.Models.User { Id = foreignTeacherId, Role = "teacher", Email = $"{foreignTeacherId}@example.test" });
        db.TeacherCourses.AddRange(
            new StudyAI.Models.TeacherCourse { Id = courseId, TeacherId = teacherId, Title = "SQL Course", Subject = "Toán", Grade = "12", Status = "approved" },
            new StudyAI.Models.TeacherCourse { Id = foreignCourseId, TeacherId = foreignTeacherId, Title = "Foreign Course", Status = "approved" });
        await db.SaveChangesAsync();

        var service = new TeacherAssignmentsService(db,
            scope.ServiceProvider.GetRequiredService<IAuditWriter>(),
            scope.ServiceProvider.GetRequiredService<IClock>(),
            scope.ServiceProvider.GetRequiredService<IIdGenerator>());
        var result = await service.CreateCourseAssignmentAsync(teacherId, "teacher", courseId,
            new CreateAssignmentRequestDto { Title = "SQL assignment", DueDate = DateTimeOffset.UtcNow.AddDays(1), MaxScore = 10 });

        Assert.Equal(courseId, result.CourseId);
        Assert.Equal("SQL Course", result.CourseName);
        Assert.Equal(courseId, await db.Assignments.AsNoTracking().Where(a => a.Id == result.Id).Select(a => a.CourseId).SingleAsync());
        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ForbiddenException>(() =>
            service.CreateCourseAssignmentAsync(teacherId, "teacher", foreignCourseId, new CreateAssignmentRequestDto { Title = "Denied" }));
    }
}
