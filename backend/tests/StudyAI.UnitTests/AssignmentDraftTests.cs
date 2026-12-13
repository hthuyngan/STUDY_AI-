using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System.Text.Json;
using StudyAI.Common.Exceptions;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Teacher;
using StudyAI.Features.Student;
using StudyAI.Models;
using Xunit;

namespace StudyAI.UnitTests;

public class AssignmentDraftTests
{
    [Fact]
    public async Task LegacyClassroomWriteEndpointsRequireCourseScope()
    {
        var classroomController = new TeacherClassroomsController(null!);
        var studentController = new TeacherStudentsController(null!);
        var assignmentController = new TeacherAssignmentsController(null!);
        var workspaceController = new TeacherWorkspaceController(null!);

        Assert.Equal(StatusCodes.Status410Gone, Assert.IsType<ObjectResult>(await classroomController.CreateClassroom(new CreateClassroomRequestDto())).StatusCode);
        Assert.Equal(StatusCodes.Status410Gone, Assert.IsType<ObjectResult>(await classroomController.UpdateClassroom("legacy", new UpdateClassroomRequestDto())).StatusCode);
        Assert.Equal(StatusCodes.Status410Gone, Assert.IsType<ObjectResult>(await classroomController.DeleteClassroom("legacy")).StatusCode);
        Assert.Equal(StatusCodes.Status410Gone, Assert.IsType<ObjectResult>(await studentController.EnrollStudent("legacy", new EnrollStudentRequestDto())).StatusCode);
        Assert.Equal(StatusCodes.Status410Gone, Assert.IsType<ObjectResult>(await studentController.RemoveStudent("legacy", "learner")).StatusCode);
        Assert.Equal(StatusCodes.Status410Gone, Assert.IsType<ObjectResult>(await studentController.TransferStudent("legacy", new TransferStudentRequestDto())).StatusCode);
        Assert.Equal(StatusCodes.Status410Gone, Assert.IsType<ObjectResult>(await assignmentController.CreateClassroomAssignment("legacy", new CreateAssignmentRequestDto())).StatusCode);
        var mixedAssignmentScope = Assert.IsType<BadRequestObjectResult>(await assignmentController.ListAssignments(classroomId: "legacy", courseId: "course"));
        Assert.Equal("single_scope_required", mixedAssignmentScope.Value!.GetType().GetProperty("code")!.GetValue(mixedAssignmentScope.Value));
        var mixedExamScope = Assert.IsType<BadRequestObjectResult>(await workspaceController.GetExams(classroomId: "legacy", courseId: "course"));
        Assert.Equal("single_scope_required", mixedExamScope.Value!.GetType().GetProperty("code")!.GetValue(mixedExamScope.Value));
        Assert.IsType<BadRequestObjectResult>((await workspaceController.GetMaterials(classroomId: "legacy", courseId: "course")).Result);
        Assert.IsType<BadRequestObjectResult>((await workspaceController.GetAnnouncements(classroomId: "legacy", courseId: "course")).Result);
    }

    [Fact]
    public async Task TeacherAiCourseContextRequiresOwnedApprovedCourseAndRejectsMixedScopes()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        db.TeacherCourses.AddRange(
            new TeacherCourse { Id = "owned-course", TeacherId = "teacher", Title = "Khóa của tôi", Status = "approved" },
            new TeacherCourse { Id = "foreign-course", TeacherId = "other", Title = "Khóa người khác", Status = "approved" },
            new TeacherCourse { Id = "draft-course", TeacherId = "teacher", Title = "Bản nháp", Status = "draft" });
        await db.SaveChangesAsync();
        var service = new TeacherWorkspaceService(db, null!);

        await Assert.ThrowsAsync<ForbiddenException>(() => service.RunAiAssistantAsync(
            new TeacherAiAssistantRequestDto { CourseId = "foreign-course", Prompt = "Soạn bài" }, "teacher", false));
        await Assert.ThrowsAsync<ValidationException>(() => service.RunAiAssistantAsync(
            new TeacherAiAssistantRequestDto { CourseId = "draft-course", Prompt = "Soạn bài" }, "teacher", false));
        await Assert.ThrowsAsync<ValidationException>(() => service.RunAiAssistantAsync(
            new TeacherAiAssistantRequestDto { CourseId = "owned-course", ClassroomId = "legacy", Prompt = "Soạn bài" }, "teacher", false));
    }

    [Fact]
    public async Task CourseOnlySubmissionsAndGradesAreOwnerScopedAndShowCourseContext()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        db.Users.AddRange(
            new User { Id = "teacher", Role = "teacher", Email = "teacher@example.test" },
            new User { Id = "student", Role = "learner", Email = "student@example.test" });
        db.Classrooms.Add(new Classroom { Id = "other-teacher-class", TeacherId = "other-teacher", Name = "Lớp của người khác" });
        db.TeacherCourses.AddRange(
            new TeacherCourse { Id = "owned-course", TeacherId = "teacher", Title = "Khóa của tôi", Subject = "Vật lý", Status = "approved" },
            new TeacherCourse { Id = "other-course", TeacherId = "other-teacher", Title = "Khóa người khác", Status = "approved" });
        db.Assignments.AddRange(
            new Assignment { Id = "owned-assignment", CourseId = "owned-course", CreatedByTeacherId = "teacher", Title = "Bài của tôi", DueDate = DateTimeOffset.UtcNow },
            new Assignment { Id = "cross-owner-assignment", CourseId = "other-course", ClassroomId = "other-teacher-class", CreatedByTeacherId = "other-teacher", Title = "Bài ngoài quyền", DueDate = DateTimeOffset.UtcNow });
        db.AssignmentSubmissions.AddRange(
            new AssignmentSubmission { Id = "owned-submission", AssignmentId = "owned-assignment", StudentId = "student", Content = "Đáp án", Status = "graded", Score = 8 },
            new AssignmentSubmission { Id = "cross-owner-submission", AssignmentId = "cross-owner-assignment", StudentId = "student", Content = "Không được lộ", Status = "graded", Score = 10 });
        await db.SaveChangesAsync();

        var service = new TeacherSubmissionsService(db, new UnusedAuditWriter(), new SystemClock(), new IdGenerator());
        var submissions = await service.GetTeacherSubmissionsAsync("teacher", "teacher");
        var grades = await service.GetGradesAsync("teacher", "teacher");

        var submission = Assert.Single(submissions);
        Assert.Equal("owned-submission", submission.Id);
        Assert.Equal("Khóa của tôi", submission.ClassName);
        var grade = Assert.Single(grades);
        Assert.Equal("owned-submission", grade.SubmissionId);
        Assert.Equal("Khóa của tôi", grade.ClassName);
        Assert.Equal("Vật lý", grade.SubjectName);
    }

    [Fact]
    public async Task StudentCourseGradesRequireEnrollmentAndReturnOnlyThatCoursesGradedWork()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        db.TeacherCourses.AddRange(
            new TeacherCourse { Id = "course-one", TeacherId = "teacher", Title = "Một", Status = "approved" },
            new TeacherCourse { Id = "course-two", TeacherId = "teacher", Title = "Hai", Status = "approved" });
        db.CourseEnrollments.Add(new CourseEnrollment { CourseId = "course-one", StudentId = "learner", TeacherId = "teacher", Status = "active" });
        db.Assignments.AddRange(
            new Assignment { Id = "assignment-one", CourseId = "course-one", Title = "Bài một", MaxScore = 20 },
            new Assignment { Id = "assignment-two", CourseId = "course-two", Title = "Bài hai", MaxScore = 10 });
        db.AssignmentSubmissions.AddRange(
            new AssignmentSubmission { Id = "graded-one", AssignmentId = "assignment-one", StudentId = "learner", Status = "graded", Score = 17, Feedback = "Tốt" },
            new AssignmentSubmission { Id = "graded-two", AssignmentId = "assignment-two", StudentId = "learner", Status = "graded", Score = 10 },
            new AssignmentSubmission { Id = "ungraded", AssignmentId = "assignment-one", StudentId = "learner", Status = "submitted" });
        await db.SaveChangesAsync();
        var service = new TeacherSubmissionsService(db, new UnusedAuditWriter(), new SystemClock(), new IdGenerator());

        var result = await service.GetMyCourseGradesAsync("learner", "course-one");

        var grade = Assert.Single(result);
        Assert.Equal("assignment-one", grade.AssignmentId);
        Assert.Equal(17, grade.Score);
        Assert.Equal("Tốt", grade.Feedback);
        await Assert.ThrowsAsync<NotFoundException>(() => service.GetMyCourseGradesAsync("legacy-only-learner", "course-one"));
    }

    [Fact]
    public async Task StudentCourseWorkspaceRequiresEnrollmentAndFiltersCourseContent()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        db.TeacherCourses.AddRange(
            new TeacherCourse { Id = "course-one", TeacherId = "teacher", Title = "Khóa một", Status = "approved" },
            new TeacherCourse { Id = "course-two", TeacherId = "teacher", Title = "Khóa hai", Status = "approved" });
        db.CourseEnrollments.Add(new CourseEnrollment { CourseId = "course-one", StudentId = "learner", TeacherId = "teacher", Status = "active" });
        db.ClassroomAnnouncements.AddRange(
            new ClassroomAnnouncement { Id = "notice-one", CourseId = "course-one", Title = "Thông báo khóa một", Body = "Nội dung" },
            new ClassroomAnnouncement { Id = "notice-two", CourseId = "course-two", Title = "Thông báo khóa hai", Body = "Riêng tư" });
        db.ClassroomMaterials.AddRange(
            new ClassroomMaterial { Id = "material-one", CourseId = "course-one", TeacherId = "teacher", Title = "Tài liệu", FileName = "lesson.pdf", StoragePathOrUrl = "/files/lesson.pdf" },
            new ClassroomMaterial { Id = "external", CourseId = "course-one", TeacherId = "teacher", Title = "Liên kết", Category = "external_link", StoragePathOrUrl = "https://example.test/lesson" },
            new ClassroomMaterial { Id = "invalid-link", CourseId = "course-one", TeacherId = "teacher", Title = "Liên kết cũ", Category = "external_link", StoragePathOrUrl = "javascript:alert(1)" },
            new ClassroomMaterial { Id = "revoked", CourseId = "course-one", TeacherId = "teacher", Title = "Đã thu hồi", IsRevoked = true },
            new ClassroomMaterial { Id = "material-two", CourseId = "course-two", TeacherId = "teacher", Title = "Khóa hai", StoragePathOrUrl = "/private" });
        db.Assignments.AddRange(
            new Assignment { Id = "assignment-one", CourseId = "course-one", Title = "Bài tập", DueDate = DateTimeOffset.UtcNow.AddDays(1) },
            new Assignment { Id = "assignment-draft", CourseId = "course-one", Title = "Bản nháp", Status = "draft", DueDate = DateTimeOffset.UtcNow.AddDays(1) });
        db.TeacherExams.AddRange(
            new TeacherExam { Id = "exam-one", CourseId = "course-one", TeacherId = "teacher", Title = "Kiểm tra", Status = "published", SourceAssessmentId = "assessment-released", PublishResults = true },
            new TeacherExam { Id = "exam-shared", CourseId = "course-one", TeacherId = "teacher", Title = "Đề dùng chung mẫu", Status = "closed", SourceAssessmentId = "assessment-released", PublishResults = true },
            new TeacherExam { Id = "exam-hidden", CourseId = "course-one", TeacherId = "teacher", Title = "Chưa công bố", Status = "published", SourceAssessmentId = "assessment-hidden", PublishResults = false },
            new TeacherExam { Id = "exam-draft", CourseId = "course-one", TeacherId = "teacher", Title = "Bản nháp", Status = "draft" });
        db.AssessmentAttempts.AddRange(
            new AssessmentAttempt { Id = "attempt-released", UserId = "learner", AssessmentId = "assessment-released", CompletedAt = DateTimeOffset.UtcNow, CompletionStatus = "completed", ScoreRaw = 8, ScoreMax = 10, AttemptNumber = 1, SuspendDataJson = "{\"teacherExamId\":\"exam-one\"}" },
            new AssessmentAttempt { Id = "self-study", UserId = "learner", AssessmentId = "assessment-released", CompletedAt = DateTimeOffset.UtcNow, CompletionStatus = "completed", ScoreRaw = 7, ScoreMax = 10 },
            new AssessmentAttempt { Id = "legacy-data", UserId = "learner", AssessmentId = "assessment-released", CompletedAt = DateTimeOffset.UtcNow, CompletionStatus = "completed", ScoreRaw = 6, ScoreMax = 10, SuspendDataJson = "[]" },
            new AssessmentAttempt { Id = "attempt-hidden", UserId = "learner", AssessmentId = "assessment-hidden", CompletedAt = DateTimeOffset.UtcNow, CompletionStatus = "completed", ScoreRaw = 9, ScoreMax = 10 },
            new AssessmentAttempt { Id = "attempt-other-learner", UserId = "other-learner", AssessmentId = "assessment-released", CompletedAt = DateTimeOffset.UtcNow, CompletionStatus = "completed", ScoreRaw = 10, ScoreMax = 10 });
        await db.SaveChangesAsync();

        var service = new StudentWorkspaceService(db);
        var workspace = await service.GetCourseWorkspaceAsync("learner", "course-one");

        Assert.Equal("Khóa một", workspace.Title);
        Assert.Equal("notice-one", Assert.Single(workspace.Notices).Id);
        var material = Assert.Single(workspace.Materials, m => m.Id == "material-one");
        Assert.Equal("material-one", material.Id);
        Assert.Equal("/api/v1/learner/workspace/courses/course-one/materials/material-one/download", material.StoragePathOrUrl);
        Assert.Equal("https://example.test/lesson", Assert.Single(workspace.Materials, m => m.Id == "external").StoragePathOrUrl);
        Assert.Equal(string.Empty, Assert.Single(workspace.Materials, m => m.Id == "invalid-link").StoragePathOrUrl);
        Assert.Equal("assignment-one", Assert.Single(workspace.Assignments).Id);
        Assert.Contains(workspace.Exams, exam => exam.Id == "exam-one");
        Assert.Contains(workspace.Exams, exam => exam.Id == "exam-hidden");
        Assert.DoesNotContain(workspace.Exams, exam => exam.Id == "exam-draft");
        var releasedResult = Assert.Single(workspace.ExamResults);
        Assert.Equal("exam-one", releasedResult.ExamId);
        Assert.Equal(8, releasedResult.Score);
        Assert.Equal(10, releasedResult.MaxScore);
        await Assert.ThrowsAsync<NotFoundException>(() => service.GetCourseWorkspaceAsync("legacy-only-learner", "course-one"));
        await Assert.ThrowsAsync<NotFoundException>(() => service.DownloadCourseMaterialAsync("legacy-only-learner", "course-one", "material-one"));
        await Assert.ThrowsAsync<NotFoundException>(() => service.DownloadCourseMaterialAsync("learner", "course-one", "material-two"));
    }

    [Fact]
    public async Task CourseAssignmentDetailsRequireCourseOwnerDespiteLegacyCreatorAndClassroomLink()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        db.Users.AddRange(
            new User { Id = "legacy-teacher", Role = "teacher", Email = "legacy@example.test" },
            new User { Id = "course-owner", Role = "teacher", Email = "owner@example.test" });
        db.Classrooms.Add(new Classroom { Id = "legacy-class", TeacherId = "legacy-teacher", Name = "Old class" });
        db.TeacherCourses.Add(new TeacherCourse { Id = "course", TeacherId = "course-owner", Title = "Course title", Status = "approved" });
        db.Assignments.Add(new Assignment
        {
            Id = "course-assignment", CourseId = "course", ClassroomId = "legacy-class", CreatedByTeacherId = "legacy-teacher",
            Title = "Course work", Status = "active", DueDate = DateTimeOffset.UtcNow.AddDays(1)
        });
        await db.SaveChangesAsync();
        var service = new TeacherAssignmentsService(db, new UnusedAuditWriter(), new SystemClock(), new IdGenerator());

        await Assert.ThrowsAsync<ForbiddenException>(() => service.GetAssignmentAsync("legacy-teacher", "teacher", "course-assignment"));
        var detail = await service.GetAssignmentAsync("course-owner", "teacher", "course-assignment");
        Assert.Equal("course", detail.CourseId);
        Assert.Equal("Course title", detail.CourseName);
    }

    [Fact]
    public async Task CourseAssignmentManagementUsesCourseOwnerInsteadOfStaleCreatorOrClassroomLink()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        db.Classrooms.Add(new Classroom { Id = "teacher-class", TeacherId = "teacher", Name = "Lớp của tôi" });
        db.TeacherCourses.Add(new TeacherCourse { Id = "foreign-course", TeacherId = "course-owner", Title = "Khóa người khác", Status = "approved" });
        db.Assignments.Add(new Assignment
        {
            Id = "cross-owner-assignment", CourseId = "foreign-course", ClassroomId = "teacher-class",
            CreatedByTeacherId = "teacher", Title = "Bài liên kết chéo", Status = "active", DueDate = DateTimeOffset.UtcNow.AddDays(1)
        });
        db.AssignmentSubmissions.Add(new AssignmentSubmission
        {
            Id = "submission", AssignmentId = "cross-owner-assignment", StudentId = "student",
            Content = "Bài làm", Status = "submitted", SubmittedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync();

        var service = new TeacherSubmissionsService(db, new UnusedAuditWriter(), new SystemClock(), new IdGenerator());

        Assert.Empty(await new TeacherAssignmentsService(db, new UnusedAuditWriter(), new SystemClock(), new IdGenerator()).ListAssignmentsAsync("teacher", "teacher"));
        await Assert.ThrowsAsync<ForbiddenException>(() => service.GetAssignmentSubmissionsAsync("teacher", "teacher", "cross-owner-assignment"));
        await Assert.ThrowsAsync<ForbiddenException>(() => service.GradeSubmissionAsync("teacher", "teacher", "cross-owner-assignment", "submission",
            new GradeSubmissionRequestDto { Score = 8 }));
        Assert.Equal("submitted", (await db.AssignmentSubmissions.SingleAsync()).Status);
    }

    [Fact]
    public async Task TeacherCourseListsAndMaterialManagementUsePersistedCourseOwner()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        db.Users.AddRange(
            new User { Id = "course-owner", Role = "teacher", Email = "owner@example.test" },
            new User { Id = "stale-owner", Role = "teacher", Email = "stale@example.test" });
        db.TeacherCourses.Add(new TeacherCourse { Id = "course", TeacherId = "course-owner", Title = "Khóa", Status = "approved" });
        db.Assignments.Add(new Assignment { Id = "assignment", CourseId = "course", CreatedByTeacherId = "stale-owner", Title = "Bài", DueDate = DateTimeOffset.UtcNow.AddDays(1) });
        db.TeacherExams.Add(new TeacherExam { Id = "exam", CourseId = "course", TeacherId = "stale-owner", Title = "Đề" });
        db.ClassroomMaterials.Add(new ClassroomMaterial { Id = "material", CourseId = "course", TeacherId = "stale-owner", Title = "Tài liệu", FileName = "lesson.pdf", StoragePathOrUrl = "/internal" });
        db.ClassroomAnnouncements.Add(new ClassroomAnnouncement { Id = "notice", CourseId = "course", TeacherId = "stale-owner", Title = "Thông báo", Body = "Nội dung" });
        await db.SaveChangesAsync();

        var assignments = new TeacherAssignmentsService(db, new UnusedAuditWriter(), new SystemClock(), new IdGenerator());
        var workspace = new TeacherWorkspaceService(db, null!);
        Assert.Contains(await assignments.ListAssignmentsAsync("course-owner", "teacher"), item => item.Id == "assignment");
        Assert.Empty(await assignments.ListAssignmentsAsync("stale-owner", "teacher"));
        Assert.Contains(await workspace.GetExamsAsync("course-owner", isAdmin: false), item => item.Id == "exam");
        Assert.Empty(await workspace.GetExamsAsync("stale-owner", isAdmin: false));
        Assert.Single(await workspace.GetMaterialsAsync("course-owner", isAdmin: false));
        Assert.Empty(await workspace.GetMaterialsAsync("stale-owner", isAdmin: false));
        Assert.Single(await workspace.GetAnnouncementsAsync("course-owner", isAdmin: false));
        Assert.Empty(await workspace.GetAnnouncementsAsync("stale-owner", isAdmin: false));
        await Assert.ThrowsAsync<ForbiddenException>(() => workspace.RevokeMaterialAsync("material", "stale-owner", isAdmin: false));
    }

    [Fact]
    public async Task CourseAssignmentCreationRequiresOwnedApprovedCourse()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        db.Users.Add(new User { Id = "teacher", Role = "teacher", Email = "teacher@example.test" });
        db.TeacherCourses.AddRange(
            new TeacherCourse { Id = "owned", TeacherId = "teacher", Title = "Khóa của tôi", Subject = "Toán", Grade = "12", Status = "approved" },
            new TeacherCourse { Id = "foreign", TeacherId = "other", Title = "Khóa khác", Status = "approved" },
            new TeacherCourse { Id = "draft", TeacherId = "teacher", Title = "Bản nháp", Status = "draft" });
        await db.SaveChangesAsync();
        var service = new TeacherAssignmentsService(db, new UnusedAuditWriter(), new SystemClock(), new IdGenerator());

        var created = await service.CreateCourseAssignmentAsync("teacher", "teacher", "owned", new CreateAssignmentRequestDto
        {
            Title = "  Bài Course-only  ", Description = " Nội dung ", DueDate = DateTimeOffset.UtcNow.AddDays(2), MaxScore = 20
        });

        Assert.Equal("owned", created.CourseId);
        Assert.Equal(string.Empty, created.ClassroomId);
        Assert.Equal("Khóa của tôi", created.CourseName);
        Assert.Equal("Bài Course-only", created.Title);
        Assert.Equal("Nội dung", created.Description);
        Assert.Equal(0, created.TotalStudents);
        Assert.Equal("owned", (await db.Assignments.SingleAsync()).CourseId);
        await Assert.ThrowsAsync<ForbiddenException>(() => service.CreateCourseAssignmentAsync("teacher", "teacher", "foreign", new CreateAssignmentRequestDto { Title = "Unauthorized" }));
        await Assert.ThrowsAsync<ValidationException>(() => service.CreateCourseAssignmentAsync("teacher", "teacher", "draft", new CreateAssignmentRequestDto { Title = "Not published" }));
    }

    [Fact]
    public async Task CourseOnlyExamMistakesHideAnswersUntilCourseResultsAreReleased()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        db.CourseEnrollments.Add(new CourseEnrollment { CourseId = "course", StudentId = "student", TeacherId = "teacher", Status = "active" });
        db.TeacherExams.Add(new TeacherExam
        {
            Id = "exam", CourseId = "course", TeacherId = "teacher", SourceAssessmentId = "assessment",
            Title = "Bài kiểm tra", PublishResults = false
        });
        db.AssessmentAttempts.Add(new AssessmentAttempt
        {
            Id = "attempt", UserId = "student", AssessmentId = "assessment", LessonId = "lesson", SubjectId = "subject",
            CompletedAt = DateTimeOffset.UtcNow, StartedAt = DateTimeOffset.UtcNow
        });
        db.AssessmentResponses.Add(new AssessmentResponse { AttemptId = "attempt", QuestionId = "question", IsCorrect = false });
        db.ContentQuestions.Add(new ContentQuestion { Id = "question", Prompt = "Câu hỏi", CorrectAnswer = "B", Explanation = "Lời giải" });
        await db.SaveChangesAsync();

        var mistake = Assert.Single(await new StudentWorkspaceService(db).GetMistakesAsync("student"));

        Assert.Null(mistake.CorrectAnswer);
        Assert.Equal("Kết quả chưa được giáo viên công bố.", mistake.Explanation);
    }

    [Fact]
    public async Task CourseAssignmentListingAndDetailsRequireCourseEnrollment()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        db.Users.AddRange(
            new User { Id = "enrolled", Role = "learner", Email = "enrolled@example.test" },
            new User { Id = "legacy-learner", Role = "learner", Email = "legacy@example.test" },
            new User { Id = "teacher", Role = "teacher", Email = "teacher@example.test" });
        db.Classrooms.Add(new Classroom { Id = "legacy-class", TeacherId = "teacher", Name = "Lớp cũ" });
        db.ClassroomStudents.Add(new ClassroomStudent { Id = "legacy-membership", ClassroomId = "legacy-class", StudentId = "legacy-learner" });
        db.TeacherCourses.Add(new TeacherCourse { Id = "course", TeacherId = "teacher", Title = "Course", Status = "approved" });
        db.CourseEnrollments.Add(new CourseEnrollment { CourseId = "course", StudentId = "enrolled", TeacherId = "teacher", Status = "active" });
        db.Assignments.Add(new Assignment
        {
            Id = "course-assignment", CourseId = "course", ClassroomId = "legacy-class", CreatedByTeacherId = "teacher",
            Title = "Course assignment", Status = "active", DueDate = DateTimeOffset.UtcNow.AddHours(1)
        });
        await db.SaveChangesAsync();

        var service = new TeacherAssignmentsService(db, new UnusedAuditWriter(), new SystemClock(), new IdGenerator());

        Assert.Equal(1, await db.Assignments.CountAsync());
        Assert.Equal(1, await db.CourseEnrollments.CountAsync(e => e.StudentId == "enrolled" && e.CourseId == "course"));
        Assert.Equal("course-assignment", Assert.Single(await service.ListAssignmentsAsync("enrolled", "learner")).Id);
        Assert.Equal("course-assignment", (await service.GetAssignmentAsync("enrolled", "learner", "course-assignment")).Id);
        var courseScoped = await service.ListAssignmentsPagedAsync("teacher", "teacher", classroomId: "course", page: 1, pageSize: 20);
        var courseAssignment = Assert.Single(courseScoped.Items);
        Assert.Equal("course", courseAssignment.CourseId);
        Assert.Equal("Course", courseAssignment.CourseName);
        Assert.Equal(1, courseAssignment.TotalStudents);
        Assert.Empty(await service.ListAssignmentsAsync("legacy-learner", "learner"));
        await Assert.ThrowsAsync<ForbiddenException>(() => service.GetAssignmentAsync("legacy-learner", "learner", "course-assignment"));
    }

    [Fact]
    public async Task CourseExamListRequiresCourseEnrollmentEvenWhenLegacyClassroomMembershipExists()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        db.Users.AddRange(
            new User { Id = "enrolled", Role = "learner", Email = "enrolled@example.test" },
            new User { Id = "legacy-learner", Role = "learner", Email = "legacy@example.test" });
        db.Classrooms.Add(new Classroom { Id = "legacy-class", TeacherId = "teacher", Name = "Lớp cũ" });
        db.ClassroomStudents.Add(new ClassroomStudent { Id = "legacy-membership", ClassroomId = "legacy-class", StudentId = "legacy-learner" });
        db.TeacherCourses.Add(new TeacherCourse { Id = "course", TeacherId = "teacher", Title = "Course", Status = "approved" });
        db.CourseEnrollments.Add(new CourseEnrollment { CourseId = "course", StudentId = "enrolled", TeacherId = "teacher", Status = "active" });
        db.TeacherExams.Add(new TeacherExam
        {
            Id = "course-exam", CourseId = "course", ClassroomId = "legacy-class", TeacherId = "teacher",
            Title = "Course exam", Status = "published"
        });
        await db.SaveChangesAsync();

        var service = new CourseExamsService(db);
        var enrolledExams = JsonSerializer.SerializeToElement(await service.ListAsync("enrolled", CancellationToken.None));
        var legacyExams = JsonSerializer.SerializeToElement(await service.ListAsync("legacy-learner", CancellationToken.None));

        Assert.Equal(1, enrolledExams.GetArrayLength());
        Assert.Equal("course-exam", enrolledExams[0].GetProperty("Id").GetString());
        Assert.Empty(legacyExams.EnumerateArray());
    }

    [Fact]
    public async Task CourseExamSessionDoesNotStartStandaloneClassroomExam()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        db.Classrooms.Add(new Classroom { Id = "legacy-class", TeacherId = "teacher", Name = "Lớp cũ", Status = "active" });
        db.ClassroomStudents.Add(new ClassroomStudent { Id = "legacy-membership", ClassroomId = "legacy-class", StudentId = "learner" });
        db.TeacherExams.Add(new TeacherExam { Id = "legacy-exam", ClassroomId = "legacy-class", TeacherId = "teacher", Title = "Đề lớp cũ", Status = "published" });
        await db.SaveChangesAsync();

        var service = new StudentPracticeService(db, new SystemClock(), new IdGenerator());

        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.NotFoundException>(() => service.CreateCourseExamSessionAsync("learner", "legacy-exam"));
    }

    [Fact]
    public async Task TeacherScheduleIncludesOwnedCourseDeadlinesExamsAndRecurringSessionsOnly()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        db.Classrooms.AddRange(
            new Classroom { Id = "owned-class", TeacherId = "teacher", Name = "Lớp của tôi" },
            new Classroom { Id = "other-class", TeacherId = "other-teacher", Name = "Lớp khác" });
        db.TeacherCourses.AddRange(
            new TeacherCourse { Id = "owned-course", TeacherId = "teacher", Title = "Khóa của tôi", Status = "approved", StartDate = DateTimeOffset.UtcNow.AddDays(2), EndDate = DateTimeOffset.UtcNow.AddDays(30), ScheduleJson = "{\"version\":1,\"recurringSlots\":[{\"weekday\":1,\"startTime\":\"19:00\",\"endTime\":\"20:00\",\"delivery\":\"online\"}]}" },
            new TeacherCourse { Id = "other-course", TeacherId = "other-teacher", Title = "Khóa khác", Status = "approved", StartDate = DateTimeOffset.UtcNow.AddDays(2) });
        db.Assignments.AddRange(
            new Assignment { Id = "owned-assignment", CourseId = "owned-course", CreatedByTeacherId = "teacher", Title = "Hạn bài", DueDate = DateTimeOffset.UtcNow.AddDays(1) },
            new Assignment { Id = "other-assignment", CourseId = "other-course", CreatedByTeacherId = "other-teacher", Title = "Không thuộc tôi", DueDate = DateTimeOffset.UtcNow.AddDays(1) },
            new Assignment { Id = "linked-course-assignment", CourseId = "owned-course", ClassroomId = "other-class", CreatedByTeacherId = "teacher", Title = "Course scope", DueDate = DateTimeOffset.UtcNow.AddDays(1) },
            new Assignment { Id = "foreign-course-assignment", CourseId = "other-course", ClassroomId = "owned-class", CreatedByTeacherId = "other-teacher", Title = "Foreign course", DueDate = DateTimeOffset.UtcNow.AddDays(1) });
        db.TeacherExams.AddRange(
            new TeacherExam { Id = "owned-exam", CourseId = "owned-course", TeacherId = "teacher", Title = "Kiểm tra khóa", Status = "published" },
            new TeacherExam { Id = "other-exam", CourseId = "other-course", TeacherId = "other-teacher", Title = "Không thuộc tôi", Status = "published" },
            new TeacherExam { Id = "linked-course-exam", CourseId = "owned-course", ClassroomId = "other-class", TeacherId = "teacher", Title = "Course scope", Status = "published" },
            new TeacherExam { Id = "foreign-course-exam", CourseId = "other-course", ClassroomId = "owned-class", TeacherId = "other-teacher", Title = "Foreign course", Status = "published" });
        await db.SaveChangesAsync();

        var schedule = await new TeacherWorkspaceService(db, null!).GetScheduleAsync("teacher", isAdmin: false);

        Assert.True(schedule.Count > 6);
        Assert.Contains(schedule, item => item.Id == "owned-assignment" && item.ClassroomName == "Khóa của tôi");
        Assert.Contains(schedule, item => item.Id == "owned-exam" && item.ClassroomName == "Khóa của tôi");
        Assert.Contains(schedule, item => item.Id == "linked-course-assignment" && item.ClassroomName == "Khóa của tôi");
        Assert.Contains(schedule, item => item.Id == "linked-course-exam" && item.ClassroomName == "Khóa của tôi");
        Assert.Contains(schedule, item => item.Id == "owned-course:start" && item.Kind == "course_start");
        Assert.Contains(schedule, item => item.Id == "owned-course:end" && item.Kind == "course_end");
        Assert.Contains(schedule, item => item.Kind == "course_session" && item.ClassroomId == "owned-course" && item.Details == "Trực tuyến");
        Assert.DoesNotContain(schedule, item => item.Id is "foreign-course-assignment" or "foreign-course-exam");
        Assert.DoesNotContain(schedule, item => item.Id.StartsWith("other-course:", StringComparison.Ordinal));
    }

    [Fact]
    public async Task CourseOnlyAssignment_AllowsEnrolledLearnerToSubmit()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        var clock = new SystemClock();
        db.Users.Add(new User { Id = "learner", Role = "learner", Email = "learner@example.test" });
        db.TeacherCourses.Add(new TeacherCourse { Id = "course", TeacherId = "teacher", Title = "Toán 12", Status = "approved" });
        db.CourseEnrollments.Add(new CourseEnrollment { CourseId = "course", StudentId = "learner", TeacherId = "teacher", Status = "active" });
        db.Assignments.Add(new Assignment
        {
            Id = "assignment", CourseId = "course", CreatedByTeacherId = "teacher",
            Title = "Bài tập", Status = "active", DueDate = clock.UtcNow.AddHours(1)
        });
        await db.SaveChangesAsync();

        var service = new TeacherSubmissionsService(db, new UnusedAuditWriter(), clock, new IdGenerator());
        var submitted = await service.SubmitAssignmentAsync("learner", "learner", "assignment",
            new CreateSubmissionRequestDto { Content = "Lời giải theo course" });

        Assert.Equal("submitted", submitted.Status);
        Assert.Equal(submitted.Content, (await service.GetMySubmissionAsync("learner", "assignment")).Content);
        await service.GradeSubmissionAsync("teacher", "teacher", "assignment", submitted.Id,
            new GradeSubmissionRequestDto { Score = 8, Feedback = "Tốt" });

        var submissionList = Assert.Single(await service.GetTeacherSubmissionsAsync("teacher", "teacher"));
        Assert.Equal("assignment", submissionList.AssignmentId);
        Assert.Equal("course", submissionList.ClassId);
        Assert.Equal("Toán 12", submissionList.ClassName);
        var grade = Assert.Single(await service.GetGradesAsync("teacher", "teacher"));
        Assert.Equal("assignment", grade.AssignmentId);
        Assert.Equal(8, grade.Score);
        Assert.Equal("course", grade.ClassId);
        Assert.Equal("Toán 12", grade.ClassName);

        Assert.Single(await service.GetTeacherSubmissionsAsync("teacher", "teacher", classId: "course"));
        Assert.Single(await service.GetGradesAsync("teacher", "teacher", classId: "course"));
    }

    [Fact]
    public async Task CourseAssignment_CannotBeSubmittedBeforeTeachingStarts()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        var clock = new SystemClock();
        db.Users.Add(new User { Id = "learner", Role = "learner", Email = "learner@example.test" });
        db.TeacherCourses.Add(new TeacherCourse
        {
            Id = "course", TeacherId = "teacher", Title = "Toán 12", Status = "approved",
            StartDate = clock.UtcNow.AddDays(1)
        });
        db.CourseEnrollments.Add(new CourseEnrollment { CourseId = "course", StudentId = "learner", TeacherId = "teacher", Status = "active" });
        db.Assignments.Add(new Assignment
        {
            Id = "assignment", CourseId = "course", Title = "Bài tập", Status = "active", DueDate = clock.UtcNow.AddDays(2)
        });
        await db.SaveChangesAsync();

        var service = new TeacherSubmissionsService(db, new UnusedAuditWriter(), clock, new IdGenerator());
        await Assert.ThrowsAsync<ValidationException>(() => service.SubmitAssignmentAsync("learner", "learner", "assignment",
            new CreateSubmissionRequestDto { Content = "Nộp trước ngày khai giảng" }));
        Assert.Empty(await db.AssignmentSubmissions.ToListAsync());
    }

    [Fact]
    public async Task CourseAssignment_DoesNotAcceptLegacyClassroomRosterAsCourseEnrollment()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        var clock = new SystemClock();
        db.Users.AddRange(
            new User { Id = "learner", Role = "learner", Email = "learner@example.test" },
            new User { Id = "teacher", Role = "teacher", Email = "teacher@example.test" });
        db.Classrooms.Add(new Classroom { Id = "legacy-class", TeacherId = "teacher", Name = "Lớp cũ" });
        db.ClassroomStudents.Add(new ClassroomStudent { Id = "legacy-membership", ClassroomId = "legacy-class", StudentId = "learner" });
        db.TeacherCourses.Add(new TeacherCourse { Id = "course", TeacherId = "teacher", Title = "Toán 12", Status = "approved" });
        db.Assignments.Add(new Assignment
        {
            Id = "assignment", CourseId = "course", ClassroomId = "legacy-class", CreatedByTeacherId = "teacher",
            Title = "Bài tập", Status = "active", DueDate = clock.UtcNow.AddHours(1)
        });
        await db.SaveChangesAsync();

        var service = new TeacherSubmissionsService(db, new UnusedAuditWriter(), clock, new IdGenerator());
        await Assert.ThrowsAsync<NotFoundException>(() => service.SubmitAssignmentAsync("learner", "learner", "assignment",
            new CreateSubmissionRequestDto { Content = "Không được phép qua roster cũ" }));
    }

    [Fact]
    public async Task Draft_RemainsPrivate_UntilEnrolledLearnerSubmits()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        var clock = new SystemClock();
        db.Users.AddRange(
            new User { Id = "learner", Role = "learner", Email = "learner@example.test" },
            new User { Id = "teacher", Role = "teacher", Email = "teacher@example.test" });
        db.TeacherCourses.Add(new TeacherCourse { Id = "course", TeacherId = "teacher", Title = "Toán 12", Status = "approved" });
        db.CourseEnrollments.Add(new CourseEnrollment { CourseId = "course", StudentId = "learner", TeacherId = "teacher", Status = "active" });
        db.Assignments.Add(new Assignment
        {
            Id = "assignment", CourseId = "course", CreatedByTeacherId = "teacher",
            Title = "Bài tập", Status = "active", DueDate = clock.UtcNow.AddHours(1)
        });
        await db.SaveChangesAsync();
        var service = new TeacherSubmissionsService(db, new UnusedAuditWriter(), clock, new IdGenerator());
        var draftRequest = new CreateSubmissionRequestDto { Content = "Lời giải nháp", SaveAsDraft = true };

        await Assert.ThrowsAsync<NotFoundException>(() =>
            service.SubmitAssignmentAsync("other", "learner", "assignment", draftRequest));
        var draft = await service.SubmitAssignmentAsync("learner", "learner", "assignment", draftRequest);

        Assert.Equal("draft", draft.Status);
        Assert.Equal(draft.Content, (await service.GetMySubmissionAsync("learner", "assignment")).Content);
        Assert.Empty(await service.GetAssignmentSubmissionsAsync("teacher", "teacher", "assignment"));
        await Assert.ThrowsAsync<NotFoundException>(() => service.GradeSubmissionAsync(
            "teacher", "teacher", "assignment", draft.Id, new GradeSubmissionRequestDto { Score = 0 }));

        var submitted = await service.SubmitAssignmentAsync("learner", "learner", "assignment",
            new CreateSubmissionRequestDto { Content = "Lời giải hoàn chỉnh" });

        Assert.Equal(draft.Id, submitted.Id);
        Assert.Equal("submitted", submitted.Status);
        Assert.Equal(submitted.Content, Assert.Single(await service.GetAssignmentSubmissionsAsync("teacher", "teacher", "assignment")).Content);
        await Assert.ThrowsAsync<ConflictException>(() =>
            service.SubmitAssignmentAsync("learner", "learner", "assignment", draftRequest));
    }

    [Fact]
    public async Task LegacyClassroomAssignmentWritesAreReadOnly()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new StudyAIDbContext(options);
        var clock = new SystemClock();
        db.Users.Add(new User { Id = "learner", Role = "learner", Email = "learner@example.test" });
        db.Classrooms.Add(new Classroom { Id = "legacy", TeacherId = "teacher", Name = "Lớp cũ" });
        db.ClassroomStudents.Add(new ClassroomStudent { Id = "membership", ClassroomId = "legacy", StudentId = "learner" });
        db.Assignments.Add(new Assignment
        {
            Id = "legacy-assignment", ClassroomId = "legacy", CreatedByTeacherId = "teacher",
            Title = "Bài lịch sử", Status = "active", DueDate = clock.UtcNow.AddDays(1)
        });
        db.AssignmentSubmissions.Add(new AssignmentSubmission
        {
            Id = "submission", AssignmentId = "legacy-assignment", StudentId = "learner",
            Content = "Bài đã nộp", Status = "submitted", SubmittedAt = clock.UtcNow
        });
        await db.SaveChangesAsync();

        var assignments = new TeacherAssignmentsService(db, new UnusedAuditWriter(), clock, new IdGenerator());
        var submissions = new TeacherSubmissionsService(db, new UnusedAuditWriter(), clock, new IdGenerator());
        await Assert.ThrowsAsync<CourseScopeRequiredException>(() => assignments.UpdateAssignmentAsync("teacher", "teacher", "legacy-assignment", new UpdateAssignmentRequestDto { Title = "Sửa" }));
        await Assert.ThrowsAsync<CourseScopeRequiredException>(() => assignments.DeleteAssignmentAsync("teacher", "teacher", "legacy-assignment"));
        await Assert.ThrowsAsync<CourseScopeRequiredException>(() => submissions.SubmitAssignmentAsync("learner", "learner", "legacy-assignment", new CreateSubmissionRequestDto { Content = "Nộp mới" }));
        await Assert.ThrowsAsync<CourseScopeRequiredException>(() => submissions.GradeSubmissionAsync("teacher", "teacher", "legacy-assignment", "submission", new GradeSubmissionRequestDto { Score = 8 }));

        Assert.Equal("Bài lịch sử", (await db.Assignments.SingleAsync()).Title);
        Assert.Equal("Bài đã nộp", (await db.AssignmentSubmissions.SingleAsync()).Content);
    }

    private sealed class UnusedAuditWriter : IAuditWriter
    {
        public Task WriteStaffAuditAsync(string action, string targetType, string? targetId = null,
            string? beforeState = null, string? afterState = null, CancellationToken cancellationToken = default) =>
            throw new InvalidOperationException("No staff audit events expected.");
    }
}
