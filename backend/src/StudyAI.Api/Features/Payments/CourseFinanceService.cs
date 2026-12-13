using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;
using System.Text;
using StudyAI.Data;
using StudyAI.Models;

namespace StudyAI.Features.Payments;

public sealed record CourseEnrollmentRosterItem(
    long Id,
    string StudentName,
    string? StudentGrade,
    decimal TuitionVnd,
    string Status,
    DateTimeOffset EnrolledAt,
    DateTimeOffset? ResolvedAt);

/// <summary>Wallet-funded course enrollment with held tuition, idempotent settlement, and cancellation refunds.</summary>
public sealed class CourseFinanceService(StudyAIDbContext db)
{
    public async Task<CourseEnrollment> EnrollAsync(string studentId, string courseId, CancellationToken ct)
    {
        try
        {
            return await InTransactionAsync(async () =>
            {
        var prior = await db.CourseEnrollments.SingleOrDefaultAsync(x => x.CourseId == courseId && x.StudentId == studentId, ct);
        if (prior is not null)
        {
            if (prior.Status == "active" || prior.Status == "settled") return prior;
            throw new InvalidOperationException("This enrollment was refunded and cannot be charged again.");
        }
        var course = await db.TeacherCourses.SingleOrDefaultAsync(x => x.Id == courseId && x.Status == "approved", ct)
            ?? throw new KeyNotFoundException("Published course not found.");
        if (course.TeacherId == studentId) throw new InvalidOperationException("A teacher cannot enroll in their own course.");
        var now = DateTimeOffset.UtcNow;
        // StartDate is the teaching start, not an admissions opening date. Approved
        // courses can accept learners before teaching begins; EndDate still closes enrollment.
        if (course.EndDate.HasValue && course.EndDate.Value <= now)
            throw new InvalidOperationException("Khóa học đã kết thúc và không nhận đăng ký mới.");
        if (course.MaxStudents.HasValue)
        {
            var currentCount = await db.CourseEnrollments.CountAsync(x => x.CourseId == courseId && (x.Status == "active" || x.Status == "settled"), ct);
            if (currentCount >= course.MaxStudents.Value)
                throw new InvalidOperationException("Khóa học đã đạt sĩ số tối đa.");
        }

        if (course.PriceVnd > 0)
            await MoveWalletAsync(studentId, course.PriceVnd, CreateTransactionReference(courseId, studentId, "enroll"), "Course tuition held", false, ct,
                CreateLegacyTransactionReference(courseId, studentId, "enroll"));
        var enrollment = new CourseEnrollment
        {
            CourseId = course.Id, StudentId = studentId, TeacherId = course.TeacherId,
            TuitionVnd = course.PriceVnd, Status = "active", EnrolledAt = now
        };
        db.CourseEnrollments.Add(enrollment);
        db.FinancialAuditLogs.Add(new FinancialAuditLog { ActorId = studentId, Action = "course.enrollment.created", EntityId = courseId, Detail = $"student={studentId};tuition={course.PriceVnd};held=true", CreatedAt = DateTimeOffset.UtcNow });
        return enrollment;
            }, ct);
        }
        catch (Exception ex) when (IsEnrollmentRace(ex))
        {
            // Another request may have won the last-seat/duplicate-enrollment race.
            db.ChangeTracker.Clear();
            var winner = await db.CourseEnrollments.AsNoTracking()
                .SingleOrDefaultAsync(x => x.CourseId == courseId && x.StudentId == studentId, ct);
            if (winner is not null && (winner.Status == "active" || winner.Status == "settled")) return winner;
            throw new InvalidOperationException("Khóa học vừa hết chỗ hoặc đăng ký đã được xử lý. Vui lòng tải lại.", ex);
        }
    }

    private static bool IsEnrollmentRace(Exception exception)
    {
        for (Exception? current = exception; current is not null; current = current.InnerException)
        {
            if (current is Microsoft.Data.SqlClient.SqlException sql && sql.Number is 2601 or 2627 or 1205) return true;
        }
        return false;
    }

    public async Task<IReadOnlyList<object>> ListEnrolledForStudentAsync(string studentId, CancellationToken ct)
    {
        return await (
            from e in db.CourseEnrollments.AsNoTracking()
            join c in db.TeacherCourses.AsNoTracking() on e.CourseId equals c.Id
            join u in db.Users.AsNoTracking() on c.TeacherId equals u.Id into teachers
            from teacher in teachers.DefaultIfEmpty()
            where e.StudentId == studentId && (e.Status == "active" || e.Status == "settled")
            orderby e.EnrolledAt descending
            select new
            {
                enrollmentId = e.Id,
                e.CourseId,
                e.Status,
                e.TuitionVnd,
                e.EnrolledAt,
                c.Title,
                c.Description,
                c.Subject,
                c.Grade,
                c.LearningObjectives,
                c.MaxStudents,
                c.StartDate,
                c.EndDate,
                c.ScheduleJson,
                courseStatus = c.Status,
                teacherName = teacher != null ? teacher.DisplayName : "Giáo viên"
            }).ToListAsync(ct);
    }

    public async Task<IReadOnlyList<CourseEnrollmentRosterItem>> ListForTeacherAsync(string teacherId, string courseId, CancellationToken ct)
    {
        var ownsCourse = await db.TeacherCourses.AnyAsync(x => x.Id == courseId && x.TeacherId == teacherId, ct);
        if (!ownsCourse) throw new UnauthorizedAccessException();
        return await (
            from enrollment in db.CourseEnrollments.AsNoTracking()
            join student in db.Users.AsNoTracking() on enrollment.StudentId equals student.Id
            where enrollment.CourseId == courseId
            orderby enrollment.EnrolledAt, enrollment.Id
            select new CourseEnrollmentRosterItem(
                enrollment.Id,
                student.DisplayName ?? "Học sinh",
                student.Grade,
                enrollment.TuitionVnd,
                enrollment.Status,
                enrollment.EnrolledAt,
                enrollment.ResolvedAt))
            .ToListAsync(ct);
    }

    public Task CompleteCourseAsync(string teacherId, string courseId, CancellationToken ct) => InTransactionAsync(async () =>
    {
        var course = await db.TeacherCourses.SingleOrDefaultAsync(x => x.Id == courseId, ct) ?? throw new KeyNotFoundException();
        if (course.TeacherId != teacherId) throw new UnauthorizedAccessException();
        if (course.Status == "completed") return true;
        if (course.Status != "approved") throw new InvalidOperationException("Only a published course can be completed.");
        var enrollments = await db.CourseEnrollments.Where(x => x.CourseId == courseId && x.Status == "active").OrderBy(x => x.Id).ToListAsync(ct);
        foreach (var enrollment in enrollments)
        {
            if (enrollment.TuitionVnd > 0)
                await MoveWalletAsync(teacherId, enrollment.TuitionVnd, CreateTransactionReference(courseId, enrollment.StudentId, "settle"), "Completed course tuition", true, ct,
                    CreateLegacyTransactionReference(courseId, enrollment.StudentId, "settle"));
            enrollment.Status = "settled";
            enrollment.ResolvedAt = DateTimeOffset.UtcNow;
            db.FinancialAuditLogs.Add(new FinancialAuditLog { ActorId = teacherId, Action = "course.tuition.settled", EntityId = courseId, Detail = $"enrollment={enrollment.Id};amount={enrollment.TuitionVnd}", CreatedAt = DateTimeOffset.UtcNow });
        }
        course.Status = "completed";
        course.UpdatedAt = DateTime.UtcNow;
        return true;
    }, ct);

    public Task CancelCourseAsync(string teacherId, string courseId, CancellationToken ct) => InTransactionAsync(async () =>
    {
        var course = await db.TeacherCourses.SingleOrDefaultAsync(x => x.Id == courseId, ct) ?? throw new KeyNotFoundException();
        if (course.TeacherId != teacherId) throw new UnauthorizedAccessException();
        if (course.Status == "cancelled") return true;
        if (course.Status != "approved") throw new InvalidOperationException("Only a published course can be cancelled.");
        var enrollments = await db.CourseEnrollments.Where(x => x.CourseId == courseId && x.Status == "active").OrderBy(x => x.Id).ToListAsync(ct);
        foreach (var enrollment in enrollments)
        {
            if (enrollment.TuitionVnd > 0)
                await MoveWalletAsync(enrollment.StudentId, enrollment.TuitionVnd, CreateTransactionReference(courseId, enrollment.StudentId, "refund"), "Course cancelled before settlement", true, ct,
                    CreateLegacyTransactionReference(courseId, enrollment.StudentId, "refund"));
            enrollment.Status = "refunded";
            enrollment.ResolvedAt = DateTimeOffset.UtcNow;
            if (!string.IsNullOrWhiteSpace(course.ClassroomId))
            {
                var hasOtherCourseAccess = await db.CourseEnrollments.AnyAsync(e =>
                    e.StudentId == enrollment.StudentId &&
                    e.CourseId != courseId &&
                    (e.Status == "active" || e.Status == "settled") &&
                    db.TeacherCourses.Any(c => c.Id == e.CourseId && c.ClassroomId == course.ClassroomId), ct);
                if (!hasOtherCourseAccess)
                {
                    var membership = await db.ClassroomStudents.FirstOrDefaultAsync(cs => cs.ClassroomId == course.ClassroomId && cs.StudentId == enrollment.StudentId, ct);
                    if (membership is not null) db.ClassroomStudents.Remove(membership);
                }
            }
            db.FinancialAuditLogs.Add(new FinancialAuditLog { ActorId = teacherId, Action = "course.tuition.refunded", EntityId = courseId, Detail = $"enrollment={enrollment.Id};amount={enrollment.TuitionVnd}", CreatedAt = DateTimeOffset.UtcNow });
        }
        course.Status = "cancelled";
        course.UpdatedAt = DateTime.UtcNow;
        return true;
    }, ct);

    private async Task<WalletTransaction> MoveWalletAsync(string userId, decimal amount, string reference, string description, bool credit, CancellationToken ct, string? legacyReference = null)
    {
        var prior = db.WalletTransactions.Local.SingleOrDefault(x => x.Reference == reference || (legacyReference != null && x.Reference == legacyReference))
            ?? await db.WalletTransactions.SingleOrDefaultAsync(x => x.Reference == reference || (legacyReference != null && x.Reference == legacyReference), ct);
        if (prior is not null) return prior;
        var wallet = db.Wallets.Local.SingleOrDefault(x => x.UserId == userId)
            ?? await db.Wallets.SingleOrDefaultAsync(x => x.UserId == userId, ct);
        if (wallet is null)
        {
            wallet = new Wallet { Id = $"wal_{Guid.NewGuid():N}", UserId = userId, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow };
            db.Wallets.Add(wallet);
        }
        else if (db.Entry(wallet).State != EntityState.Added && db.Database.IsRelational())
        {
            // Keep tracked changes within the same transaction if already modified in this unit of work
            if (db.Entry(wallet).State == EntityState.Unchanged)
                await db.Entry(wallet).ReloadAsync(ct);
        }
        if (!credit && wallet.BalanceVnd < amount) throw new InvalidOperationException("Insufficient wallet balance.");
        wallet.BalanceVnd += credit ? amount : -amount;
        if (!credit) wallet.TotalSpentVnd += amount;
        wallet.UpdatedAt = DateTimeOffset.UtcNow;
        var entry = new WalletTransaction { WalletId = wallet.Id, UserId = userId, Type = credit ? "credit" : "debit", AmountVnd = amount, BalanceAfterVnd = wallet.BalanceVnd, Reference = reference, Description = description, CreatedAt = wallet.UpdatedAt };
        db.WalletTransactions.Add(entry);
        return entry;
    }

    private static string CreateTransactionReference(string courseId, string studentId, string operation)
    {
        var identity = Encoding.UTF8.GetBytes($"{courseId}:{studentId}:{operation}");
        return $"course:{Convert.ToHexString(SHA256.HashData(identity))}:{operation}";
    }

    private static string CreateLegacyTransactionReference(string courseId, string studentId, string operation) =>
        $"course:{courseId}:{studentId}:{operation}";

    private async Task<T> InTransactionAsync<T>(Func<Task<T>> action, CancellationToken ct)
    {
        if (!db.Database.IsRelational())
        {
            db.ChangeTracker.Clear();
            var result = await action();
            await db.SaveChangesAsync(ct);
            return result;
        }
        var strategy = db.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, ct);
            var value = await action();
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return value;
        });
    }
}
