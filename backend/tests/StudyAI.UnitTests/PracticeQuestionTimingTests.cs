using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Student;
using StudyAI.Models;

namespace StudyAI.UnitTests;

public sealed class PracticeQuestionTimingTests
{
    private sealed class FixedClock : IClock
    {
        public DateTimeOffset UtcNow => DateTimeOffset.Parse("2026-12-13T00:00:00Z");
    }

    private sealed class TestIds : IIdGenerator
    {
        public string NewId() => Guid.NewGuid().ToString("N");
        public string NewId(string prefix) => $"{prefix}_{NewId()}";
    }

    [Fact]
    public async Task CumulativeQuestionTimeIsIdempotentAndRestoredWithSession()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString("N"))
            .Options;
        await using var db = new StudyAIDbContext(options);
        db.AssessmentAttempts.Add(new AssessmentAttempt
        {
            Id = "session-1",
            UserId = "learner-1",
            AssessmentId = "asmt_exam",
            LessonId = string.Empty,
            SubjectId = "math12",
            CompletionStatus = "in_progress",
            SuspendDataJson = """{"mode":"practice","questionIds":["q1"],"answers":{}}"""
        });
        await db.SaveChangesAsync();
        var service = new StudentPracticeService(db, new FixedClock(), new TestIds());

        await service.SaveAnswerAsync("learner-1", "learner", "session-1", new()
        {
            QuestionId = "q1", Answer = "A", TotalTimeSpentMs = 4_000
        });
        await service.SaveAnswerAsync("learner-1", "learner", "session-1", new()
        {
            QuestionId = "q1", Answer = "A", TotalTimeSpentMs = 4_000
        });
        await service.SaveAnswerAsync("learner-1", "learner", "session-1", new()
        {
            QuestionId = "q1", Answer = "B", TotalTimeSpentMs = 6_000
        });
        await service.SaveAnswerAsync("learner-1", "learner", "session-1", new()
        {
            QuestionId = "q1", Answer = "B", TotalTimeSpentMs = 5_000
        });

        var attempt = await db.AssessmentAttempts.SingleAsync(x => x.Id == "session-1");
        Assert.Equal(6_000, attempt.SessionTimeMs);
        var resumed = await service.GetSessionAsync("learner-1", "learner", "session-1");
        Assert.Equal(6_000, resumed.QuestionTimeSpentMs["q1"]);
        Assert.Equal("B", resumed.SavedAnswers["q1"]);
    }

    [Fact]
    public async Task CumulativeQuestionTimeRejectsUnboundedNewDelta()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString("N"))
            .Options;
        await using var db = new StudyAIDbContext(options);
        db.AssessmentAttempts.Add(new AssessmentAttempt
        {
            Id = "session-2",
            UserId = "learner-1",
            AssessmentId = "asmt_exam",
            LessonId = string.Empty,
            SubjectId = "math12",
            CompletionStatus = "in_progress",
            SuspendDataJson = """{"mode":"practice","questionIds":["q1"],"answers":{},"questionTimeSpentMs":{"q1":1000}}"""
        });
        await db.SaveChangesAsync();
        var service = new StudentPracticeService(db, new FixedClock(), new TestIds());

        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ValidationException>(() =>
            service.SaveAnswerAsync("learner-1", "learner", "session-2", new()
            {
                QuestionId = "q1", Answer = "A", TotalTimeSpentMs = int.MaxValue
            }));

        var attempt = await db.AssessmentAttempts.SingleAsync(x => x.Id == "session-2");
        var resumed = await service.GetSessionAsync("learner-1", "learner", "session-2");
        Assert.Equal(0, attempt.SessionTimeMs);
        Assert.Equal(1_000, resumed.QuestionTimeSpentMs["q1"]);
    }

    [Fact]
    public async Task CumulativeQuestionTimeRejectsNegativeValues()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString("N"))
            .Options;
        await using var db = new StudyAIDbContext(options);
        db.AssessmentAttempts.Add(new AssessmentAttempt
        {
            Id = "session-negative",
            UserId = "learner-1",
            AssessmentId = "asmt_exam",
            LessonId = string.Empty,
            SubjectId = "math12",
            CompletionStatus = "in_progress",
            SuspendDataJson = """{"mode":"practice","questionIds":["q1"],"answers":{}}"""
        });
        await db.SaveChangesAsync();
        var service = new StudentPracticeService(db, new FixedClock(), new TestIds());

        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ValidationException>(() =>
            service.SaveAnswerAsync("learner-1", "learner", "session-negative", new()
            {
                QuestionId = "q1", Answer = "A", TotalTimeSpentMs = -1
            }));

        var attempt = await db.AssessmentAttempts.SingleAsync(x => x.Id == "session-negative");
        Assert.Equal(0, attempt.SessionTimeMs);
    }

    [Fact]
    public async Task CumulativeQuestionTimeRejectsInactiveAttempt()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString("N"))
            .Options;
        await using var db = new StudyAIDbContext(options);
        db.AssessmentAttempts.Add(new AssessmentAttempt
        {
            Id = "session-expired",
            UserId = "learner-1",
            AssessmentId = "asmt_exam",
            LessonId = string.Empty,
            SubjectId = "math12",
            CompletionStatus = "expired",
            SuspendDataJson = """{"mode":"practice","questionIds":["q1"],"answers":{}}"""
        });
        await db.SaveChangesAsync();
        var service = new StudentPracticeService(db, new FixedClock(), new TestIds());

        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ValidationException>(() =>
            service.SaveAnswerAsync("learner-1", "learner", "session-expired", new()
            {
                QuestionId = "q1", Answer = "A", TotalTimeSpentMs = 1_000
            }));

        var attempt = await db.AssessmentAttempts.SingleAsync(x => x.Id == "session-expired");
        Assert.Equal(0, attempt.SessionTimeMs);
    }
}
