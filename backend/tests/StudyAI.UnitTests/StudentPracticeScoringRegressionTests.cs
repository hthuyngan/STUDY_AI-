using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Student;
using StudyAI.Models;

namespace StudyAI.UnitTests;

public class StudentPracticeScoringRegressionTests
{
    private sealed class FixedClock(DateTimeOffset utcNow) : IClock
    {
        public DateTimeOffset UtcNow { get; } = utcNow;
    }

    private sealed class TestIds : IIdGenerator
    {
        public string NewId() => Guid.NewGuid().ToString("N");
        public string NewId(string prefix) => $"{prefix}_{NewId()}";
    }

    [Fact]
    public async Task SubmitSession_PersistsQuestionCountAsMaximumForLegacySession()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString("N"))
            .Options;
        await using var db = new StudyAIDbContext(options);
        var started = DateTimeOffset.Parse("2026-12-09T10:00:00Z");
        var attempt = new AssessmentAttempt
        {
            Id = "attempt-1",
            UserId = "student-1",
            SubjectId = "math12",
            AssessmentId = "asmt_practice",
            LessonId = string.Empty,
            StartedAt = started,
            CompletionStatus = "in_progress",
            ScoreMax = 1,
            SuspendDataJson = "{\"mode\":\"practice\",\"questionIds\":[\"q1\",\"q2\"]}"
        };
        db.AssessmentAttempts.Add(attempt);
        db.ContentQuestions.AddRange(
            new ContentQuestion { Id = "q1", Prompt = "Question 1", CorrectAnswer = "A", Type = "multiple-choice", OptionsJson = "[\"A\",\"B\"]" },
            new ContentQuestion { Id = "q2", Prompt = "Question 2", CorrectAnswer = "B", Type = "multiple-choice", OptionsJson = "[\"A\",\"B\"]" });
        await db.SaveChangesAsync();

        var service = new StudentPracticeService(db, new FixedClock(started.AddMinutes(5)), new TestIds());
        await service.SubmitSessionAsync(
            "student-1",
            "learner",
            "attempt-1",
            new SubmitPracticeSessionRequest { Answers = new Dictionary<string, string> { ["q1"] = "A", ["q2"] = "B" } });

        Assert.Equal(2, attempt.ScoreMax);
        Assert.Equal(2, attempt.ScoreRaw);
        Assert.Equal(10, attempt.ScoreScaled);
    }
}
