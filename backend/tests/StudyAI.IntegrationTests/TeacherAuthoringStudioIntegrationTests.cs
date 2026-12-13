using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Common.Exceptions;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Student;
using StudyAI.Features.Teacher;
using StudyAI.Models;

namespace StudyAI.IntegrationTests;

public sealed class TeacherAuthoringStudioIntegrationTests(StudyAIApiFixture fixture) : IClassFixture<StudyAIApiFixture>
{
    [Fact]
    public async Task RichLecture_And_MixedExam_PersistOnIsolatedSqlServer_EndToEnd()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(TeacherAuthoringStudioIntegrationTests));
        Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);

        var suffix = Guid.NewGuid().ToString("N");
        var teacherId = $"studio-t-{suffix}";
        var studentId = $"studio-s-{suffix}";
        var courseId = $"studio-c-{suffix}";

        db.Users.AddRange(
            new User { Id = teacherId, Role = "teacher", Email = $"{teacherId}@example.test", DisplayName = "GV Studio" },
            new User { Id = studentId, Role = "learner", Email = $"{studentId}@example.test", DisplayName = "HS Studio" });
        db.TeacherCourses.Add(new TeacherCourse
        {
            Id = courseId, TeacherId = teacherId, Title = "Toán 12 Studio", Status = "approved", PriceVnd = 0
        });
        db.CourseEnrollments.Add(new CourseEnrollment
        {
            CourseId = courseId, TeacherId = teacherId, StudentId = studentId, Status = "active", TuitionVnd = 0
        });
        await db.SaveChangesAsync();

        var teacherSvc = scope.ServiceProvider.GetRequiredService<ITeacherWorkspaceService>();
        var studentWorkspaceSvc = scope.ServiceProvider.GetRequiredService<IStudentWorkspaceService>();
        var practiceSvc = scope.ServiceProvider.GetRequiredService<IStudentPracticeService>();
        var resultsSvc = scope.ServiceProvider.GetRequiredService<ITeacherExamResultsService>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();

        // 1. Rich Lecture create -> publish -> student read
        var lecture = await teacherSvc.CreateLectureAsync(new UpsertLectureRequestDto
        {
            CourseId = courseId,
            Title = "Bài giảng Tích phân",
            Description = "Ôn tập tích phân từng phần",
            Category = "lecture_note",
            ContentHtml = "<h2>Công thức</h2><p>$\\int_a^b u\\,dv = [uv]_a^b - \\int_a^b v\\,du$</p><script>alert(1)</script>",
            Status = "published"
        }, teacherId, false);

        Assert.Equal("published", lecture.Status);
        Assert.DoesNotContain("<script", lecture.ContentHtml ?? "");

        var studentLecture = await studentWorkspaceSvc.GetCourseMaterialDetailAsync(studentId, courseId, lecture.Id);
        Assert.Equal("Bài giảng Tích phân", studentLecture.Title);
        Assert.Contains("\\int_a^b", studentLecture.ContentHtml ?? "");

        // 2. Mixed Exam create -> publish -> student take -> teacher grade essay -> publish results
        var exam = await teacherSvc.CreateExamAsync(new CreateTeacherExamRequestDto
        {
            CourseId = courseId,
            Title = "Đề hỗn hợp Tích phân",
            DurationMinutes = 45,
            ShuffleQuestions = false,
            OpenAt = clock.UtcNow.AddMinutes(-5),
            CloseAt = clock.UtcNow.AddHours(1),
            Status = "published",
            Questions =
            [
                new TeacherAssessmentQuestionDto
                {
                    QuestionType = "multiple-choice",
                    Prompt = "Tính $\\int_0^1 2x\\,dx$",
                    Options = ["1", "2", "0", "4"],
                    CorrectAnswer = "A",
                    Points = 2.0
                },
                new TeacherAssessmentQuestionDto
                {
                    QuestionType = "short-answer",
                    Prompt = "Giá trị của $\\ln(e^3)$ là?",
                    CorrectAnswer = "3",
                    Points = 2.0
                },
                new TeacherAssessmentQuestionDto
                {
                    QuestionType = "essay",
                    Prompt = "Trình bày cách tính $\\int_0^1 x e^x\\,dx$.",
                    Points = 6.0
                }
            ]
        }, teacherId, false);

        var session = await practiceSvc.CreateCourseExamSessionAsync(studentId, exam.Id);
        Assert.Equal(3, session.Questions.Count);

        var q1 = session.Questions[0].Id;
        var q2 = session.Questions[1].Id;
        var q3 = session.Questions[2].Id;

        await Assert.ThrowsAsync<ForbiddenException>(() => practiceSvc.SubmitSessionAsync(studentId, "learner", session.SessionId, new SubmitPracticeSessionRequest
        {
            Answers = new Dictionary<string, string>
            {
                [q1] = "1",
                [q2] = "3",
                [q3] = "Đặt $u=x, dv=e^x dx \\Rightarrow I = 1$."
            },
            SessionTimeMs = 90000
        }));

        var graded = await resultsSvc.GradeAttemptAsync(exam.Id, session.SessionId, new GradeExamAttemptRequestDto
        {
            TeacherFeedback = "Rất tốt",
            Questions =
            [
                new GradeExamAttemptQuestionDto { QuestionId = q3, PointsEarned = 5.0, Feedback = "Đúng kết quả" }
            ]
        }, teacherId, false, CancellationToken.None);

        Assert.Equal("graded", graded.GradingStatus);
        Assert.Equal(9.0, graded.ScoreRaw);
        Assert.Equal(10.0, graded.ScoreMax);
        Assert.Equal(9.0, graded.ScoreOutOfTen);
    }
}
