using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Exceptions;
using StudyAI.Common.Security;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Student;
using StudyAI.Features.Teacher;
using StudyAI.Models;
using Xunit;

namespace StudyAI.UnitTests;

public class TeacherAuthoringStudioTests
{
    private static StudyAIDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new StudyAIDbContext(options);
    }

    [Fact]
    public void HtmlSanitizer_StripsXss_PreservesSafeHtmlAndLatex()
    {
        var raw = """
            <h2>Ứng dụng đạo hàm</h2>
            <p>Xét hàm số $f(x) = x^3 - 3x + 2$ trên $\mathbb{R}$.</p>
            <script>alert('xss')</script>
            <img src="https://example.com/chart.png" onerror="alert(1)" alt="Đồ thị" />
            <a href="javascript:alert(2)">Bad</a>
            <a href="https://math.example.com/doc">Good</a>
            <table><thead><tr><th>x</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>
            """;

        var clean = HtmlSanitizer.Sanitize(raw);

        Assert.DoesNotContain("<script", clean, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("onerror", clean, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("javascript:", clean, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("$f(x) = x^3 - 3x + 2$", clean);
        Assert.Contains("<h2>Ứng dụng đạo hàm</h2>", clean);
        Assert.Contains("<table>", clean);
        Assert.Contains("https://math.example.com/doc", clean);
    }

    [Fact]
    public async Task Lecture_Lifecycle_EnforcesOwnershipAndStudentEnrollment()
    {
        await using var db = CreateDb();
        db.Users.AddRange(
            new User { Id = "t1", Email = "t1@test.local", DisplayName = "GV 1", Role = "teacher" },
            new User { Id = "s1", Email = "s1@test.local", DisplayName = "HS 1", Role = "learner" },
            new User { Id = "s2", Email = "s2@test.local", DisplayName = "HS 2", Role = "learner" });
        db.TeacherCourses.Add(new TeacherCourse
        {
            Id = "course-1", TeacherId = "t1", Title = "Toán 12 Chuyên đề", Status = "approved", PriceVnd = 0
        });
        db.CourseEnrollments.Add(new CourseEnrollment
        {
            CourseId = "course-1", StudentId = "s1", Status = "active", TuitionVnd = 0
        });
        await db.SaveChangesAsync();

        var teacherSvc = new TeacherWorkspaceService(db, null!);
        var studentSvc = new StudentWorkspaceService(db);

        // Create draft lecture
        var created = await teacherSvc.CreateLectureAsync(new UpsertLectureRequestDto
        {
            CourseId = "course-1",
            Title = "Bài 1: Cực trị hàm số",
            Description = "Mô tả ngắn",
            Category = "lecture_note",
            ContentHtml = "<p>Công thức $f'(x) = 0$</p><script>bad()</script>",
            Status = "draft"
        }, "t1", false);

        Assert.Equal("draft", created.Status);
        Assert.Equal("lecture", created.MaterialType);
        Assert.DoesNotContain("<script", created.ContentHtml ?? "");

        // Draft cannot be read by enrolled student
        await Assert.ThrowsAsync<NotFoundException>(() =>
            studentSvc.GetCourseMaterialDetailAsync("s1", "course-1", created.Id));

        // Publish lecture
        var updated = await teacherSvc.UpdateLectureAsync(created.Id, new UpsertLectureRequestDto
        {
            CourseId = "course-1",
            Title = "Bài 1: Cực trị hàm số (Đã xuất bản)",
            ContentHtml = "<p>Định lý $\\int_0^1 x\\,dx$</p>",
            Status = "published"
        }, "t1", false);
        Assert.Equal("published", updated.Status);

        // Enrolled student reads lecture
        var reader = await studentSvc.GetCourseMaterialDetailAsync("s1", "course-1", created.Id);
        Assert.Equal("Bài 1: Cực trị hàm số (Đã xuất bản)", reader.Title);
        Assert.Contains("\\int_0^1", reader.ContentHtml ?? "");

        // Non-enrolled student cannot read
        await Assert.ThrowsAsync<NotFoundException>(() =>
            studentSvc.GetCourseMaterialDetailAsync("s2", "course-1", created.Id));
    }

    [Fact]
    public async Task MixedExam_AutoGradesObjective_PendingReviewForEssay_ThenTeacherGrades()
    {
        await using var db = CreateDb();
        db.Users.AddRange(
            new User { Id = "t1", Email = "t1@test.local", DisplayName = "GV 1", Role = "teacher" },
            new User { Id = "s1", Email = "s1@test.local", DisplayName = "HS 1", Role = "learner" });
        db.TeacherCourses.Add(new TeacherCourse
        {
            Id = "course-1", TeacherId = "t1", Title = "Toán 12", Status = "approved", PriceVnd = 0
        });
        db.CourseEnrollments.Add(new CourseEnrollment
        {
            CourseId = "course-1", StudentId = "s1", Status = "active", TuitionVnd = 0
        });
        await db.SaveChangesAsync();

        var teacherSvc = new TeacherWorkspaceService(db, null!);
        var clock = new SystemClock();
        var practiceSvc = new StudentPracticeService(db, clock, new IdGenerator());
        var resultsSvc = new TeacherExamResultsService(db);

        var exam = await teacherSvc.CreateExamAsync(new CreateTeacherExamRequestDto
        {
            CourseId = "course-1",
            Title = "Kiểm tra hỗn hợp Đạo hàm",
            DurationMinutes = 45,
            ShuffleQuestions = false,
            OpenAt = clock.UtcNow.AddMinutes(-10),
            CloseAt = clock.UtcNow.AddHours(2),
            Status = "published",
            Questions =
            [
                new TeacherAssessmentQuestionDto
                {
                    QuestionType = "multiple-choice",
                    Prompt = "Đạo hàm của $x^2$ là?",
                    Options = ["2x", "x", "x^2", "2"],
                    CorrectAnswer = "A",
                    Points = 1.0
                },
                new TeacherAssessmentQuestionDto
                {
                    QuestionType = "essay",
                    Prompt = "Khảo sát sự biến thiên của $f(x)=x^3-3x$.",
                    Points = 2.0
                }
            ]
        }, "t1", false);

        var session = await practiceSvc.CreateCourseExamSessionAsync("s1", exam.Id);
        Assert.Equal(2, session.Questions.Count);

        var q1 = session.Questions[0].Id;
        var q2 = session.Questions[1].Id;
        await Assert.ThrowsAsync<ForbiddenException>(() => practiceSvc.SubmitSessionAsync("s1", "learner", session.SessionId, new SubmitPracticeSessionRequest
        {
            Answers = new Dictionary<string, string>
            {
                [q1] = "2x",
                [q2] = "Ta có $f'(x) = 3x^2 - 3 = 0 \\Leftrightarrow x = \\pm 1$."
            },
            SessionTimeMs = 120000
        }));

        var attempt = await db.AssessmentAttempts.Include(a => a.Responses).FirstAsync(a => a.Id == session.SessionId);
        Assert.Equal("pending_review", attempt.GradingStatus);
        Assert.Equal(1.0, attempt.ScoreRaw);
        Assert.Equal(3.0, attempt.ScoreMax);

        // Teacher grades the essay question (1.5 / 2.0)
        var detail = await resultsSvc.GetAttemptDetailAsync(exam.Id, attempt.Id, "t1", false, CancellationToken.None);
        Assert.Equal(2, detail.Questions.Count);
        var graded = await resultsSvc.GradeAttemptAsync(exam.Id, attempt.Id, new GradeExamAttemptRequestDto
        {
            TeacherFeedback = "Bài làm tốt",
            Questions =
            [
                new GradeExamAttemptQuestionDto { QuestionId = q2, PointsEarned = 1.5, Feedback = "Thiếu bảng biến thiên" }
            ]
        }, "t1", false, CancellationToken.None);

        Assert.Equal("graded", graded.GradingStatus);
        Assert.Equal(2.5, graded.ScoreRaw);
        Assert.Equal(8.33, graded.ScoreOutOfTen);
    }
}
