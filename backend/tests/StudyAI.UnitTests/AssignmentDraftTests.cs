using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Exceptions;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Teacher;
using StudyAI.Models;
using Xunit;

namespace StudyAI.UnitTests;

public class AssignmentDraftTests
{
    [Fact]
    public async Task CourseOnlyAssignment_AllowsEnrolledLearnerToSubmit()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        var clock = new SystemClock();
        db.Users.Add(new User { Id = "learner", Role = "learner", Email = "learner@example.test" });
        db.TeacherCourses.Add(new TeacherCourse { Id = "course", TeacherId = "teacher", Title = "Toán 12", Status = "approved" });
        db.CourseEnrollments.Add(new CourseEnrollment { CourseId = "course", StudentId = "learner", TeacherId = "teacher", Status = "active" });
        db.Assignments.Add(new Assignment
        {
            Id = "assignment", CourseId = "course", CreatedByTeacherId = "teacher",
            Title = "Bài tập", Status = "active", DueDate = clock.UtcNow.AddHours(1)
        });
        await db.SaveChangesAsync();

        var service = new TeacherSubmissionsService(db, new UnusedAuditWriter(), clock, new IdGenerator());
        var submitted = await service.SubmitAssignmentAsync("learner", "learner", "assignment",
            new CreateSubmissionRequestDto { Content = "Lời giải theo course" });

        Assert.Equal("submitted", submitted.Status);
        Assert.Equal(submitted.Content, (await service.GetMySubmissionAsync("learner", "assignment")).Content);
        await service.GradeSubmissionAsync("teacher", "teacher", "assignment", submitted.Id,
            new GradeSubmissionRequestDto { Score = 8, Feedback = "Tốt" });

        var submissionList = Assert.Single(await service.GetTeacherSubmissionsAsync("teacher", "teacher"));
        Assert.Equal("assignment", submissionList.AssignmentId);
        Assert.Equal(string.Empty, submissionList.ClassName);
        var grade = Assert.Single(await service.GetGradesAsync("teacher", "teacher"));
        Assert.Equal("assignment", grade.AssignmentId);
        Assert.Equal(8, grade.Score);
        Assert.Equal(string.Empty, grade.ClassId);
    }

    [Fact]
    public async Task CourseAssignment_DoesNotAcceptLegacyClassroomRosterAsCourseEnrollment()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        var clock = new SystemClock();
        db.Users.AddRange(
            new User { Id = "learner", Role = "learner", Email = "learner@example.test" },
            new User { Id = "teacher", Role = "teacher", Email = "teacher@example.test" });
        db.Classrooms.Add(new Classroom { Id = "legacy-class", TeacherId = "teacher", Name = "Lớp cũ" });
        db.ClassroomStudents.Add(new ClassroomStudent { Id = "legacy-membership", ClassroomId = "legacy-class", StudentId = "learner" });
        db.TeacherCourses.Add(new TeacherCourse { Id = "course", TeacherId = "teacher", Title = "Toán 12", Status = "approved" });
        db.Assignments.Add(new Assignment
        {
            Id = "assignment", CourseId = "course", ClassroomId = "legacy-class", CreatedByTeacherId = "teacher",
            Title = "Bài tập", Status = "active", DueDate = clock.UtcNow.AddHours(1)
        });
        await db.SaveChangesAsync();

        var service = new TeacherSubmissionsService(db, new UnusedAuditWriter(), clock, new IdGenerator());
        await Assert.ThrowsAsync<NotFoundException>(() => service.SubmitAssignmentAsync("learner", "learner", "assignment",
            new CreateSubmissionRequestDto { Content = "Không được phép qua roster cũ" }));
    }

    [Fact]
    public async Task Draft_RemainsPrivate_UntilEnrolledLearnerSubmits()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        var clock = new SystemClock();
        db.Users.AddRange(
            new User { Id = "learner", Role = "learner", Email = "learner@example.test" },
            new User { Id = "teacher", Role = "teacher", Email = "teacher@example.test" });
        db.Classrooms.Add(new Classroom { Id = "class", TeacherId = "teacher", Name = "Toán 12" });
        db.ClassroomStudents.Add(new ClassroomStudent { Id = "membership", ClassroomId = "class", StudentId = "learner" });
        db.Assignments.Add(new Assignment
        {
            Id = "assignment", ClassroomId = "class", CreatedByTeacherId = "teacher",
            Title = "Bài tập", Status = "active", DueDate = clock.UtcNow.AddHours(1)
        });
        await db.SaveChangesAsync();
        var service = new TeacherSubmissionsService(db, new UnusedAuditWriter(), clock, new IdGenerator());
        var draftRequest = new CreateSubmissionRequestDto { Content = "Lời giải nháp", SaveAsDraft = true };

        await Assert.ThrowsAsync<NotFoundException>(() =>
            service.SubmitAssignmentAsync("other", "learner", "assignment", draftRequest));
        var draft = await service.SubmitAssignmentAsync("learner", "learner", "assignment", draftRequest);

        Assert.Equal("draft", draft.Status);
        Assert.Equal(draft.Content, (await service.GetMySubmissionAsync("learner", "assignment")).Content);
        Assert.Empty(await service.GetAssignmentSubmissionsAsync("teacher", "teacher", "assignment"));
        await Assert.ThrowsAsync<NotFoundException>(() => service.GradeSubmissionAsync(
            "teacher", "teacher", "assignment", draft.Id, new GradeSubmissionRequestDto { Score = 0 }));

        var submitted = await service.SubmitAssignmentAsync("learner", "learner", "assignment",
            new CreateSubmissionRequestDto { Content = "Lời giải hoàn chỉnh" });

        Assert.Equal(draft.Id, submitted.Id);
        Assert.Equal("submitted", submitted.Status);
        Assert.Equal(submitted.Content, Assert.Single(await service.GetAssignmentSubmissionsAsync("teacher", "teacher", "assignment")).Content);
        await Assert.ThrowsAsync<ConflictException>(() =>
            service.SubmitAssignmentAsync("learner", "learner", "assignment", draftRequest));
    }

    private sealed class UnusedAuditWriter : IAuditWriter
    {
        public Task WriteStaffAuditAsync(string action, string targetType, string? targetId = null,
            string? beforeState = null, string? afterState = null, CancellationToken cancellationToken = default) =>
            throw new InvalidOperationException("No staff audit events expected.");
    }
}
