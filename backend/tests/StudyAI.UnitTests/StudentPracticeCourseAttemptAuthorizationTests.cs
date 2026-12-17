using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Exceptions;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Student;
using StudyAI.Models;

namespace StudyAI.UnitTests;

public sealed class StudentPracticeCourseAttemptAuthorizationTests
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
    public async Task CourseExamResultIsVisibleOnlyToPersistedCourseOwner()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString("N"))
            .Options;
        await using var db = new StudyAIDbContext(options);
        db.Users.AddRange(
            new User { Id = "course-owner", Role = "teacher", Email = "owner@example.test" },
            new User { Id = "other-teacher", Role = "teacher", Email = "other@example.test" },
            new User { Id = "learner", Role = "learner", Email = "learner@example.test" });
        db.TeacherCourses.Add(new TeacherCourse
        {
            Id = "course", TeacherId = "course-owner", Title = "Toán 12", Status = "approved"
        });
        db.TeacherExams.Add(new TeacherExam
        {
            Id = "course-exam", CourseId = "course", TeacherId = "other-teacher",
            Title = "Đề cuối kỳ", Status = "published"
        });
        db.CourseEnrollments.Add(new CourseEnrollment
        {
            CourseId = "course", StudentId = "learner", TeacherId = "course-owner", Status = "active"
        });
        db.AssessmentAttempts.AddRange(
            CompletedAttempt("course-attempt", "{\"mode\":\"exam\",\"teacherExamId\":\"course-exam\",\"questionIds\":[]}"),
            CompletedAttempt("self-study-attempt", "{\"mode\":\"practice\",\"questionIds\":[]}"));
        await db.SaveChangesAsync();

        var service = new StudentPracticeService(db, new FixedClock(), new TestIds());

        var courseResult = await service.GetResultByIdAsync("course-owner", "teacher", "course-attempt");
        Assert.Equal("course-attempt", courseResult.ResultId);

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            service.GetResultByIdAsync("other-teacher", "teacher", "course-attempt"));
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            service.GetResultByIdAsync("course-owner", "teacher", "self-study-attempt"));
    }

    [Fact]
    public async Task DetailedPracticeTimingIsVisibleOnlyToTheAttemptOwner()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString("N"))
            .Options;
        await using var db = new StudyAIDbContext(options);
        db.TeacherCourses.Add(new TeacherCourse
        {
            Id = "course", TeacherId = "course-owner", Title = "Toán 12", Status = "approved"
        });
        db.TeacherExams.Add(new TeacherExam
        {
            Id = "course-exam", CourseId = "course", TeacherId = "course-owner",
            Title = "Đề cuối kỳ", Status = "published", PublishResults = true
        });
        db.ContentQuestions.Add(new ContentQuestion
        {
            Id = "q1", SubjectId = "math12", Prompt = "Câu hỏi", OptionsJson = "[\"A\"]",
            CorrectAnswer = "A", Type = "multiple-choice", Difficulty = "easy", Status = "published"
        });
        db.AssessmentAttempts.AddRange(
            new AssessmentAttempt
            {
                Id = "active-course-attempt", UserId = "learner", AssessmentId = "course-exam",
                LessonId = string.Empty, SubjectId = "math12", CompletionStatus = "in_progress",
                SuspendDataJson = """{"mode":"exam","teacherExamId":"course-exam","questionIds":["q1"],"questionTimeSpentMs":{"q1":5000}}"""
            },
            new AssessmentAttempt
            {
                Id = "completed-course-attempt", UserId = "learner", AssessmentId = "course-exam",
                LessonId = string.Empty, SubjectId = "math12", CompletionStatus = "completed",
                SessionTimeMs = 12_000, ScoreMax = 1, ScoreRaw = 1, ScoreScaled = 10,
                SuspendDataJson = """{"mode":"exam","teacherExamId":"course-exam","questionIds":["q1"],"questionTimeSpentMs":{"q1":5000},"resultBreakdown":[{"QuestionId":"q1","TimeSpentMs":5000,"IsCorrect":true}]}"""
            });
        await db.SaveChangesAsync();

        var service = new StudentPracticeService(db, new FixedClock(), new TestIds());

        var teacherSession = await service.GetSessionAsync("course-owner", "teacher", "active-course-attempt");
        Assert.Empty(teacherSession.QuestionTimeSpentMs);
        var learnerSession = await service.GetSessionAsync("learner", "learner", "active-course-attempt");
        Assert.Equal(5_000, learnerSession.QuestionTimeSpentMs["q1"]);

        var teacherResult = await service.GetResultByIdAsync("course-owner", "teacher", "completed-course-attempt");
        Assert.Equal(0, teacherResult.TimeSpentSeconds);
        Assert.Equal(0, teacherResult.Questions.Single().TimeSpentMs);
        var learnerResult = await service.GetResultByIdAsync("learner", "learner", "completed-course-attempt");
        Assert.Equal(12, learnerResult.TimeSpentSeconds);
        Assert.Equal(5_000, learnerResult.Questions.Single().TimeSpentMs);
    }

    private static AssessmentAttempt CompletedAttempt(string id, string suspendDataJson) => new()
    {
        Id = id,
        UserId = "learner",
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
