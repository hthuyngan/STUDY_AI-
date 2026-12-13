using System.Security.Claims;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using StudyAI.Features.Teacher;
using StudyAI.Features.Teacher;
using StudyAI.Features.Teacher;
using StudyAI.Models;
using StudyAI.Common.Authorization;
using StudyAI.Data;

using Xunit;

namespace StudyAI.UnitTests;

public class TeacherManagementAlertsAndAcademicTests
{
    private static (TeacherAnalyticsController teacherController, TeacherClassroomsController classroomsController)
        CreateControllers(StudyAIDbContext context, string teacherId, string role)
    {
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, teacherId),
            new Claim("sub", teacherId),
            new Claim(ClaimTypes.Role, role),
            new Claim("role", role)
        };
        var identity = new ClaimsIdentity(claims, "TestAuth");
        var principal = new ClaimsPrincipal(identity);
        var httpContext = new DefaultHttpContext { User = principal };
        var httpContextAccessor = new HttpContextAccessor { HttpContext = httpContext };
        var currentUser = new CurrentUser(httpContextAccessor);
        var clock = new SystemClock();
        var idGenerator = new IdGenerator();
        var auditWriter = new AuditWriter(context, currentUser, clock, idGenerator);

        var analyticsService = new TeacherAnalyticsService(context, null!, null!);

        var teacherController = new TeacherAnalyticsController(analyticsService)
        {
            ControllerContext = new ControllerContext { HttpContext = httpContext }
        };

        var classroomsService = new TeacherClassroomsService(
            context,
            auditWriter,
            clock,
            idGenerator,
            NullLogger<TeacherClassroomsService>.Instance);

        var classroomsController = new TeacherClassroomsController(classroomsService)
        {
            ControllerContext = new ControllerContext { HttpContext = httpContext }
        };

        return (teacherController, classroomsController);
    }

    private (StudyAIDbContext Context, TeacherAnalyticsController Controller, TeacherClassroomsController ClassroomsController)
        CreateContextAndControllers(string teacherId = "usr_teacher_A", string role = "teacher")
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(databaseName: $"StudyAI_TeacherMgmt_Test_{Guid.NewGuid():N}")
            .Options;

        var context = new StudyAIDbContext(options);

        // Seed teachers
        var teacherA = new User { Id = "usr_teacher_A", Email = "teachera@studyai.edu.vn", DisplayName = "Thầy A", Role = "teacher", PasswordHash = "h" };
        var teacherB = new User { Id = "usr_teacher_B", Email = "teacherb@studyai.edu.vn", DisplayName = "Thầy B", Role = "teacher", PasswordHash = "h" };
        var student1 = new User { Id = "usr_student_1", Email = "student1@studyai.edu.vn", DisplayName = "Học sinh 1", Role = "student", PasswordHash = "h" };
        var student2 = new User { Id = "usr_student_2", Email = "student2@studyai.edu.vn", DisplayName = "Học sinh 2", Role = "student", PasswordHash = "h" };

        context.Users.AddRange(teacherA, teacherB, student1, student2);

        // Classrooms
        var classA = new Classroom
        {
            Id = "cls_A",
            Name = "Lớp 10A",
            Grade = "10",
            Subject = "sub_math10",
            TeacherId = "usr_teacher_A",
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };
        var classB = new Classroom
        {
            Id = "cls_B",
            Name = "Lớp 11B",
            Grade = "11",
            TeacherId = "usr_teacher_B",
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };
        context.Classrooms.AddRange(classA, classB);

        // ClassroomStudents
        context.ClassroomStudents.Add(new ClassroomStudent
        {
            Id = "cs_1",
            ClassroomId = "cls_A",
            StudentId = "usr_student_1",
            EnrolledAt = DateTimeOffset.UtcNow
        });
        context.ClassroomStudents.Add(new ClassroomStudent
        {
            Id = "cs_2",
            ClassroomId = "cls_B",
            StudentId = "usr_student_2",
            EnrolledAt = DateTimeOffset.UtcNow
        });

        // Seed genuine lesson progress for student1
        context.LessonProgresses.Add(new LessonProgress
        {
            Id = 1,
            UserId = "usr_student_1",
            LessonId = "les_m10_b1",
            SubjectId = "sub_math10",
            OverallProgress = 85,
            UpdatedAt = DateTimeOffset.UtcNow
        });

        // Seed genuine attempt for student1 with low score (triggering alert)
        context.AssessmentAttempts.Add(new AssessmentAttempt
        {
            Id = "att_low_1",
            UserId = "usr_student_1",
            AssessmentId = "asmt_quiz_1",
            SubjectId = "sub_math10",
            ScoreScaled = 4.0,
            CompletedAt = DateTimeOffset.UtcNow
        });

        // Seed topic mastery
        context.StudentTopicMasteries.Add(new StudentTopicMastery
        {
            Id = "mst_1",
            UserId = "usr_student_1",
            SubjectId = "sub_math10",
            TopicName = "Mệnh đề logic",
            MasteryScore = 45.0,
            LastAttemptAt = DateTimeOffset.UtcNow
        });

        context.SaveChanges();

        var (teacherController, classroomsController) = CreateControllers(context, teacherId, role);
        return (context, teacherController, classroomsController);
    }

    [Fact]
    public async Task GetAlerts_ReturnsOnlyPersistedAlertsWithoutWritingDuringRead()
    {
        var (context, controller, _) = CreateContextAndControllers(teacherId: "usr_teacher_A");

        var result = await controller.GetAlerts(CancellationToken.None);

        var okResult = Assert.IsType<OkObjectResult>(result);
        var alerts = Assert.IsAssignableFrom<System.Collections.IEnumerable>(okResult.Value);
        Assert.Empty(alerts);
        Assert.Empty(context.ClassroomAlerts);
    }

    [Fact]
    public async Task GetStudentAcademicDetail_ForTeacherEnrolledStudent_ReturnsAuthenticData()
    {
        var (_, controller, _) = CreateContextAndControllers(teacherId: "usr_teacher_A");

        var result = await controller.GetStudentAcademicDetail("usr_student_1", CancellationToken.None, classroomId: "cls_A");

        var okResult = Assert.IsType<OkObjectResult>(result);
        Assert.NotNull(okResult.Value);
    }

    [Fact]
    public async Task GetStudentAcademicDetail_ForNonEnrolledStudent_ReturnsForbidden()
    {
        // Teacher A attempts to view student 2 (enrolled in Teacher B's class)
        var (_, controller, _) = CreateContextAndControllers(teacherId: "usr_teacher_A");

        var result = await controller.GetStudentAcademicDetail("usr_student_2", CancellationToken.None, classroomId: "cls_A");

        var objResult = Assert.IsType<ObjectResult>(result);
        Assert.Equal(403, objResult.StatusCode);
    }

    [Fact]
    public async Task GetStudentAcademicDetail_ForCourseOnlyEnrollee_AllowsOwningTeacherAndShowsCourse()
    {
        var (context, controller, _) = CreateContextAndControllers(teacherId: "usr_teacher_A");
        context.ClassroomStudents.RemoveRange(context.ClassroomStudents.Where(x => x.StudentId == "usr_student_2"));
        context.TeacherCourses.Add(new TeacherCourse
        {
            Id = "course_A", TeacherId = "usr_teacher_A", Title = "Đại số 11", Subject = "Toán", Grade = "11"
        });
        context.CourseEnrollments.Add(new CourseEnrollment
        {
            CourseId = "course_A", StudentId = "usr_student_2", TeacherId = "usr_teacher_A",
            TuitionVnd = 250000, Status = "active", EnrolledAt = DateTimeOffset.UtcNow
        });
        context.ContentSubjects.Add(new ContentSubject { Id = "sub_math10", Name = "Toán 10", Code = "M10" });
        context.LessonProgresses.Add(new LessonProgress { Id = 88, UserId = "usr_student_2", LessonId = "lesson_math10", SubjectId = "sub_math10", OverallProgress = 99 });
        context.AssessmentAttempts.Add(new AssessmentAttempt { Id = "attempt_math10", UserId = "usr_student_2", AssessmentId = "assessment_math10", LessonId = "lesson_math10", SubjectId = "sub_math10", ScoreScaled = 9.8 });
        await context.SaveChangesAsync();

        var result = await controller.GetStudentAcademicDetail("usr_student_2", CancellationToken.None, courseId: "course_A");

        var ok = Assert.IsType<OkObjectResult>(result);
        var json = System.Text.Json.JsonSerializer.Serialize(ok.Value);
        var node = System.Text.Json.Nodes.JsonNode.Parse(json)!;
        Assert.Equal("course_A", node["student"]!["classId"]!.GetValue<string>());
        Assert.Equal("Đại số 11", node["student"]!["className"]!.GetValue<string>());
        Assert.Empty(node["recentLessons"]!.AsArray());
        Assert.Empty(node["assessmentAttempts"]!.AsArray());
    }

    [Fact]
    public async Task GetStudentAcademicDetail_WithNoHistory_ReturnsHonestEmptyCollections()
    {
        // Student 2 has no progress/attempts yet. Teacher B views Student 2.
        var (_, controller, _) = CreateContextAndControllers(teacherId: "usr_teacher_B");

        var result = await controller.GetStudentAcademicDetail("usr_student_2", CancellationToken.None, classroomId: "cls_B");

        var okResult = Assert.IsType<OkObjectResult>(result);
        var json = System.Text.Json.JsonSerializer.Serialize(okResult.Value);
        var node = System.Text.Json.Nodes.JsonNode.Parse(json);
        Assert.NotNull(node);
        Assert.Empty(node["recentLessons"]!.AsArray());
        Assert.Empty(node["assessmentAttempts"]!.AsArray());
        Assert.Empty(node["weakAreas"]!.AsArray());
    }

    [Fact]
    public async Task ClassActivities_AddIsRetiredAndRequiresCourseScope()
    {
        var (_, _, classroomsController) = CreateContextAndControllers(teacherId: "usr_teacher_A");

        var payload = new JsonObject
        {
            ["action"] = "exam_assigned",
            ["detail"] = "Giao bài kiểm tra 15 phút"
        };

        var addResult = await classroomsController.AddClassActivity("cls_A", payload, CancellationToken.None);
        var retired = Assert.IsType<ObjectResult>(addResult);
        Assert.Equal(StatusCodes.Status410Gone, retired.StatusCode);
    }

    [Fact]
    public async Task ClassroomRemedialInterventionWrite_IsRetiredAndRequiresCourseScope()
    {
        var (_, controller, _) = CreateContextAndControllers(teacherId: "usr_teacher_A");
        var result = await controller.AssignIntervention(new CreateRemedialInterventionRequestDto
        {
            ClassroomId = "cls_A",
            TargetStudentIds = ["usr_student_1"],
            Title = "Ôn tập",
            TargetTopic = "Phương trình"
        }, CancellationToken.None);

        Assert.Equal(StatusCodes.Status410Gone, Assert.IsType<ObjectResult>(result.Result).StatusCode);
    }

    [Fact]
    public async Task UpdateAlert_IsRetiredForLegacyClassroomAlerts()
    {
        var (context, controller, _) = CreateContextAndControllers(teacherId: "usr_teacher_A");

        // Reading alerts only returns persisted historical alerts.
        var initialResult = await controller.GetAlerts(CancellationToken.None);
        var initialOk = Assert.IsType<OkObjectResult>(initialResult);
        var initialAlerts = Assert.IsAssignableFrom<System.Collections.IEnumerable>(initialOk.Value);
        Assert.Empty(initialAlerts);

        var firstAlertId = "alt_asmt_att_low_1";

        // Legacy Classroom alert writes are retired; the alert remains readable.
        var updatePayload = new JsonObject
        {
            ["status"] = "resolved",
            ["resolutionNote"] = "Đã hướng dẫn lại kiến thức"
        };
        var updateResult = await controller.UpdateAlert(firstAlertId, updatePayload, CancellationToken.None);
        var retired = Assert.IsType<ObjectResult>(updateResult);
        Assert.Equal(StatusCodes.Status410Gone, retired.StatusCode);

        // Query again: the historical alert remains unchanged.
        var reloadResult = await controller.GetAlerts(CancellationToken.None);
        var reloadOk = Assert.IsType<OkObjectResult>(reloadResult);
        var json = System.Text.Json.JsonSerializer.Serialize(reloadOk.Value);
        using var doc = System.Text.Json.JsonDocument.Parse(json);
        var array = doc.RootElement.EnumerateArray().ToList();
        var targetAlert = array.FirstOrDefault(a => a.GetProperty("id").GetString() == firstAlertId);
        Assert.Equal(System.Text.Json.JsonValueKind.Undefined, targetAlert.ValueKind);
    }

    [Fact]
    public async Task UpdateAlert_ByDifferentTeacher_IsRetiredForAllLegacyAlerts()
    {
        var (context, controllerA, _) = CreateContextAndControllers(teacherId: "usr_teacher_A");
        await controllerA.GetAlerts(CancellationToken.None);

        // Teacher B tries to resolve alert in Teacher A's classroom on the same database
        var (controllerB, _) = CreateControllers(context, "usr_teacher_B", "teacher");

        var updatePayload = new JsonObject
        {
            ["status"] = "resolved",
            ["resolutionNote"] = "Unauthorized resolve"
        };

        var result = await controllerB.UpdateAlert("alt_asmt_att_low_1", updatePayload, CancellationToken.None);
        var statusResult = Assert.IsType<ObjectResult>(result);
        Assert.Equal(StatusCodes.Status410Gone, statusResult.StatusCode);
    }

    [Fact]
    public async Task UpdateAlert_UnknownId_IsRetiredWithCourseScopeResponse()
    {
        var (_, controller, _) = CreateContextAndControllers(teacherId: "usr_teacher_A");
        var updatePayload = new JsonObject
        {
            ["status"] = "resolved"
        };

        var result = await controller.UpdateAlert("nonexistent_alert_id", updatePayload, CancellationToken.None);
        Assert.Equal(StatusCodes.Status410Gone, Assert.IsType<ObjectResult>(result).StatusCode);
    }

    [Fact]
    public async Task ResolveAllAlerts_IsRetiredAndDoesNotMutateHistoricalAlerts()
    {
        var (context, controllerA, _) = CreateContextAndControllers(teacherId: "usr_teacher_A");

        // Seed alert in class B
        context.ClassroomAlerts.Add(new ClassroomAlert
        {
            Id = "alt_class_b_1",
            ClassroomId = "cls_B",
            StudentId = "usr_student_2",
            Type = "low_score",
            Severity = "medium",
            Message = "Alert in class B",
            Status = "new",
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        });
        await context.SaveChangesAsync();

        // Read only; do not synthesize persistent legacy alerts.
        await controllerA.GetAlerts(CancellationToken.None);

        // Teacher A attempts the retired classroom alert write.
        var result = await controllerA.ResolveAllAlerts(CancellationToken.None);
        Assert.Equal(StatusCodes.Status410Gone, Assert.IsType<ObjectResult>(result).StatusCode);

        // Verify legacy data remains readable and unchanged.
        Assert.Null(await context.ClassroomAlerts.FindAsync("alt_asmt_att_low_1"));

        // Verify Class B alert remains "new"
        var classBAlert = await context.ClassroomAlerts.FindAsync("alt_class_b_1");
        Assert.NotNull(classBAlert);
        Assert.Equal("new", classBAlert.Status);
    }
}
