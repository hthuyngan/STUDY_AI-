using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Features.Student;
using StudyAI.Models;
using Xunit;

namespace StudyAI.UnitTests;

public sealed class StudentSectionBookmarksRegressionTests
{
    private sealed class FixedClock : IClock
    {
        public DateTimeOffset UtcNow { get; } = new(2026, 12, 9, 8, 0, 0, TimeSpan.Zero);
        public DateTimeOffset Now => UtcNow;
    }

    private sealed class TestIdGenerator : IIdGenerator
    {
        public string NewId() => Guid.NewGuid().ToString("N");
        public string NewId(string prefix) => $"{prefix}_{Guid.NewGuid():N}";
    }

    private static StudyAIDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase($"BookmarksRegression_{Guid.NewGuid():N}")
            .Options;
        return new StudyAIDbContext(options);
    }

    [Fact]
    public async Task TwoStudentsBookmarkSameLesson_BothSucceed_AndUnbookmarkingOneDoesNotAffectOther()
    {
        await using var db = CreateDb();
        db.ContentSubjects.Add(new ContentSubject { Id = "sub_math12", Code = "MATH12", Name = "Toán 12", Grade = "12" });
        db.ContentChapters.Add(new ContentChapter { Id = "chp_1", SubjectId = "sub_math12", Code = "CH1", Title = "Chương 1", Status = "published" });
        db.ContentLessons.Add(new ContentLesson { Id = "les_shared", ChapterId = "chp_1", Title = "Bài 1", Status = "published" });
        db.Users.AddRange(
            new User { Id = "stu_1", Email = "stu1@studyai.test", EmailNormalized = "STU1@STUDYAI.TEST", DisplayName = "HS 1", Role = "learner", Status = "active" },
            new User { Id = "stu_2", Email = "stu2@studyai.test", EmailNormalized = "STU2@STUDYAI.TEST", DisplayName = "HS 2", Role = "learner", Status = "active" });
        await db.SaveChangesAsync();

        var service = new StudentSectionBookmarksService(db, new FixedClock(), new TestIdGenerator());
        var dto = new ToggleBookmarkRequestDto
        {
            LessonId = "les_shared",
            SectionId = "lesson",
            SectionTitle = "Bài 1",
            LessonTitle = "Bài 1",
            SubjectId = "sub_math12",
            SubjectName = "Toán 12"
        };

        // 1. Both students bookmark the exact same lesson & section
        var res1 = await service.ToggleBookmarkAsync("stu_1", dto);
        var res2 = await service.ToggleBookmarkAsync("stu_2", dto);

        Assert.True(res1.Bookmarked);
        Assert.True(res2.Bookmarked);
        Assert.NotNull(res1.Bookmark);
        Assert.NotNull(res2.Bookmark);
        Assert.NotEqual(res1.Bookmark!.Id, res2.Bookmark!.Id);

        Assert.Single(await service.GetBookmarksAsync("stu_1", "les_shared"));
        Assert.Single(await service.GetBookmarksAsync("stu_2", "les_shared"));

        // 2. Student 1 unbookmarks; Student 2's bookmark must remain untouched
        var unbookmarked = await service.ToggleBookmarkAsync("stu_1", dto);
        Assert.False(unbookmarked.Bookmarked);

        Assert.Empty(await service.GetBookmarksAsync("stu_1", "les_shared"));
        var stu2After = await service.GetBookmarksAsync("stu_2", "les_shared");
        Assert.Single(stu2After);
        Assert.Equal("les_shared", stu2After[0].LessonId);
    }
}
