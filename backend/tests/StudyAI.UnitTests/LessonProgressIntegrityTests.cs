using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Student;
using StudyAI.Models;

namespace StudyAI.UnitTests;

public class LessonProgressIntegrityTests
{
    [Fact]
    public async Task CompletionCannotForgeAssessmentAndSurvivesReload()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        var service = new StudentProgressService(db, new SystemClock());
        var result = await service.PutLessonProgressAsync("student", "student", false, "lesson", new LessonProgressCreateOrUpdateDto {
            SubjectId = "sub_math12", ContentProgress = 100, OverallProgress = 100,
            AssessmentStatus = "completed", AssessmentAttemptId = "forged", AssessmentScore = 1,
            CompletedSectionIds = ["lesson"]
        });
        Assert.Equal(100, result.ContentProgress);
        Assert.Equal(0, result.OverallProgress);
        Assert.Equal("not-attempted", result.AssessmentStatus);
        Assert.Null(result.AssessmentAttemptId);
        db.ChangeTracker.Clear();
        var reloaded = await service.GetSingleProgressAsync("student", "student", false, "lesson");
        Assert.Equal("not-attempted", reloaded.AssessmentStatus);
        Assert.Equal(100, reloaded.ContentProgress);

        db.AssessmentAttempts.Add(new AssessmentAttempt { Id = "real", UserId = "student", LessonId = "lesson", IsFinalized = true, CompletionStatus = "completed", FinalizedAt = DateTimeOffset.UtcNow, ScoreScaled = 0.8 });
        await db.SaveChangesAsync();
        result = await service.PutLessonProgressAsync("student", "student", false, "lesson", new LessonProgressCreateOrUpdateDto { SubjectId = "sub_math12", ContentProgress = 0 });
        Assert.Equal("completed", result.AssessmentStatus);
        Assert.Equal("real", result.AssessmentAttemptId);
        Assert.Equal(0.8, result.AssessmentScore);
        Assert.Equal(100, result.ContentProgress);
        Assert.Equal(100, result.OverallProgress);
        Assert.Contains("lesson", result.CompletedSectionIds);
    }
}
