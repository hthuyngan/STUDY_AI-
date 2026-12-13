using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Common.Exceptions;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Student;
using StudyAI.Models;

namespace StudyAI.IntegrationTests;

public sealed class StudentPracticeCourseAttemptIntegrationTests(StudyAIApiFixture fixture)
    : IClassFixture<StudyAIApiFixture>
{
    [Fact]
    public async Task CourseExamResultAuthorizationUsesPersistedCourseOwnerOnSqlServer()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(StudentPracticeCourseAttemptIntegrationTests));
        Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);

        var suffix = Guid.NewGuid().ToString("N");
        var ownerId = $"attempt-owner-{suffix}";
        var otherTeacherId = $"attempt-other-{suffix}";
        var learnerId = $"attempt-learner-{suffix}";
        var courseId = $"attempt-course-{suffix}";
        var examId = $"attempt-exam-{suffix}";
        var courseAttemptId = $"attempt-course-result-{suffix}";
        var selfStudyAttemptId = $"attempt-self-study-result-{suffix}";

        db.Users.AddRange(
            new User { Id = ownerId, Role = "teacher", Email = $"{ownerId}@example.test" },
            new User { Id = otherTeacherId, Role = "teacher", Email = $"{otherTeacherId}@example.test" },
            new User { Id = learnerId, Role = "learner", Email = $"{learnerId}@example.test" });
        db.TeacherCourses.Add(new TeacherCourse
        {
            Id = courseId, TeacherId = ownerId, Title = "Toán 12", Status = "approved"
        });
        db.TeacherExams.Add(new TeacherExam
        {
            Id = examId, CourseId = courseId, TeacherId = otherTeacherId,
            Title = "Đề cuối kỳ", Status = "published"
        });
        db.CourseEnrollments.Add(new CourseEnrollment
        {
            CourseId = courseId, StudentId = learnerId, TeacherId = ownerId, Status = "active"
        });
        db.AssessmentAttempts.AddRange(
            CompletedAttempt(courseAttemptId, learnerId, $"{{\"mode\":\"exam\",\"teacherExamId\":\"{examId}\",\"questionIds\":[]}}"),
            CompletedAttempt(selfStudyAttemptId, learnerId, "{\"mode\":\"practice\",\"questionIds\":[]}"));
        await db.SaveChangesAsync();

        var service = new StudentPracticeService(db,
            scope.ServiceProvider.GetRequiredService<IClock>(),
            scope.ServiceProvider.GetRequiredService<IIdGenerator>());

        var result = await service.GetResultByIdAsync(ownerId, "teacher", courseAttemptId);
        Assert.Equal(courseAttemptId, result.ResultId);
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            service.GetResultByIdAsync(otherTeacherId, "teacher", courseAttemptId));
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            service.GetResultByIdAsync(ownerId, "teacher", selfStudyAttemptId));
    }

    private static AssessmentAttempt CompletedAttempt(string id, string userId, string suspendDataJson) => new()
    {
        Id = id,
        UserId = userId,
        AssessmentId = "assessment",
        LessonId = string.Empty,
        SubjectId = "math12",
        CompletionStatus = "completed",
        SuspendDataJson = suspendDataJson,
        ScoreMax = 10,
        ScoreRaw = 8,
        ScoreScaled = 8
    };
}
