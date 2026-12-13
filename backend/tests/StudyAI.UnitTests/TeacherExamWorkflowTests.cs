using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Features.Teacher;
using StudyAI.Models;

namespace StudyAI.UnitTests;

public sealed class TeacherExamWorkflowTests
{
    [Fact]
    public async Task TeacherExamResults_EnforcesOwnershipAndReturnsMatchingAttempts()
    {
        await using var db = CreateDb();
        db.Users.AddRange(
            new User { Id = "teacher-1", Role = "teacher" },
            new User { Id = "teacher-2", Role = "teacher" },
            new User { Id = "student-1", Role = "learner", DisplayName = "Nguyễn An" });
        db.TeacherExams.Add(new TeacherExam
        {
            Id = "texam-1",
            ClassroomId = "cls-1",
            TeacherId = "teacher-1",
            SourceAssessmentId = "asm-1",
            Title = "Kiểm tra Toán 12",
            Status = "published",
            PublishResults = true
        });
        db.AssessmentAttempts.Add(new AssessmentAttempt
        {
            Id = "att-1",
            AssessmentId = "asm-1",
            UserId = "student-1",
            CompletionStatus = "completed",
            ScoreScaled = 8.5,
            ScoreRaw = 17,
            ScoreMax = 20,
            SuspendDataJson = "{\"teacherExamId\":\"texam-1\"}",
            StartedAt = DateTimeOffset.UtcNow
        });
        db.AssessmentAttempts.Add(new AssessmentAttempt
        {
            Id = "att-in-progress",
            AssessmentId = "asm-1",
            UserId = "student-1",
            CompletionStatus = "in_progress",
            ScoreScaled = 0,
            ScoreRaw = 0,
            ScoreMax = 20,
            SuspendDataJson = "{\"teacherExamId\":\"texam-1\"}",
            StartedAt = DateTimeOffset.UtcNow
        });
        db.AssessmentAttempts.Add(new AssessmentAttempt
        {
            Id = "att-normalized-score",
            AssessmentId = "asm-1",
            UserId = "student-1",
            CompletionStatus = "completed",
            ScoreScaled = 0.85,
            SuspendDataJson = "{\"teacherExamId\":\"texam-1\"}",
            StartedAt = DateTimeOffset.UtcNow.AddMinutes(-1)
        });
        await db.SaveChangesAsync();

        var service = new TeacherExamResultsService(db);
        var forbidden = await service.ListAsync("texam-1", "teacher-2", false, default);
        Assert.True(forbidden.Found);
        Assert.True(forbidden.Forbidden);

        var allowed = await service.ListAsync("texam-1", "teacher-1", false, default);
        Assert.True(allowed.Found);
        Assert.False(allowed.Forbidden);
        var items = Assert.IsAssignableFrom<IEnumerable<object>>(allowed.Items);
        Assert.Equal(2, items.Count());
        var result = Assert.IsType<TeacherExamResultDto>(items.Single(item => ((TeacherExamResultDto)item).Id == "att-1"));
        Assert.Equal("Nguyễn An", result.StudentName);
        Assert.Equal(8.5, result.ScoreOutOfTen);
        Assert.Equal("completed", result.CompletionStatus);
        var normalizedResult = Assert.IsType<TeacherExamResultDto>(items.Single(item => ((TeacherExamResultDto)item).Id == "att-normalized-score"));
        Assert.Equal(8.5, normalizedResult.ScoreOutOfTen);
    }

    [Fact]
    public async Task CourseExamResultsUseCourseOwnerInsteadOfStaleLegacyTeacherId()
    {
        await using var db = CreateDb();
        db.Users.AddRange(
            new User { Id = "course-owner", Role = "teacher" },
            new User { Id = "legacy-teacher", Role = "teacher" });
        db.TeacherCourses.Add(new TeacherCourse { Id = "course-1", TeacherId = "course-owner", Title = "Course", Status = "approved" });
        db.TeacherExams.Add(new TeacherExam
        {
            Id = "course-exam", CourseId = "course-1", ClassroomId = "old-classroom", TeacherId = "legacy-teacher",
            SourceAssessmentId = "source-1", Title = "Course exam", Status = "published"
        });
        await db.SaveChangesAsync();

        var service = new TeacherExamResultsService(db);
        var owner = await service.ListAsync("course-exam", "course-owner", false, default);
        Assert.True(owner.Found);
        Assert.False(owner.Forbidden);

        var staleTeacher = await service.ListAsync("course-exam", "legacy-teacher", false, default);
        Assert.True(staleTeacher.Found);
        Assert.True(staleTeacher.Forbidden);
    }

    private static StudyAIDbContext CreateDb() => new(new DbContextOptionsBuilder<StudyAIDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString("N")).Options);
}
