using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Data;
using StudyAI.Features.Teacher;
using StudyAI.Common.Utilities;

namespace StudyAI.IntegrationTests;

public sealed class CourseAssignmentSqlIntegrationTests(StudyAIApiFixture fixture) : IClassFixture<StudyAIApiFixture>
{
    [Fact]
    public async Task LegacyClassroomRosterCannotSubmitCourseOnlyAssignment()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseAssignmentSqlIntegrationTests));
        Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);

        var suffix = Guid.NewGuid().ToString("N");
        var teacherId = $"roster-teacher-{suffix}";
        var learnerId = $"roster-learner-{suffix}";
        var classroomId = $"roster-class-{suffix}";
        var courseId = $"roster-course-{suffix}";
        var assignmentId = $"roster-assignment-{suffix}";
        db.Users.AddRange(
            new StudyAI.Models.User { Id = teacherId, Role = "teacher", Email = $"{teacherId}@example.test" },
            new StudyAI.Models.User { Id = learnerId, Role = "learner", Email = $"{learnerId}@example.test" });
        db.Classrooms.Add(new StudyAI.Models.Classroom { Id = classroomId, TeacherId = teacherId, Name = "Legacy classroom" });
        db.ClassroomStudents.Add(new StudyAI.Models.ClassroomStudent { Id = $"membership-{suffix}", ClassroomId = classroomId, StudentId = learnerId });
        db.TeacherCourses.Add(new StudyAI.Models.TeacherCourse { Id = courseId, TeacherId = teacherId, Title = "Course", Status = "approved" });
        db.Assignments.Add(new StudyAI.Models.Assignment
        {
            Id = assignmentId, CourseId = courseId, ClassroomId = classroomId, CreatedByTeacherId = teacherId,
            Title = "Course assignment", Status = "active", DueDate = DateTimeOffset.UtcNow.AddDays(1)
        });
        await db.SaveChangesAsync();

        var service = new TeacherSubmissionsService(db, scope.ServiceProvider.GetRequiredService<IAuditWriter>(),
            scope.ServiceProvider.GetRequiredService<IClock>(), new IdGenerator());
        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.NotFoundException>(() =>
            service.SubmitAssignmentAsync(learnerId, "learner", assignmentId, new CreateSubmissionRequestDto { Content = "Denied" }));
        Assert.Empty(await db.AssignmentSubmissions.AsNoTracking().Where(s => s.AssignmentId == assignmentId).ToListAsync());
    }

    [Fact]
    public async Task CourseSubmissionReadAndGradeRejectStaleCreatorAndLegacyClassroomOwnership()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseAssignmentSqlIntegrationTests));
        Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);

        var suffix = Guid.NewGuid().ToString("N");
        var teacherId = $"scope-teacher-{suffix}";
        var studentId = $"scope-student-{suffix}";
        var courseOwnerId = $"scope-course-owner-{suffix}";
        var classroomId = $"scope-class-{suffix}";
        var courseId = $"scope-course-{suffix}";
        var assignmentId = $"scope-assignment-{suffix}";
        var submissionId = $"scope-submission-{suffix}";
        db.Users.AddRange(
            new StudyAI.Models.User { Id = teacherId, Role = "teacher", Email = $"{teacherId}@example.test" },
            new StudyAI.Models.User { Id = studentId, Role = "learner", Email = $"{studentId}@example.test" },
            new StudyAI.Models.User { Id = courseOwnerId, Role = "teacher", Email = $"{courseOwnerId}@example.test" });
        db.Classrooms.Add(new StudyAI.Models.Classroom { Id = classroomId, TeacherId = teacherId, Name = "Legacy classroom" });
        db.TeacherCourses.Add(new StudyAI.Models.TeacherCourse { Id = courseId, TeacherId = courseOwnerId, Title = "Foreign Course", Status = "approved" });
        db.Assignments.Add(new StudyAI.Models.Assignment
        {
            Id = assignmentId, CourseId = courseId, ClassroomId = classroomId, CreatedByTeacherId = teacherId,
            Title = "Cross-scope assignment", Status = "active", DueDate = DateTimeOffset.UtcNow.AddDays(1)
        });
        db.AssignmentSubmissions.Add(new StudyAI.Models.AssignmentSubmission
        {
            Id = submissionId, AssignmentId = assignmentId, StudentId = studentId, Content = "Answer",
            Status = "submitted", SubmittedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync();

        var service = new TeacherSubmissionsService(db, scope.ServiceProvider.GetRequiredService<IAuditWriter>(),
            scope.ServiceProvider.GetRequiredService<IClock>(), new IdGenerator());

        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ForbiddenException>(() =>
            service.GetAssignmentSubmissionsAsync(teacherId, "teacher", assignmentId));
        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ForbiddenException>(() =>
            service.GradeSubmissionAsync(teacherId, "teacher", assignmentId, submissionId, new GradeSubmissionRequestDto { Score = 8 }));
        Assert.Equal("submitted", await db.AssignmentSubmissions.AsNoTracking().Where(s => s.Id == submissionId).Select(s => s.Status).SingleAsync());
    }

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

    [Fact]
    public async Task StudentCourseGradesAreEnrollmentScopedAndPersistedOnSqlServer()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseAssignmentSqlIntegrationTests));
        Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);

        var suffix = Guid.NewGuid().ToString("N");
        var learnerId = $"grades-learner-{suffix}";
        var legacyLearnerId = $"grades-legacy-{suffix}";
        var teacherId = $"grades-teacher-{suffix}";
        var courseId = $"grades-course-{suffix}";
        var classroomId = $"grades-class-{suffix}";
        var assignmentId = $"grades-assignment-{suffix}";
        db.Users.AddRange(
            new StudyAI.Models.User { Id = learnerId, Role = "learner", Email = $"{learnerId}@example.test" },
            new StudyAI.Models.User { Id = legacyLearnerId, Role = "learner", Email = $"{legacyLearnerId}@example.test" },
            new StudyAI.Models.User { Id = teacherId, Role = "teacher", Email = $"{teacherId}@example.test" });
        db.Classrooms.Add(new StudyAI.Models.Classroom { Id = classroomId, TeacherId = teacherId, Name = "Legacy class" });
        db.ClassroomStudents.Add(new StudyAI.Models.ClassroomStudent { Id = $"grades-membership-{suffix}", ClassroomId = classroomId, StudentId = legacyLearnerId });
        db.TeacherCourses.Add(new StudyAI.Models.TeacherCourse { Id = courseId, TeacherId = teacherId, Title = "Course grades", Status = "approved" });
        db.CourseEnrollments.Add(new StudyAI.Models.CourseEnrollment { CourseId = courseId, StudentId = learnerId, TeacherId = teacherId, Status = "active" });
        db.Assignments.Add(new StudyAI.Models.Assignment { Id = assignmentId, CourseId = courseId, ClassroomId = classroomId, CreatedByTeacherId = teacherId, Title = "Graded course work", MaxScore = 10 });
        db.AssignmentSubmissions.Add(new StudyAI.Models.AssignmentSubmission { Id = $"grades-submission-{suffix}", AssignmentId = assignmentId, StudentId = learnerId, Content = "Answer", Status = "graded", Score = 8, Feedback = "Good" });
        await db.SaveChangesAsync();

        var service = new TeacherSubmissionsService(db, scope.ServiceProvider.GetRequiredService<IAuditWriter>(),
            scope.ServiceProvider.GetRequiredService<IClock>(), new IdGenerator());
        var result = await service.GetMyCourseGradesAsync(learnerId, courseId);

        var grade = Assert.Single(result);
        Assert.Equal(assignmentId, grade.AssignmentId);
        Assert.Equal(8, grade.Score);
        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.NotFoundException>(() => service.GetMyCourseGradesAsync(legacyLearnerId, courseId));
    }

    [Fact]
    public async Task CourseAssignmentDetailsIgnoreLegacyCreatorAndClassroomOwnershipOnSqlServer()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseAssignmentSqlIntegrationTests));
        Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);
        var suffix = Guid.NewGuid().ToString("N");
        var staleTeacherId = $"detail-stale-{suffix}";
        var ownerId = $"detail-owner-{suffix}";
        var classroomId = $"detail-class-{suffix}";
        var courseId = $"detail-course-{suffix}";
        var assignmentId = $"detail-assignment-{suffix}";
        db.Users.AddRange(
            new StudyAI.Models.User { Id = staleTeacherId, Role = "teacher", Email = $"{staleTeacherId}@example.test" },
            new StudyAI.Models.User { Id = ownerId, Role = "teacher", Email = $"{ownerId}@example.test" });
        db.Classrooms.Add(new StudyAI.Models.Classroom { Id = classroomId, TeacherId = staleTeacherId, Name = "Legacy Classroom" });
        db.TeacherCourses.Add(new StudyAI.Models.TeacherCourse { Id = courseId, TeacherId = ownerId, Title = "Owned Course", Status = "approved" });
        db.Assignments.Add(new StudyAI.Models.Assignment
        {
            Id = assignmentId, CourseId = courseId, ClassroomId = classroomId, CreatedByTeacherId = staleTeacherId,
            Title = "Course assignment", Status = "active", DueDate = DateTimeOffset.UtcNow.AddDays(1)
        });
        await db.SaveChangesAsync();
        var service = new TeacherAssignmentsService(db, scope.ServiceProvider.GetRequiredService<IAuditWriter>(),
            scope.ServiceProvider.GetRequiredService<IClock>(), scope.ServiceProvider.GetRequiredService<IIdGenerator>());

        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ForbiddenException>(() => service.GetAssignmentAsync(staleTeacherId, "teacher", assignmentId));
        var detail = await service.GetAssignmentAsync(ownerId, "teacher", assignmentId);
        Assert.Equal(courseId, detail.CourseId);
        Assert.Equal("Owned Course", detail.CourseName);
    }
}
