using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using StudyAI.Data;
using StudyAI.Features.Payments;
using StudyAI.Models;

namespace StudyAI.UnitTests;

public sealed class FinancialServiceTests
{
    [Fact]
    public async Task TeacherCourseRosterReturnsMinimalStudentDisplayDataAndLocalizedStates()
    {
        await using var db = CreateDb();
        db.Users.AddRange(
            new User { Id = "roster-teacher", Role = "teacher", Email = "teacher@example.test" },
            new User { Id = "roster-active", Role = "learner", Email = "active@example.test", DisplayName = "An", Grade = "12" },
            new User { Id = "roster-settled", Role = "learner", Email = "settled@example.test", DisplayName = "Bình" },
            new User { Id = "roster-refunded", Role = "learner", Email = "refunded@example.test", DisplayName = "Chi" });
        db.TeacherCourses.Add(new TeacherCourse
        {
            Id = "roster-course", TeacherId = "roster-teacher", Title = "Toán 12", Status = "approved"
        });
        db.CourseEnrollments.AddRange(
            new CourseEnrollment { CourseId = "roster-course", StudentId = "roster-active", TeacherId = "roster-teacher", Status = "active", TuitionVnd = 1200, EnrolledAt = DateTimeOffset.Parse("2026-12-01T00:00:00Z") },
            new CourseEnrollment { CourseId = "roster-course", StudentId = "roster-settled", TeacherId = "roster-teacher", Status = "settled", TuitionVnd = 1200, EnrolledAt = DateTimeOffset.Parse("2026-12-02T00:00:00Z") },
            new CourseEnrollment { CourseId = "roster-course", StudentId = "roster-refunded", TeacherId = "roster-teacher", Status = "refunded", TuitionVnd = 1200, EnrolledAt = DateTimeOffset.Parse("2026-12-03T00:00:00Z") });
        await db.SaveChangesAsync();

        var roster = await new CourseFinanceService(db).ListForTeacherAsync("roster-teacher", "roster-course", default);

        Assert.Equal(new[] { "An", "Bình", "Chi" }, roster.Select(item => item.StudentName));
        Assert.Equal(new[] { "12", null, null }, roster.Select(item => item.StudentGrade));
        Assert.Equal(new[] { "active", "settled", "refunded" }, roster.Select(item => item.Status));
        Assert.All(roster, item => Assert.Equal(1200m, item.TuitionVnd));
        var responseFields = typeof(CourseEnrollmentRosterItem).GetProperties().Select(property => property.Name);
        Assert.DoesNotContain("StudentId", responseFields);
        Assert.DoesNotContain("Email", responseFields);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            new CourseFinanceService(db).ListForTeacherAsync("someone-else", "roster-course", default));
    }

    [Fact]
    public async Task CourseEnrollmentDoesNotDependOnLegacyClassroomLifecycle()
    {
        await using var db = CreateDb();
        db.Classrooms.Add(new Classroom { Id = "class-inactive", TeacherId = "teacher", Name = "Class", Status = "archived" });
        db.TeacherCourses.Add(new TeacherCourse { Id = "course-inactive", TeacherId = "teacher", Title = "Course", Status = "approved", PriceVnd = 100, ClassroomId = "class-inactive" });
        db.Wallets.Add(new Wallet { Id = "wallet-inactive", UserId = "student", BalanceVnd = 200 });
        await db.SaveChangesAsync();

        var enrollment = await new CourseFinanceService(db).EnrollAsync("student", "course-inactive", default);
        Assert.Equal("course-inactive", enrollment.CourseId);
        Assert.Equal(100m, (await db.Wallets.SingleAsync()).BalanceVnd);
        Assert.Single(await db.CourseEnrollments.ToListAsync());
        Assert.Single(await db.WalletTransactions.ToListAsync());
    }

    [Fact]
    public async Task CourseEnrollmentAllowsBeforeTeachingStartsButRejectsEndedCoursesWithoutChargingAgain()
    {
        await using var db = CreateDb();
        db.Users.Add(new User { Id = "date-student", Role = "learner" });
        db.TeacherCourses.AddRange(
            new TeacherCourse { Id = "future-course", TeacherId = "date-teacher", Title = "Future", Status = "approved", PriceVnd = 10, StartDate = DateTimeOffset.UtcNow.AddDays(1) },
            new TeacherCourse { Id = "ended-course", TeacherId = "date-teacher", Title = "Ended", Status = "approved", PriceVnd = 10, EndDate = DateTimeOffset.UtcNow.AddDays(-1) });
        db.Wallets.Add(new Wallet { Id = "date-wallet", UserId = "date-student", BalanceVnd = 100 });
        await db.SaveChangesAsync();

        var service = new CourseFinanceService(db);
        var futureEnrollment = await service.EnrollAsync("date-student", "future-course", default);
        Assert.Equal("future-course", futureEnrollment.CourseId);
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.EnrollAsync("date-student", "ended-course", default));

        Assert.Equal(90m, (await db.Wallets.SingleAsync()).BalanceVnd);
        Assert.Single(await db.CourseEnrollments.ToListAsync());
        Assert.Single(await db.WalletTransactions.ToListAsync());
    }

    [Fact]
    public async Task AmountValidationRejectsFractionalAndExcessiveVnd()
    {
        await using var db = CreateDb();
        var service = new FinancialService(db);
        await Assert.ThrowsAsync<ArgumentOutOfRangeException>(() => service.CreateTopUpAsync("user", 1.5m, "key-1", default));
        await Assert.ThrowsAsync<ArgumentOutOfRangeException>(() => service.CreateTopUpAsync("user", 100_000_001m, "key-2", default));
    }

    [Fact]
    public async Task WalletInitializationCreatesZeroBalance()
    {
        await using var db = CreateDb();
        var service = new FinancialService(db);
        var wallet = await service.GetOrCreateWalletAsync("user-a", default);
        await db.SaveChangesAsync();
        Assert.Equal(0m, wallet.BalanceVnd);
        Assert.Equal("user-a", (await db.Wallets.SingleAsync()).UserId);
    }

    [Fact]
    public async Task ReconciliationFindsLedgerMismatch()
    {
        await using var db = CreateDb();
        db.Wallets.Add(new Wallet { Id = "w1", UserId = "u1", BalanceVnd = 300 });
        await db.SaveChangesAsync();
        var result = await new FinancialService(db).ReconcileAsync(default);
        Assert.Contains("discrepancies", result.ToString());
    }

    [Fact]
    public async Task WalletDebitIsIdempotentAndCannotOverdraw()
    {
        await using var db = CreateDb();
        db.Users.Add(new User { Id = "u-wallet", Role = "learner" });
        db.Wallets.Add(new Wallet { Id = "w-wallet", UserId = "u-wallet", BalanceVnd = 120 });
        await db.SaveChangesAsync();
        var service = new FinancialService(db);
        await service.DebitAsync("u-wallet", 100, "order:1", "purchase", default);
        await service.DebitAsync("u-wallet", 100, "order:1", "purchase retry", default);
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.DebitAsync("u-wallet", 30, "order:2", "purchase", default));
        Assert.Equal(20m, (await db.Wallets.SingleAsync()).BalanceVnd);
        Assert.Equal(1, await db.WalletTransactions.CountAsync());
    }

    [Fact]
    public async Task CourseEnrollmentChargesOnceAndSettlementCreditsTeacherOnce()
    {
        await using var db = CreateDb();
        db.Users.AddRange(new User { Id = "student-course", Role = "learner" }, new User { Id = "teacher-course", Role = "teacher" });
        db.TeacherCourses.Add(new TeacherCourse { Id = "course-paid", TeacherId = "teacher-course", Title = "Paid", PriceVnd = 250, Status = "approved" });
        db.Wallets.Add(new Wallet { Id = "wallet-course", UserId = "student-course", BalanceVnd = 500 });
        await db.SaveChangesAsync();
        var service = new CourseFinanceService(db);

        var enrollment = await service.EnrollAsync("student-course", "course-paid", default);
        var retry = await service.EnrollAsync("student-course", "course-paid", default);
        Assert.Equal(enrollment.Id, retry.Id);
        Assert.Equal(250m, enrollment.TuitionVnd);
        Assert.Equal(250m, (await db.Wallets.SingleAsync(x => x.UserId == "student-course")).BalanceVnd);
        Assert.Single(await db.WalletTransactions.ToListAsync());

        await service.CompleteCourseAsync("teacher-course", "course-paid", default);
        await service.CompleteCourseAsync("teacher-course", "course-paid", default);
        Assert.Equal("settled", (await db.CourseEnrollments.SingleAsync()).Status);
        Assert.Equal(250m, (await db.Wallets.SingleAsync(x => x.UserId == "teacher-course")).BalanceVnd);
        Assert.Equal(2, await db.WalletTransactions.CountAsync());
    }

    [Fact]
    public async Task CourseCompletionCreditsTeacherOnceAcrossMultipleEnrollmentsWithoutPriorWallet()
    {
        await using var db = CreateDb();
        db.Users.AddRange(
            new User { Id = "s1", Role = "learner" },
            new User { Id = "s2", Role = "learner" },
            new User { Id = "t1", Role = "teacher" });
        db.TeacherCourses.Add(new TeacherCourse { Id = "c-multi", TeacherId = "t1", Title = "Multi", PriceVnd = 150, Status = "approved" });
        db.Wallets.AddRange(
            new Wallet { Id = "ws1", UserId = "s1", BalanceVnd = 200 },
            new Wallet { Id = "ws2", UserId = "s2", BalanceVnd = 200 });
        await db.SaveChangesAsync();
        var service = new CourseFinanceService(db);

        await service.EnrollAsync("s1", "c-multi", default);
        await service.EnrollAsync("s2", "c-multi", default);
        await service.CompleteCourseAsync("t1", "c-multi", default);

        var teacherWallet = await db.Wallets.SingleAsync(x => x.UserId == "t1");
        Assert.Equal(300m, teacherWallet.BalanceVnd);
        Assert.Equal(2, await db.CourseEnrollments.CountAsync(x => x.Status == "settled"));
        Assert.Equal(4, await db.WalletTransactions.CountAsync());
    }

    [Fact]
    public async Task CourseCancellationRefundsStudentAndPreventsReEnrollment()
    {
        await using var db = CreateDb();
        db.Users.AddRange(new User { Id = "student-refund", Role = "learner" }, new User { Id = "teacher-refund", Role = "teacher" });
        db.TeacherCourses.Add(new TeacherCourse { Id = "course-refund", TeacherId = "teacher-refund", Title = "Refund", PriceVnd = 100, Status = "approved" });
        db.Wallets.Add(new Wallet { Id = "wallet-refund", UserId = "student-refund", BalanceVnd = 100 });
        await db.SaveChangesAsync();
        var service = new CourseFinanceService(db);
        await service.EnrollAsync("student-refund", "course-refund", default);
        await service.CancelCourseAsync("teacher-refund", "course-refund", default);
        await service.CancelCourseAsync("teacher-refund", "course-refund", default);
        Assert.Equal(100m, (await db.Wallets.SingleAsync(x => x.UserId == "student-refund")).BalanceVnd);
        Assert.Equal("refunded", (await db.CourseEnrollments.SingleAsync()).Status);
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.EnrollAsync("student-refund", "course-refund", default));
        Assert.Equal(2, await db.WalletTransactions.CountAsync());
    }

    [Fact]
    public async Task DemoTopUpConfirmationCreditsExactlyOnceAndKeepsDemoMarker()
    {
        await using var db = CreateDb();
        db.Users.Add(new User { Id = "u-demo", Role = "learner" });
        await db.SaveChangesAsync();
        var service = new FinancialService(db);
        var order = await service.CreateDemoTopUpAsync("u-demo", 9000, "demo-key-1", default);
        var retry = await service.CreateDemoTopUpAsync("u-demo", 9000, "demo-key-1", default);
        Assert.Equal(order.Id, retry.Id);
        Assert.Equal("{\"mode\":\"demo\"}", order.PaymentSnapshot);
        await service.ConfirmDemoTopUpAsync("u-demo", order.Id, default);
        await service.ConfirmDemoTopUpAsync("u-demo", order.Id, default);
        Assert.Equal(9000m, (await db.Wallets.SingleAsync()).BalanceVnd);
        Assert.Single(await db.WalletTransactions.ToListAsync());
    }

    [Fact]
    public async Task DemoWithdrawalFailureReturnsHeldFundsAndUnknownKeepsThemReserved()
    {
        await using var db = CreateDb();
        db.Users.Add(new User { Id = "u-withdraw", Role = "learner" });
        db.Wallets.Add(new Wallet { Id = "w-withdraw", UserId = "u-withdraw", BalanceVnd = 1000 });
        await db.SaveChangesAsync();
        var service = new FinancialService(db);

        var failed = await service.RequestDemoWithdrawalAsync("u-withdraw", 300, "Demo Bank", "12345", "NGUYEN VAN A", "withdraw-1", default);
        await service.ResolveDemoWithdrawalAsync("u-withdraw", failed.Id, "failed", default);
        Assert.Equal(1000m, (await db.Wallets.SingleAsync()).BalanceVnd);
        Assert.Equal(2, await db.WalletTransactions.CountAsync());

        var unknown = await service.RequestDemoWithdrawalAsync("u-withdraw", 200, "Demo Bank", "12345", "NGUYEN VAN A", "withdraw-2", default);
        await service.ResolveDemoWithdrawalAsync("u-withdraw", unknown.Id, "unknown", default);
        Assert.Equal("unknown", (await db.WalletWithdrawals.SingleAsync(x => x.Id == unknown.Id)).Status);
        Assert.Equal(800m, (await db.Wallets.SingleAsync()).BalanceVnd);
        Assert.Equal(3, await db.WalletTransactions.CountAsync());
    }

    [Fact]
    public async Task WalletSubscriptionPurchaseActivatesExactlyOnce()
    {
        await using var db = CreateDb();
        db.Users.Add(new User { Id = "u-plan", Role = "learner" });
        db.SubscriptionPlans.Add(new SubscriptionPlan { Id = "paid", Name = "Paid", PriceVndMonthly = 80, DailyAiRequestLimit = 30, BenefitsJson = "[\"benefit\"]" });
        db.Wallets.Add(new Wallet { Id = "w-plan", UserId = "u-plan", BalanceVnd = 100 });
        await db.SaveChangesAsync();
        var service = new FinancialService(db);
        var first = await service.BuyWithWalletAsync("u-plan", "paid", "request-1", default);
        var retry = await service.BuyWithWalletAsync("u-plan", "paid", "request-1", default);
        Assert.Equal(first.Id, retry.Id);
        Assert.Equal(20m, (await db.Wallets.SingleAsync()).BalanceVnd);
        Assert.Single(await db.UserSubscriptions.ToListAsync());
        Assert.Single(await db.SubscriptionPurchases.ToListAsync());
        Assert.Contains("benefit", (await db.UserSubscriptions.SingleAsync()).BenefitsSnapshotJson);
    }

    [Fact]
    public async Task SubscriptionOrderUsesAuthoritativePlanPriceAndSnapshotsBenefits()
    {
        await using var db = CreateDb();
        db.Users.Add(new User { Id = "u-order", Role = "learner" });
        db.SubscriptionPlans.Add(new SubscriptionPlan { Id = "paid", Name = "Paid", PriceVndMonthly = 12345, DailyAiRequestLimit = 30, BenefitsJson = "[\"snapshot\"]" });
        db.BankAccountConfigs.Add(new BankAccountConfig { Id = 1, BankBin = "970415", AccountNumber = "123456", AccountHolder = "AITUTOR", IsActive = true });
        await db.SaveChangesAsync();
        var order = await new FinancialService(db).CreateSubscriptionOrderAsync("u-order", "paid", "idem-1", default);
        Assert.Equal(12345m, order.AmountVnd);
        Assert.Equal(30, order.DurationDaysSnapshot);
        Assert.Contains("snapshot", order.BenefitsJsonSnapshot);
    }

    [Fact]
    public async Task LateTransferRequiresAdminRecordedEvidenceAndExplicitResolution()
    {
        await using var db = CreateDb();
        db.Users.Add(new User { Id = "u-late", Role = "learner" });
        db.PaymentOrders.Add(new PaymentOrder { Id = "p-late", UserId = "u-late", AmountVnd = 500, Status = "cancelled", TransferReference = "STREF", IdempotencyKey = "i", ExpiresAt = DateTimeOffset.UtcNow.AddDays(-1), CreatedAt = DateTimeOffset.UtcNow.AddDays(-2) });
        await db.SaveChangesAsync();
        var service = new FinancialService(db);
        await service.RecordLateTransferAsync("admin", "p-late", " bank-123 ", 500, "bank statement", default);
        await service.ResolveLateTransferAsync("admin", "p-late", "credit_wallet", "approved", default);
        Assert.Equal(500m, (await db.Wallets.SingleAsync()).BalanceVnd);
        Assert.Equal("BANK123", (await db.PaymentOrders.SingleAsync()).LateTransferReference);
    }

    [Fact]
    public async Task ExpirationIsIdempotent()
    {
        await using var db = CreateDb();
        db.Users.Add(new User { Id = "u-exp", Role = "learner" });
        db.PaymentOrders.Add(new PaymentOrder { Id = "p-exp", UserId = "u-exp", AmountVnd = 100, Status = "pending_payment", TransferReference = "STEXP", IdempotencyKey = "key", ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(-1), CreatedAt = DateTimeOffset.UtcNow.AddHours(-1) });
        await db.SaveChangesAsync();
        var service = new FinancialService(db);
        Assert.Equal(1, await service.ExpirePendingOrdersAsync(default));
        Assert.Equal(0, await service.ExpirePendingOrdersAsync(default));
        Assert.Equal("expired", (await db.PaymentOrders.SingleAsync()).Status);
    }

    [Fact]
    public async Task LateTransferRequiresExplicitResolutionAndRejectsReusedReference()
    {
        await using var db = CreateDb();
        db.Users.AddRange(new User { Id = "u-a", Role = "learner" }, new User { Id = "u-b", Role = "learner" });
        db.PaymentOrders.AddRange(
            new PaymentOrder { Id = "p-a", UserId = "u-a", AmountVnd = 500, Status = "cancelled", TransferReference = "STAAA", IdempotencyKey = "i-a", ExpiresAt = DateTimeOffset.UtcNow.AddDays(-1), CreatedAt = DateTimeOffset.UtcNow.AddDays(-2) },
            new PaymentOrder { Id = "p-b", UserId = "u-b", AmountVnd = 500, Status = "expired", TransferReference = "STBBB", IdempotencyKey = "i-b", ExpiresAt = DateTimeOffset.UtcNow.AddDays(-1), CreatedAt = DateTimeOffset.UtcNow.AddDays(-2) });
        await db.SaveChangesAsync();
        var service = new FinancialService(db);
        await service.RecordLateTransferAsync("admin", "p-a", "bank-unique-1", 499, "statement", default);
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.RecordLateTransferAsync("admin", "p-b", " BANK UNIQUE 1 ", 500, "statement", default));
        await Assert.ThrowsAsync<InvalidOperationException>(() => service.ResolveLateTransferAsync("admin", "p-a", "credit_wallet", "amount mismatch", default));
        await service.ResolveLateTransferAsync("admin", "p-a", "manual_refund_required", "reviewed", default);
        Assert.Empty(await db.Wallets.ToListAsync());
    }

    [Fact]
    public async Task LateSubscriptionCanActivateOnlyExactEligiblePurchase()
    {
        await using var db = CreateDb();
        db.Users.Add(new User { Id = "u-late-plan", Role = "learner" });
        db.SubscriptionPlans.Add(new SubscriptionPlan { Id = "paid", Name = "Paid", PriceVndMonthly = 500, DailyAiRequestLimit = 20, BenefitsJson = "[]" });
        db.PaymentOrders.Add(new PaymentOrder { Id = "p-late-plan", UserId = "u-late-plan", Purpose = "subscription", PlanIdSnapshot = "paid", DurationDaysSnapshot = 30, BenefitsJsonSnapshot = "[]", AmountVnd = 500, Status = "expired", TransferReference = "STLATEPLAN", IdempotencyKey = "ip", ExpiresAt = DateTimeOffset.UtcNow.AddDays(-1), CreatedAt = DateTimeOffset.UtcNow.AddDays(-2) });
        await db.SaveChangesAsync();
        var service = new FinancialService(db);
        await service.RecordLateTransferAsync("admin", "p-late-plan", "late-sub-123", 500, "bank statement", default);
        await service.ResolveLateTransferAsync("admin", "p-late-plan", "activate_subscription", "payment verified", default);
        Assert.Single(await db.UserSubscriptions.ToListAsync());
        Assert.Single(await db.SubscriptionPurchases.ToListAsync());
        Assert.Empty(await db.WalletTransactions.ToListAsync());
    }

    private static StudyAIDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        return new StudyAIDbContext(options);
    }
}
