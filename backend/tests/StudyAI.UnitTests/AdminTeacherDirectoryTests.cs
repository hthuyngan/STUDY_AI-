using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Admin;
using StudyAI.Models;

namespace StudyAI.UnitTests;

public sealed class AdminTeacherDirectoryTests
{
    [Fact]
    public async Task ContentTeacherDirectoryCountsAndPagesAfterServerSideFilters()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase($"content-teachers-{Guid.NewGuid():N}")
            .Options;
        await using var db = new StudyAIDbContext(options);
        db.Users.AddRange(
            new User { Id = "teacher-a", Role = "teacher", Status = "active", DisplayName = "An", Grade = "12" },
            new User { Id = "teacher-b", Role = "teacher", Status = "active", DisplayName = "Bình", Grade = "12" },
            new User { Id = "teacher-c", Role = "teacher", Status = "suspended", DisplayName = "Chi", Grade = "12" },
            new User { Id = "learner-a", Role = "learner", Status = "active", DisplayName = "Không phải giáo viên", Grade = "12" });
        await db.SaveChangesAsync();
        var service = new AdminTeachersService(db, null!, null!, new SystemClock(), null!);

        var page = await service.GetContentTeachersPageAsync(null, "active", "12", page: 2, pageSize: 1, CancellationToken.None);

        Assert.Equal(2, page.TotalCount);
        Assert.Equal(2, page.Page);
        Assert.Equal("teacher-b", Assert.Single(page.Items).Id);
        var kpis = await service.GetTeacherKpisAsync();
        Assert.Equal(3, kpis.TotalTeachers);
        Assert.Equal(2, kpis.ActiveTeaching);
        Assert.Equal(1, kpis.PendingOrLeave);
    }
}
