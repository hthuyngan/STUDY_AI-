using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Data;
using StudyAI.Features.Payments;
using StudyAI.Models;

namespace StudyAI.IntegrationTests;

public sealed class CourseEnrollmentDatesIntegrationTests(StudyAIApiFixture fixture) : IClassFixture<StudyAIApiFixture>
{
    [Fact]
    public async Task SqlEnrollmentAcceptsBeforeTeachingStartsAndRejectsAfterTeachingEndsAtomically()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseEnrollmentDatesIntegrationTests));
        Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);
        var suffix = Guid.NewGuid().ToString("N");
        var teacherId = $"date-teacher-{suffix}";
        var studentId = $"date-student-{suffix}";
        db.Users.AddRange(
            new User { Id = teacherId, Role = "teacher", Email = $"{teacherId}@example.test" },
            new User { Id = studentId, Role = "learner", Email = $"{studentId}@example.test" });
        var futureCourseId = $"date-future-{suffix}";
        var endedCourseId = $"date-ended-{suffix}";
        db.TeacherCourses.AddRange(
            new TeacherCourse { Id = futureCourseId, TeacherId = teacherId, Title = "Upcoming teaching", Status = "approved", PriceVnd = 100, StartDate = DateTimeOffset.UtcNow.AddDays(3) },
            new TeacherCourse { Id = endedCourseId, TeacherId = teacherId, Title = "Ended teaching", Status = "approved", PriceVnd = 100, EndDate = DateTimeOffset.UtcNow.AddDays(-1) });
        db.Wallets.Add(new Wallet { Id = $"wal_{suffix}", UserId = studentId, BalanceVnd = 300, TotalDepositedVnd = 300, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow });
        await db.SaveChangesAsync();

        var finance = new CourseFinanceService(db);
        var enrollment = await finance.EnrollAsync(studentId, futureCourseId, default);
        await Assert.ThrowsAsync<InvalidOperationException>(() => finance.EnrollAsync(studentId, endedCourseId, default));

        Assert.Equal("active", enrollment.Status);
        Assert.Equal(200m, await db.Wallets.Where(w => w.UserId == studentId).Select(w => w.BalanceVnd).SingleAsync());
        Assert.Equal(new[] { futureCourseId }, await db.CourseEnrollments.Where(e => e.StudentId == studentId).Select(e => e.CourseId).ToArrayAsync());
        Assert.Equal(1, await db.WalletTransactions.CountAsync(t => t.UserId == studentId));
    }
}
