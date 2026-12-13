using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Data;
using StudyAI.Features.Payments;
using StudyAI.Models;

namespace StudyAI.IntegrationTests;

public sealed class CourseEnrollmentDatesIntegrationTests(StudyAIApiFixture fixture) : IClassFixture<StudyAIApiFixture>
{
    [Fact]
    public async Task ConcurrentPaidEnrollmentForSameLearnerChargesAndCreatesEnrollmentOnce()
    {
        using (var seedScope = fixture.Services.CreateScope())
        {
            var db = seedScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseEnrollmentDatesIntegrationTests));
            Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);
            var suffix = Guid.NewGuid().ToString("N");
            var teacherId = $"race-teacher-{suffix}";
            var studentId = $"race-student-{suffix}";
            var courseId = $"race-course-{suffix}";
            db.Users.AddRange(
                new User { Id = teacherId, Role = "teacher", Email = $"{teacherId}@example.test" },
                new User { Id = studentId, Role = "learner", Email = $"{studentId}@example.test" });
            db.TeacherCourses.Add(new TeacherCourse { Id = courseId, TeacherId = teacherId, Title = "Concurrent enrollment", Status = "approved", PriceVnd = 100 });
            db.Wallets.Add(new Wallet { Id = $"wal_{suffix}", UserId = studentId, BalanceVnd = 150, TotalDepositedVnd = 150, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow });
            await db.SaveChangesAsync();

            var results = await Task.WhenAll(EnrollAsync(studentId, courseId), EnrollAsync(studentId, courseId));
            Assert.Equal(results[0].Id, results[1].Id);
            Assert.Equal(1, await db.CourseEnrollments.CountAsync(e => e.CourseId == courseId && e.StudentId == studentId && e.Status == "active"));
            Assert.Equal(50m, await db.Wallets.Where(w => w.UserId == studentId).Select(w => w.BalanceVnd).SingleAsync());
            Assert.Equal(1, await db.WalletTransactions.CountAsync(t => t.UserId == studentId && t.Type == "debit"));
        }
    }

    [Fact]
    public async Task ConcurrentPaidEnrollmentsCannotExceedLastSeatOrChargeLoser()
    {
        using (var seedScope = fixture.Services.CreateScope())
        {
            var db = seedScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseEnrollmentDatesIntegrationTests));
            Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);
            var suffix = Guid.NewGuid().ToString("N");
            var teacherId = $"capacity-teacher-{suffix}";
            var firstStudentId = $"capacity-first-{suffix}";
            var secondStudentId = $"capacity-second-{suffix}";
            var courseId = $"capacity-course-{suffix}";
            db.Users.AddRange(
                new User { Id = teacherId, Role = "teacher", Email = $"{teacherId}@example.test" },
                new User { Id = firstStudentId, Role = "learner", Email = $"{firstStudentId}@example.test" },
                new User { Id = secondStudentId, Role = "learner", Email = $"{secondStudentId}@example.test" });
            db.TeacherCourses.Add(new TeacherCourse { Id = courseId, TeacherId = teacherId, Title = "Last seat", Status = "approved", PriceVnd = 100, MaxStudents = 1 });
            db.Wallets.AddRange(
                new Wallet { Id = $"wal_{Guid.NewGuid():N}", UserId = firstStudentId, BalanceVnd = 150, TotalDepositedVnd = 150, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow },
                new Wallet { Id = $"wal_{Guid.NewGuid():N}", UserId = secondStudentId, BalanceVnd = 150, TotalDepositedVnd = 150, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow });
            await db.SaveChangesAsync();

            var results = await Task.WhenAll(TryEnrollAsync(firstStudentId, courseId), TryEnrollAsync(secondStudentId, courseId));
            Assert.Single(results, success => success);
            Assert.Single(results, success => !success);
            Assert.Equal(1, await db.CourseEnrollments.CountAsync(e => e.CourseId == courseId && (e.Status == "active" || e.Status == "settled")));
            Assert.Equal(1, await db.WalletTransactions.CountAsync(t => (t.UserId == firstStudentId || t.UserId == secondStudentId) && t.Type == "debit"));
            Assert.Equal(200m, await db.Wallets.Where(w => w.UserId == firstStudentId || w.UserId == secondStudentId).SumAsync(w => w.BalanceVnd));
        }
    }

    private async Task<CourseEnrollment> EnrollAsync(string studentId, string courseId)
    {
        using var scope = fixture.Services.CreateScope();
        return await new CourseFinanceService(scope.ServiceProvider.GetRequiredService<StudyAIDbContext>())
            .EnrollAsync(studentId, courseId, default);
    }

    private async Task<bool> TryEnrollAsync(string studentId, string courseId)
    {
        try
        {
            await EnrollAsync(studentId, courseId);
            return true;
        }
        catch (InvalidOperationException) { return false; }
    }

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
