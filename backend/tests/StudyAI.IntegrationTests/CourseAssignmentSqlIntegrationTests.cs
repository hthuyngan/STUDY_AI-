using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Data;
using StudyAI.Features.Teacher;
using StudyAI.Features.Student;
using StudyAI.Common.Utilities;

namespace StudyAI.IntegrationTests;

public sealed class CourseAssignmentSqlIntegrationTests(StudyAIApiFixture fixture) : IClassFixture<StudyAIApiFixture>
{
    [Fact]
    public async Task LegacyClassroomRosterCannotSubmitCourseOnlyAssignment()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseAssignmentSqlIntegrationTests));
        Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);

        var suffix = Guid.NewGuid().ToString("N");
        var teacherId = $"roster-teacher-{suffix}";
        var learnerId = $"roster-learner-{suffix}";
        var classroomId = $"roster-class-{suffix}";
        var courseId = $"roster-course-{suffix}";
        var assignmentId = $"roster-assignment-{suffix}";
        db.Users.AddRange(
            new StudyAI.Models.User { Id = teacherId, Role = "teacher", Email = $"{teacherId}@example.test" },
            new StudyAI.Models.User { Id = learnerId, Role = "learner", Email = $"{learnerId}@example.test" });
        db.Classrooms.Add(new StudyAI.Models.Classroom { Id = classroomId, TeacherId = teacherId, Name = "Legacy classroom" });
        db.ClassroomStudents.Add(new StudyAI.Models.ClassroomStudent { Id = $"membership-{suffix}", ClassroomId = classroomId, StudentId = learnerId });
        db.TeacherCourses.Add(new StudyAI.Models.TeacherCourse { Id = courseId, TeacherId = teacherId, Title = "Course", Status = "approved" });
        db.Assignments.Add(new StudyAI.Models.Assignment
        {
            Id = assignmentId, CourseId = courseId, ClassroomId = classroomId, CreatedByTeacherId = teacherId,
            Title = "Course assignment", Status = "active", DueDate = DateTimeOffset.UtcNow.AddDays(1)
        });
        await db.SaveChangesAsync();

        var service = new TeacherSubmissionsService(db, scope.ServiceProvider.GetRequiredService<IAuditWriter>(),
            scope.ServiceProvider.GetRequiredService<IClock>(), new IdGenerator());
        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.NotFoundException>(() =>
            service.SubmitAssignmentAsync(learnerId, "learner", assignmentId, new CreateSubmissionRequestDto { Content = "Denied" }));
        Assert.Empty(await db.AssignmentSubmissions.AsNoTracking().Where(s => s.AssignmentId == assignmentId).ToListAsync());
    }

    [Fact]
    public async Task CourseSubmissionReadAndGradeRejectStaleCreatorAndLegacyClassroomOwnership()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseAssignmentSqlIntegrationTests));
        Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);

        var suffix = Guid.NewGuid().ToString("N");
        var teacherId = $"scope-teacher-{suffix}";
        var studentId = $"scope-student-{suffix}";
        var courseOwnerId = $"scope-course-owner-{suffix}";
        var classroomId = $"scope-class-{suffix}";
        var courseId = $"scope-course-{suffix}";
        var assignmentId = $"scope-assignment-{suffix}";
        var submissionId = $"scope-submission-{suffix}";
        db.Users.AddRange(
            new StudyAI.Models.User { Id = teacherId, Role = "teacher", Email = $"{teacherId}@example.test" },
            new StudyAI.Models.User { Id = studentId, Role = "learner", Email = $"{studentId}@example.test" },
            new StudyAI.Models.User { Id = courseOwnerId, Role = "teacher", Email = $"{courseOwnerId}@example.test" });
        db.Classrooms.Add(new StudyAI.Models.Classroom { Id = classroomId, TeacherId = teacherId, Name = "Legacy classroom" });
        db.TeacherCourses.Add(new StudyAI.Models.TeacherCourse { Id = courseId, TeacherId = courseOwnerId, Title = "Foreign Course", Status = "approved" });
        db.Assignments.Add(new StudyAI.Models.Assignment
        {
            Id = assignmentId, CourseId = courseId, ClassroomId = classroomId, CreatedByTeacherId = teacherId,
            Title = "Cross-scope assignment", Status = "active", DueDate = DateTimeOffset.UtcNow.AddDays(1)
        });
        db.AssignmentSubmissions.Add(new StudyAI.Models.AssignmentSubmission
        {
            Id = submissionId, AssignmentId = assignmentId, StudentId = studentId, Content = "Answer",
            Status = "submitted", SubmittedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync();

        var service = new TeacherSubmissionsService(db, scope.ServiceProvider.GetRequiredService<IAuditWriter>(),
            scope.ServiceProvider.GetRequiredService<IClock>(), new IdGenerator());

        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ForbiddenException>(() =>
            service.GetAssignmentSubmissionsAsync(teacherId, "teacher", assignmentId));
        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ForbiddenException>(() =>
            service.GradeSubmissionAsync(teacherId, "teacher", assignmentId, submissionId, new GradeSubmissionRequestDto { Score = 8 }));
        Assert.Equal("submitted", await db.AssignmentSubmissions.AsNoTracking().Where(s => s.Id == submissionId).Select(s => s.Status).SingleAsync());
    }

    [Fact]
    public async Task CourseAssignmentCreationIsPersistedAndRejectsForeignCourseOwner()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseAssignmentSqlIntegrationTests));
        Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);

        var suffix = Guid.NewGuid().ToString("N");
        var teacherId = $"assign-teacher-{suffix}";
        var foreignTeacherId = $"assign-other-{suffix}";
        var courseId = $"assign-course-{suffix}";
        var foreignCourseId = $"assign-foreign-{suffix}";
        db.Users.AddRange(
            new StudyAI.Models.User { Id = teacherId, Role = "teacher", Email = $"{teacherId}@example.test" },
            new StudyAI.Models.User { Id = foreignTeacherId, Role = "teacher", Email = $"{foreignTeacherId}@example.test" });
        db.TeacherCourses.AddRange(
            new StudyAI.Models.TeacherCourse { Id = courseId, TeacherId = teacherId, Title = "SQL Course", Subject = "Toán", Grade = "12", Status = "approved" },
            new StudyAI.Models.TeacherCourse { Id = foreignCourseId, TeacherId = foreignTeacherId, Title = "Foreign Course", Status = "approved" });
        await db.SaveChangesAsync();

        var service = new TeacherAssignmentsService(db,
            scope.ServiceProvider.GetRequiredService<IAuditWriter>(),
            scope.ServiceProvider.GetRequiredService<IClock>(),
            scope.ServiceProvider.GetRequiredService<IIdGenerator>());
        var result = await service.CreateCourseAssignmentAsync(teacherId, "teacher", courseId,
            new CreateAssignmentRequestDto { Title = "SQL assignment", DueDate = DateTimeOffset.UtcNow.AddDays(1), MaxScore = 10 });

        Assert.Equal(courseId, result.CourseId);
        Assert.Equal("SQL Course", result.CourseName);
        Assert.Equal(courseId, await db.Assignments.AsNoTracking().Where(a => a.Id == result.Id).Select(a => a.CourseId).SingleAsync());
        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ForbiddenException>(() =>
            service.CreateCourseAssignmentAsync(teacherId, "teacher", foreignCourseId, new CreateAssignmentRequestDto { Title = "Denied" }));
    }

    [Fact]
    public async Task StudentCourseGradesAreEnrollmentScopedAndPersistedOnSqlServer()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseAssignmentSqlIntegrationTests));
        Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);

        var suffix = Guid.NewGuid().ToString("N");
        var learnerId = $"grades-learner-{suffix}";
        var legacyLearnerId = $"grades-legacy-{suffix}";
        var teacherId = $"grades-teacher-{suffix}";
        var courseId = $"grades-course-{suffix}";
        var classroomId = $"grades-class-{suffix}";
        var assignmentId = $"grades-assignment-{suffix}";
        db.Users.AddRange(
            new StudyAI.Models.User { Id = learnerId, Role = "learner", Email = $"{learnerId}@example.test" },
            new StudyAI.Models.User { Id = legacyLearnerId, Role = "learner", Email = $"{legacyLearnerId}@example.test" },
            new StudyAI.Models.User { Id = teacherId, Role = "teacher", Email = $"{teacherId}@example.test" });
        db.Classrooms.Add(new StudyAI.Models.Classroom { Id = classroomId, TeacherId = teacherId, Name = "Legacy class" });
        db.ClassroomStudents.Add(new StudyAI.Models.ClassroomStudent { Id = $"grades-membership-{suffix}", ClassroomId = classroomId, StudentId = legacyLearnerId });
        db.TeacherCourses.Add(new StudyAI.Models.TeacherCourse { Id = courseId, TeacherId = teacherId, Title = "Course grades", Status = "approved" });
        db.CourseEnrollments.Add(new StudyAI.Models.CourseEnrollment { CourseId = courseId, StudentId = learnerId, TeacherId = teacherId, Status = "active" });
        db.Assignments.Add(new StudyAI.Models.Assignment { Id = assignmentId, CourseId = courseId, ClassroomId = classroomId, CreatedByTeacherId = teacherId, Title = "Graded course work", MaxScore = 10 });
        db.AssignmentSubmissions.Add(new StudyAI.Models.AssignmentSubmission { Id = $"grades-submission-{suffix}", AssignmentId = assignmentId, StudentId = learnerId, Content = "Answer", Status = "graded", Score = 8, Feedback = "Good" });
        await db.SaveChangesAsync();

        var service = new TeacherSubmissionsService(db, scope.ServiceProvider.GetRequiredService<IAuditWriter>(),
            scope.ServiceProvider.GetRequiredService<IClock>(), new IdGenerator());
        var result = await service.GetMyCourseGradesAsync(learnerId, courseId);

        var grade = Assert.Single(result);
        Assert.Equal(assignmentId, grade.AssignmentId);
        Assert.Equal(8, grade.Score);
        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.NotFoundException>(() => service.GetMyCourseGradesAsync(legacyLearnerId, courseId));
    }

    [Fact]
    public async Task CourseExamResultsAuthorizationUsesPersistedCourseOwnerOnSqlServer()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseAssignmentSqlIntegrationTests));
        Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);

        var suffix = Guid.NewGuid().ToString("N");
        var ownerId = $"exam-course-owner-{suffix}";
        var staleId = $"exam-stale-teacher-{suffix}";
        var courseId = $"exam-course-{suffix}";
        var examId = $"exam-course-result-{suffix}";
        var learnerId = $"exam-course-learner-{suffix}";
        db.Users.AddRange(
            new StudyAI.Models.User { Id = ownerId, Role = "teacher", Email = $"{ownerId}@example.test" },
            new StudyAI.Models.User { Id = staleId, Role = "teacher", Email = $"{staleId}@example.test" },
            new StudyAI.Models.User { Id = learnerId, Role = "learner", Email = $"{learnerId}@example.test" });
        db.Classrooms.Add(new StudyAI.Models.Classroom { Id = $"legacy-{suffix}", TeacherId = staleId, Name = "Legacy class" });
        db.TeacherCourses.Add(new StudyAI.Models.TeacherCourse { Id = courseId, TeacherId = ownerId, Title = "Course exam", Status = "approved" });
        db.ContentAssessments.Add(new StudyAI.Models.ContentAssessment { Id = $"source-{suffix}", Title = "Course assessment", Status = "published" });
        db.TeacherExams.Add(new StudyAI.Models.TeacherExam
        {
            Id = examId, CourseId = courseId, ClassroomId = $"legacy-{suffix}", TeacherId = staleId,
            SourceAssessmentId = $"source-{suffix}", Title = "Course test", Status = "published"
        });
        db.AssessmentAttempts.AddRange(
            new StudyAI.Models.AssessmentAttempt { Id = $"exam-complete-{suffix}", UserId = learnerId, AssessmentId = $"source-{suffix}", CompletionStatus = "completed", SuspendDataJson = $"{{\"teacherExamId\":\"{examId}\"}}" },
            new StudyAI.Models.AssessmentAttempt { Id = $"exam-progress-{suffix}", UserId = learnerId, AssessmentId = $"source-{suffix}", CompletionStatus = "in_progress", SuspendDataJson = $"{{\"teacherExamId\":\"{examId}\"}}" });
        await db.SaveChangesAsync();

        var service = new TeacherExamResultsService(db);
        var allowed = await service.ListAsync(examId, ownerId, false, default);
        Assert.True(allowed.Found);
        Assert.False(allowed.Forbidden);
        var results = Assert.IsAssignableFrom<IEnumerable<object>>(allowed.Items);
        Assert.Single(results);
        var denied = await service.ListAsync(examId, staleId, false, default);
        Assert.True(denied.Found);
        Assert.True(denied.Forbidden);
    }

    [Fact]
    public async Task StudentCourseWorkspaceIsEnrollmentScopedAndFiltersPersistedContentOnSqlServer()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseAssignmentSqlIntegrationTests));
        Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);
        var suffix = Guid.NewGuid().ToString("N");
        var learnerId = $"workspace-learner-{suffix}";
        var teacherId = $"workspace-teacher-{suffix}";
        var courseId = $"workspace-course-{suffix}";
        var otherCourseId = $"workspace-other-{suffix}";
        var otherLearnerId = $"workspace-other-learner-{suffix}";
        db.Users.AddRange(
            new StudyAI.Models.User { Id = learnerId, Role = "learner", Email = $"{learnerId}@example.test" },
            new StudyAI.Models.User { Id = otherLearnerId, Role = "learner", Email = $"{otherLearnerId}@example.test" },
            new StudyAI.Models.User { Id = teacherId, Role = "teacher", Email = $"{teacherId}@example.test" });
        db.TeacherCourses.AddRange(
            new StudyAI.Models.TeacherCourse { Id = courseId, TeacherId = teacherId, Title = "SQL Workspace", Status = "approved" },
            new StudyAI.Models.TeacherCourse { Id = otherCourseId, TeacherId = teacherId, Title = "Private Course", Status = "approved" });
        db.CourseEnrollments.Add(new StudyAI.Models.CourseEnrollment { CourseId = courseId, StudentId = learnerId, TeacherId = teacherId, Status = "active" });
        db.ClassroomAnnouncements.AddRange(
            new StudyAI.Models.ClassroomAnnouncement { Id = $"workspace-notice-{suffix}", CourseId = courseId, Title = "Published notice", Body = "Visible" },
            new StudyAI.Models.ClassroomAnnouncement { Id = $"workspace-other-notice-{suffix}", CourseId = otherCourseId, Title = "Private notice", Body = "Hidden" });
        db.ClassroomMaterials.AddRange(
            new StudyAI.Models.ClassroomMaterial { Id = $"workspace-material-{suffix}", CourseId = courseId, TeacherId = teacherId, Title = "Visible file", FileName = "visible.pdf", StoragePathOrUrl = "/visible.pdf" },
            new StudyAI.Models.ClassroomMaterial { Id = $"workspace-revoked-{suffix}", CourseId = courseId, TeacherId = teacherId, Title = "Revoked file", IsRevoked = true },
            new StudyAI.Models.ClassroomMaterial { Id = $"workspace-other-file-{suffix}", CourseId = otherCourseId, TeacherId = teacherId, Title = "Private file", StoragePathOrUrl = "/private.pdf" });
        db.Assignments.Add(new StudyAI.Models.Assignment { Id = $"workspace-assignment-{suffix}", CourseId = courseId, CreatedByTeacherId = teacherId, Title = "Visible assignment", Status = "active", DueDate = DateTimeOffset.UtcNow.AddDays(1) });
        db.ContentAssessments.AddRange(
            new StudyAI.Models.ContentAssessment { Id = $"workspace-assessment-{suffix}", Title = "Visible assessment", AssessmentPurpose = "exam_template", TemplateScope = "curriculum", Status = "published" },
            new StudyAI.Models.ContentAssessment { Id = $"workspace-hidden-assessment-{suffix}", Title = "Hidden assessment", AssessmentPurpose = "exam_template", TemplateScope = "curriculum", Status = "published" });
        db.TeacherExams.AddRange(
            new StudyAI.Models.TeacherExam { Id = $"workspace-exam-{suffix}", CourseId = courseId, TeacherId = teacherId, Title = "Visible exam", Status = "published", SourceAssessmentId = $"workspace-assessment-{suffix}", PublishResults = true },
            new StudyAI.Models.TeacherExam { Id = $"workspace-hidden-exam-{suffix}", CourseId = courseId, TeacherId = teacherId, Title = "Hidden result exam", Status = "published", SourceAssessmentId = $"workspace-hidden-assessment-{suffix}", PublishResults = false },
            new StudyAI.Models.TeacherExam { Id = $"workspace-draft-exam-{suffix}", CourseId = courseId, TeacherId = teacherId, Title = "Draft exam", Status = "draft" });
        db.AssessmentAttempts.AddRange(
            new StudyAI.Models.AssessmentAttempt { Id = $"workspace-attempt-{suffix}", UserId = learnerId, AssessmentId = $"workspace-assessment-{suffix}", LessonId = "", SubjectId = "", CompletionStatus = "completed", CompletedAt = DateTimeOffset.UtcNow, ScoreRaw = 8, ScoreMax = 10, SuspendDataJson = System.Text.Json.JsonSerializer.Serialize(new { teacherExamId = $"workspace-exam-{suffix}" }) },
            new StudyAI.Models.AssessmentAttempt { Id = $"workspace-hidden-attempt-{suffix}", UserId = learnerId, AssessmentId = $"workspace-hidden-assessment-{suffix}", LessonId = "", SubjectId = "", CompletionStatus = "completed", CompletedAt = DateTimeOffset.UtcNow, ScoreRaw = 9, ScoreMax = 10 },
            new StudyAI.Models.AssessmentAttempt { Id = $"workspace-other-user-attempt-{suffix}", UserId = otherLearnerId, AssessmentId = $"workspace-assessment-{suffix}", LessonId = "", SubjectId = "", CompletionStatus = "completed", CompletedAt = DateTimeOffset.UtcNow, ScoreRaw = 10, ScoreMax = 10 });
        await db.SaveChangesAsync();

        var service = new StudentWorkspaceService(db);
        var result = await service.GetCourseWorkspaceAsync(learnerId, courseId);
        Assert.Equal("SQL Workspace", result.Title);
        Assert.Equal("Published notice", Assert.Single(result.Notices).Title);
        Assert.Equal("Visible file", Assert.Single(result.Materials).Title);
        Assert.Equal("Visible assignment", Assert.Single(result.Assignments).Title);
        Assert.Equal(2, result.Exams.Count);
        var releasedResult = Assert.Single(result.ExamResults);
        Assert.Equal("Visible exam", releasedResult.ExamTitle);
        Assert.Equal(8, releasedResult.Score);
        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.NotFoundException>(() => service.GetCourseWorkspaceAsync("un-enrolled-" + suffix, courseId));
    }

    [Fact]
    public async Task CourseAssignmentDetailsIgnoreLegacyCreatorAndClassroomOwnershipOnSqlServer()
    {
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseAssignmentSqlIntegrationTests));
        Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);
        var suffix = Guid.NewGuid().ToString("N");
        var staleTeacherId = $"detail-stale-{suffix}";
        var ownerId = $"detail-owner-{suffix}";
        var classroomId = $"detail-class-{suffix}";
        var courseId = $"detail-course-{suffix}";
        var assignmentId = $"detail-assignment-{suffix}";
        db.Users.AddRange(
            new StudyAI.Models.User { Id = staleTeacherId, Role = "teacher", Email = $"{staleTeacherId}@example.test" },
            new StudyAI.Models.User { Id = ownerId, Role = "teacher", Email = $"{ownerId}@example.test" });
        db.Classrooms.Add(new StudyAI.Models.Classroom { Id = classroomId, TeacherId = staleTeacherId, Name = "Legacy Classroom" });
        db.TeacherCourses.Add(new StudyAI.Models.TeacherCourse { Id = courseId, TeacherId = ownerId, Title = "Owned Course", Status = "approved" });
        db.Assignments.Add(new StudyAI.Models.Assignment
        {
            Id = assignmentId, CourseId = courseId, ClassroomId = classroomId, CreatedByTeacherId = staleTeacherId,
            Title = "Course assignment", Status = "active", DueDate = DateTimeOffset.UtcNow.AddDays(1)
        });
        await db.SaveChangesAsync();
        var service = new TeacherAssignmentsService(db, scope.ServiceProvider.GetRequiredService<IAuditWriter>(),
            scope.ServiceProvider.GetRequiredService<IClock>(), scope.ServiceProvider.GetRequiredService<IIdGenerator>());

        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ForbiddenException>(() => service.GetAssignmentAsync(staleTeacherId, "teacher", assignmentId));
        var detail = await service.GetAssignmentAsync(ownerId, "teacher", assignmentId);
        Assert.Equal(courseId, detail.CourseId);
        Assert.Equal("Owned Course", detail.CourseName);
    }
}
