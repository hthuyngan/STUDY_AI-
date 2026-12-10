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
            new User { Id = "student-1", Role = "learner" });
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
        await db.SaveChangesAsync();

        var service = new TeacherExamResultsService(db);
        var forbidden = await service.ListAsync("texam-1", "teacher-2", false, default);
        Assert.True(forbidden.Found);
        Assert.True(forbidden.Forbidden);

        var allowed = await service.ListAsync("texam-1", "teacher-1", false, default);
        Assert.True(allowed.Found);
        Assert.False(allowed.Forbidden);
        var items = Assert.IsAssignableFrom<IEnumerable<object>>(allowed.Items);
        Assert.Single(items);
    }

    private static StudyAIDbContext CreateDb() => new(new DbContextOptionsBuilder<StudyAIDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString("N")).Options);
}
