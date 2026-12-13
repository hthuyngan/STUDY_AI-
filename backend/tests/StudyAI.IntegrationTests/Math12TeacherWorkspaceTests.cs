using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Teacher;
using StudyAI.Models;
using Xunit;

namespace StudyAI.IntegrationTests;

public class Math12TeacherWorkspaceTests : IClassFixture<StudyAIApiFixture>
{
    private readonly HttpClient _client;
    private readonly StudyAIApiFixture _factory;
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    public Math12TeacherWorkspaceTests(StudyAIApiFixture factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    private async Task<(string UserId, string Token)> CreateUserWithRoleAsync(string prefix, string role)
    {
        var email = $"{prefix}_{Guid.NewGuid():N}@studyai.test";
        var regResp = await _client.PostAsync("/api/v1/auth/register", new StringContent(
            JsonSerializer.Serialize(new { email, password = "Password@123456", displayName = prefix, grade = "12" }),
            Encoding.UTF8,
            "application/json"));
        Assert.Equal(HttpStatusCode.Created, regResp.StatusCode);

        string userId;
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var user = await db.Users.FirstAsync(u => u.EmailNormalized == email.ToUpperInvariant());
            user.Role = role;
            userId = user.Id;
            await db.SaveChangesAsync();
        }

        var loginResp = await _client.PostAsync("/api/v1/auth/login", new StringContent(
            JsonSerializer.Serialize(new { email, password = "Password@123456" }),
            Encoding.UTF8,
            "application/json"));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        using var doc = JsonDocument.Parse(await loginResp.Content.ReadAsStringAsync());
        return (userId, doc.RootElement.GetProperty("accessToken").GetString()!);
    }

    [Fact]
    public async Task TeacherAiAssistantUsesOwnedApprovedCourseAndEnrollmentScope()
    {
        var suffix = Guid.NewGuid().ToString("N");
        var teacherId = $"course-ai-teacher-{suffix}";
        var foreignTeacherId = $"course-ai-other-{suffix}";
        var courseId = $"course-ai-{suffix}";
        var foreignCourseId = $"course-ai-foreign-{suffix}";
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(TeacherAiAssistantUsesOwnedApprovedCourseAndEnrollmentScope));
            Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);
            db.Users.AddRange(
                new User { Id = teacherId, Role = "teacher", Email = $"{teacherId}@studyai.test" },
                new User { Id = foreignTeacherId, Role = "teacher", Email = $"{foreignTeacherId}@studyai.test" },
                new User { Id = $"course-ai-student-{suffix}", Role = "learner", Email = $"course-ai-student-{suffix}@studyai.test" });
            db.TeacherCourses.AddRange(
                new TeacherCourse { Id = courseId, TeacherId = teacherId, Title = "SQL AI Course", Subject = "Vật lý", Grade = "12", Status = "approved" },
                new TeacherCourse { Id = foreignCourseId, TeacherId = foreignTeacherId, Title = "Foreign SQL Course", Status = "approved" });
            db.CourseEnrollments.Add(new CourseEnrollment
            {
                CourseId = courseId, StudentId = $"course-ai-student-{suffix}", TeacherId = teacherId, Status = "active"
            });
            await db.SaveChangesAsync();
        }

        using var serviceScope = _factory.Services.CreateScope();
        var workspace = serviceScope.ServiceProvider.GetRequiredService<ITeacherWorkspaceService>();
        var response = await workspace.RunAiAssistantAsync(
            new TeacherAiAssistantRequestDto { CourseId = courseId, Prompt = "Soạn bài" }, teacherId, false);
        Assert.Equal(courseId, response.CourseId);
        Assert.Equal("SQL AI Course", response.CourseName);
        Assert.Equal(1, response.StudentCount);
        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ForbiddenException>(() => workspace.RunAiAssistantAsync(
            new TeacherAiAssistantRequestDto { CourseId = foreignCourseId, Prompt = "Soạn bài" }, teacherId, false));
    }

    [Fact]
    public async Task CourseMaterialsAndAnnouncementsUseCourseOwnershipAndEnrollment()
    {
        var suffix = Guid.NewGuid().ToString("N");
        var teacherId = $"course-material-teacher-{suffix}";
        var learnerId = $"course-material-learner-{suffix}";
        var foreignTeacherId = $"course-material-other-{suffix}";
        var courseId = $"course-material-{suffix}";
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseMaterialsAndAnnouncementsUseCourseOwnershipAndEnrollment));
            Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", db.Database.GetDbConnection().Database);
            db.Users.AddRange(
                new User { Id = teacherId, Role = "teacher", Email = $"{teacherId}@studyai.test" },
                new User { Id = learnerId, Role = "learner", Email = $"{learnerId}@studyai.test" },
                new User { Id = foreignTeacherId, Role = "teacher", Email = $"{foreignTeacherId}@studyai.test" });
            db.TeacherCourses.Add(new TeacherCourse { Id = courseId, TeacherId = teacherId, Title = "Course materials", Status = "approved" });
            await db.SaveChangesAsync();
        }

        using var serviceScope = _factory.Services.CreateScope();
        var workspace = serviceScope.ServiceProvider.GetRequiredService<ITeacherWorkspaceService>();
        var material = await workspace.CreateMaterialAsync(new CreateClassroomMaterialRequestDto
        {
            CourseId = courseId, Title = "Lecture notes", Category = "lecture_note", FileName = "notes.txt",
            MimeType = "text/plain", FileSizeBytes = 5, StoragePathOrUrl = "/uploads/course-test.txt"
        }, teacherId, false);
        Assert.Equal(courseId, material.CourseId);
        Assert.Null(material.ClassroomId);
        Assert.Single(await workspace.GetMaterialsAsync(teacherId, false, courseId: courseId));
        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ForbiddenException>(() => workspace.CreateMaterialAsync(
            new CreateClassroomMaterialRequestDto { CourseId = courseId, Title = "Foreign", FileName = "x.txt", FileSizeBytes = 1, StoragePathOrUrl = "/uploads/foreign.txt" },
            foreignTeacherId, false));

        var announcement = await workspace.CreateAnnouncementAsync(new CreateClassroomAnnouncementRequestDto
        {
            CourseId = courseId, Title = "Welcome", Body = "Welcome to the course"
        }, teacherId, false);
        Assert.Equal(courseId, announcement.CourseId);
        Assert.Single(await workspace.GetAnnouncementsAsync(teacherId, false, courseId: courseId));

        await Assert.ThrowsAsync<StudyAI.Common.Exceptions.ForbiddenException>(() => workspace.DownloadMaterialAsync(material.Id, learnerId, false));
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            DatabaseSafetyGuard.EnsureSafeTestDatabase(db.Database.GetConnectionString(), nameof(CourseMaterialsAndAnnouncementsUseCourseOwnershipAndEnrollment));
            db.CourseEnrollments.Add(new CourseEnrollment { CourseId = courseId, StudentId = learnerId, TeacherId = teacherId, Status = "settled" });
            await db.SaveChangesAsync();
        }
        var root = Path.Combine(AppContext.BaseDirectory, "App_Data", "uploads", "classroom-materials");
        Directory.CreateDirectory(root);
        var storedFile = Path.Combine(root, $"{material.Id}.txt");
        await File.WriteAllTextAsync(storedFile, "notes");
        try
        {
            var downloaded = await workspace.DownloadMaterialAsync(material.Id, learnerId, false);
            using var reader = new StreamReader(downloaded.Stream);
            Assert.Equal("notes", await reader.ReadToEndAsync());
        }
        finally
        {
            if (File.Exists(storedFile)) File.Delete(storedFile);
        }
    }

    [Fact]
    public async Task TeacherWorkspace_Ownership_Exams_Materials_Announcements_And_AiAssistant_Work()
    {
        var (teacher1Id, teacher1Token) = await CreateUserWithRoleAsync("tch1", "teacher");
        var (_, teacher2Token) = await CreateUserWithRoleAsync("tch2", "teacher");
        var (_, learnerToken) = await CreateUserWithRoleAsync("lrn_t", "learner");

        var classId = $"cls-{Guid.NewGuid():N}";
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            db.Classrooms.Add(new Classroom
            {
                Id = classId,
                Name = "Lớp 12A1 Toán",
                Code = $"12A1-{Guid.NewGuid():N}".Substring(0, 12),
                Grade = "12",
                Subject = "Toán 12",
                TeacherId = teacher1Id,
                Status = "active"
            });
            await db.SaveChangesAsync();
        }

        // Learner cannot access teacher workspace -> 403
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", learnerToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.GetAsync("/api/v1/teacher/workspace/exams")).StatusCode);

        // Teacher 2 cannot create exam or material in Teacher 1's classroom -> 403
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", teacher2Token);
        var crossExamResp = await _client.PostAsync("/api/v1/teacher/workspace/exams", new StringContent(
            JsonSerializer.Serialize(new CreateTeacherExamRequestDto { ClassroomId = classId, Title = "Cross Exam", DurationMinutes = 45 }),
            Encoding.UTF8,
            "application/json"));
        Assert.Equal(HttpStatusCode.Forbidden, crossExamResp.StatusCode);

        // Seed published ContentAssessment with 1 question for valid exam publishing
        var srcSubjId = StudyAI.Common.Utilities.ProductScope.SubjectId;
        var srcChapId = $"chap-{Guid.NewGuid():N}";
        var srcLesId = $"les-{Guid.NewGuid():N}";
        var srcAssessmentId = $"asm-src-{Guid.NewGuid():N}";
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            if (!await db.ContentSubjects.AnyAsync(s => s.Id == srcSubjId))
            {
                db.ContentSubjects.Add(new ContentSubject
                {
                    Id = srcSubjId,
                    Name = "Toán 12",
                    Code = $"M12-{Guid.NewGuid():N}"[..10],
                    Grade = "12"
                });
            }
            db.ContentChapters.Add(new ContentChapter
            {
                Id = srcChapId,
                SubjectId = srcSubjId,
                Title = "Chương 1",
                Status = "published",
                IsActive = true
            });
            db.ContentLessons.Add(new ContentLesson
            {
                Id = srcLesId,
                ChapterId = srcChapId,
                AuthorId = teacher1Id,
                Title = "Bài 1",
                Status = "published"
            });
            db.ContentAssessments.Add(new ContentAssessment
            {
                Id = srcAssessmentId,
                LessonId = srcLesId,
                Title = "Đề mẫu Chương 1",
                Status = "published"
            });
            db.ContentQuestions.Add(new ContentQuestion
            {
                Id = $"q-{Guid.NewGuid():N}",
                AssessmentId = srcAssessmentId,
                SubjectId = srcSubjId,
                ChapterId = srcChapId,
                Prompt = "Tìm cực đại của hàm số y = x^3 - 3x.",
                CorrectAnswer = "x = -1",
                Status = "published"
            });
            await db.SaveChangesAsync();
        }

        // Teacher 1 cannot create a source-less exam -> 400 BadRequest
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", teacher1Token);
        var emptyExamResp = await _client.PostAsync("/api/v1/teacher/workspace/exams", new StringContent(
            JsonSerializer.Serialize(new CreateTeacherExamRequestDto { ClassroomId = classId, Title = "Đề rỗng", DurationMinutes = 45 }),
            Encoding.UTF8,
            "application/json"));
        Assert.Equal(HttpStatusCode.BadRequest, emptyExamResp.StatusCode);

        // Teacher 1 creates & publishes exam backed by published ContentAssessment with questions -> 200 OK
        var examResp = await _client.PostAsync("/api/v1/teacher/workspace/exams", new StringContent(
            JsonSerializer.Serialize(new CreateTeacherExamRequestDto { ClassroomId = classId, SourceAssessmentId = srcAssessmentId, Title = "Kiểm tra Chương 1", DurationMinutes = 45 }),
            Encoding.UTF8,
            "application/json"));
        Assert.Equal(HttpStatusCode.Created, examResp.StatusCode);
        var exam = JsonSerializer.Deserialize<TeacherExamDto>(await examResp.Content.ReadAsStringAsync(), JsonOpts)!;

        var pubExam = await _client.PatchAsync($"/api/v1/teacher/workspace/exams/{exam.Id}/status", new StringContent(
            JsonSerializer.Serialize(new UpdateTeacherExamStatusRequestDto { Status = "published" }),
            Encoding.UTF8,
            "application/json"));
        Assert.Equal(HttpStatusCode.OK, pubExam.StatusCode);
        var pubExamDto = JsonSerializer.Deserialize<TeacherExamDto>(await pubExam.Content.ReadAsStringAsync(), JsonOpts)!;
        Assert.False(string.IsNullOrWhiteSpace(pubExamDto.LinkedAssignmentId));

        var matResp = await _client.PostAsync("/api/v1/teacher/workspace/materials", new StringContent(
            JsonSerializer.Serialize(new CreateClassroomMaterialRequestDto
            {
                ClassroomId = classId,
                Title = "Bài giảng Cực trị",
                FileName = "cuc-tri.pdf",
                FileSizeBytes = 10240,
                StoragePathOrUrl = "https://cdn.studyai.vn/cuc-tri.pdf"
            }),
            Encoding.UTF8,
            "application/json"));
        Assert.Equal(HttpStatusCode.Created, matResp.StatusCode);
        var mat = JsonSerializer.Deserialize<ClassroomMaterialDto>(await matResp.Content.ReadAsStringAsync(), JsonOpts)!;
        Assert.Equal(HttpStatusCode.OK, (await _client.DeleteAsync($"/api/v1/teacher/workspace/materials/{mat.Id}")).StatusCode);

        var annResp = await _client.PostAsync("/api/v1/teacher/workspace/announcements", new StringContent(
            JsonSerializer.Serialize(new CreateClassroomAnnouncementRequestDto
            {
                ClassroomId = classId,
                Title = "Nhắc lịch kiểm tra",
                Body = "Thứ 6 kiểm tra Chương 1.",
                IsPinned = true
            }),
            Encoding.UTF8,
            "application/json"));
        Assert.Equal(HttpStatusCode.Created, annResp.StatusCode);

        var schedResp = await _client.GetAsync("/api/v1/teacher/workspace/schedule");
        Assert.Equal(HttpStatusCode.OK, schedResp.StatusCode);

        var aiResp = await _client.PostAsync("/api/v1/teacher/workspace/ai-assistant", new StringContent(
            JsonSerializer.Serialize(new TeacherAiAssistantRequestDto
            {
                ClassroomId = classId,
                Mode = "lesson_plan",
                Prompt = "Gợi ý giáo án cực trị"
            }),
            Encoding.UTF8,
            "application/json"));
        Assert.Equal(HttpStatusCode.OK, aiResp.StatusCode);
        var aiDto = JsonSerializer.Deserialize<TeacherAiAssistantResponseDto>(await aiResp.Content.ReadAsStringAsync(), JsonOpts)!;
        Assert.True(aiDto.RequiresTeacherConfirmation);
        Assert.Contains(aiDto.Status, new[] { "unavailable", "draft_only" });
        Assert.False(aiDto.IsAiGenerated);

        // L02-002: Invalid AI mode returns 400 BadRequest
        var badAiResp = await _client.PostAsync("/api/v1/teacher/workspace/ai-assistant", new StringContent(
            JsonSerializer.Serialize(new TeacherAiAssistantRequestDto
            {
                ClassroomId = classId,
                Mode = "invalid_mode",
                Prompt = "Test"
            }),
            Encoding.UTF8,
            "application/json"));
        Assert.Equal(HttpStatusCode.BadRequest, badAiResp.StatusCode);

        // SEC-01: Teacher multipart upload + download + revocation check
        using var tForm = new MultipartFormDataContent();
        tForm.Add(new StringContent(classId), "classroomId");
        tForm.Add(new StringContent("Đề cương ôn tập"), "title");
        var tFc = new ByteArrayContent(Encoding.UTF8.GetBytes("Nội dung đề cương Toán 12"));
        tFc.Headers.ContentType = new MediaTypeHeaderValue("text/plain");
        tForm.Add(tFc, "file", "de-cuong.txt");
        var tUp = await _client.PostAsync("/api/v1/teacher/workspace/materials/upload", tForm);
        Assert.Equal(HttpStatusCode.Created, tUp.StatusCode);
        var tUpDto = JsonSerializer.Deserialize<ClassroomMaterialDto>(await tUp.Content.ReadAsStringAsync(), JsonOpts)!;
        Assert.False(string.IsNullOrWhiteSpace(tUpDto.FileHashSha256));
        Assert.Equal(HttpStatusCode.OK, (await _client.GetAsync($"/api/v1/teacher/workspace/materials/{tUpDto.Id}/download")).StatusCode);

        // TW-001: Enrolled learner can download unrevoked classroom material (200), outsider gets 403, learner still gets 403 on teacher-only routes
        var (enrolledLearnerId, enrolledLearnerToken) = await CreateUserWithRoleAsync("tw_learner_in", "learner");
        var (_, outsiderLearnerToken) = await CreateUserWithRoleAsync("tw_learner_out", "learner");
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            db.ClassroomStudents.Add(new ClassroomStudent { Id = $"legacy-material-membership-{Guid.NewGuid():N}", ClassroomId = classId, StudentId = enrolledLearnerId });
            await db.SaveChangesAsync();
        }
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", enrolledLearnerToken);
        Assert.Equal(HttpStatusCode.Gone, (await _client.PostAsync("/api/v1/learner/workspace/classrooms/join", new StringContent("{}", Encoding.UTF8, "application/json"))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await _client.GetAsync($"/api/v1/teacher/workspace/materials/{tUpDto.Id}/download")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.GetAsync("/api/v1/teacher/workspace/exams")).StatusCode);

        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", outsiderLearnerToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.GetAsync($"/api/v1/teacher/workspace/materials/{tUpDto.Id}/download")).StatusCode);

        // SYS-05: Atomic AI quota reservation prevents concurrent requests from exceeding daily/monthly limits
        var quotaUserId = teacher1Id;
        var reserveTasks = Enumerable.Range(0, 6).Select(async _ =>
        {
            using var scope = _factory.Services.CreateScope();
            var usageSvc = scope.ServiceProvider.GetRequiredService<StudyAI.Features.AI.IAiUsageService>();
            return await usageSvc.TryReserveQuotaAsync(quotaUserId, "teacher_assistant:lesson_plan", "test", "test-model", dailyLimit: 3, monthlyLimit: 10);
        });
        var reservations = await Task.WhenAll(reserveTasks);
        var granted = reservations.Where(r => r != null).ToList();
        Assert.Equal(3, granted.Count);
        Assert.Equal(3, reservations.Count(r => r == null));

        // Release one reservation -> 1 more slot becomes available
        using (var scope = _factory.Services.CreateScope())
        {
            var usageSvc = scope.ServiceProvider.GetRequiredService<StudyAI.Features.AI.IAiUsageService>();
            await usageSvc.ReleaseUsageReservationAsync(granted[0]);
            var retry = await usageSvc.TryReserveQuotaAsync(quotaUserId, "teacher_assistant:lesson_plan", "test", "test-model", dailyLimit: 3, monthlyLimit: 10);
            Assert.NotNull(retry);
        }

        // SYS-05: Cancelled teacher upload leaves no orphan file on disk
        var uploadRoot = Path.Combine(AppContext.BaseDirectory, "App_Data", "uploads", "classroom-materials");
        var beforeFiles = Directory.Exists(uploadRoot) ? Directory.GetFiles(uploadRoot).ToHashSet() : new HashSet<string>();
        using (var scope = _factory.Services.CreateScope())
        {
            var svc = scope.ServiceProvider.GetRequiredService<StudyAI.Features.Teacher.ITeacherWorkspaceService>();
            using var cts = new CancellationTokenSource();
            cts.Cancel();
            var formFile = new Microsoft.AspNetCore.Http.FormFile(new MemoryStream(Encoding.UTF8.GetBytes("cancelled test")), 0, 14, "file", "orphan.txt")
            {
                Headers = new Microsoft.AspNetCore.Http.HeaderDictionary(),
                ContentType = "text/plain"
            };
            await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
                svc.UploadMaterialAsync(formFile, classId, "Cancelled", "lecture_note", teacher1Id, true, cts.Token));
        }
        var afterFiles = Directory.Exists(uploadRoot) ? Directory.GetFiles(uploadRoot).ToHashSet() : new HashSet<string>();
        Assert.Equal(beforeFiles, afterFiles);
    }
}
