using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Security;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Content;
using StudyAI.Features.Student;
using StudyAI.Features.Teacher;
using StudyAI.Models;
using Xunit;

namespace StudyAI.UnitTests;

public class Perf04PaginationAndStatsTests
{
    private sealed class FixedClock : IClock
    {
        public DateTimeOffset UtcNow { get; } = new(2026, 12, 11, 10, 0, 0, TimeSpan.Zero);
    }

    private sealed class SeqIdGenerator : IIdGenerator
    {
        private int _n;
        public string NewId() => $"id_{++_n}";
        public string NewId(string prefix) => $"{prefix}_{++_n}";
    }

    private sealed class NoopAuditWriter : IAuditWriter
    {
        public Task WriteStaffAuditAsync(string action, string entityType, string? entityId = null, string? beforeJson = null, string? afterJson = null, CancellationToken ct = default) => Task.CompletedTask;
        public Task WriteSecurityAuditAsync(string action, string? userId = null, string? details = null, string?Attempt = null, CancellationToken ct = default) => Task.CompletedTask;
        public Task WriteSecurityAuditAsync(string action, string? userId = null, string? details = null, CancellationToken ct = default) => Task.CompletedTask;
        public Task WriteAdminAuditAsync(string action, string targetType, string targetId, string? payload = null, CancellationToken ct = default) => Task.CompletedTask;
    }

    private static StudyAIDbContext CreateDb() =>
        new(new DbContextOptionsBuilder<StudyAIDbContext>().UseInMemoryDatabase($"Perf04_{Guid.NewGuid():N}").Options);

    [Fact]
    public async Task ContentAssessments_Pagination_WithIdenticalTimestamps_HasNoDuplicatesOrGaps()
    {
        using var db = CreateDb();
        var sameTime = new DateTimeOffset(2026, 12, 11, 8, 0, 0, TimeSpan.Zero);
        for (int i = 1; i <= 25; i++)
        {
            db.ContentAssessments.Add(new ContentAssessment
            {
                Id = $"asm_{i:D2}",
                Title = $"Đề mẫu {i:D2}",
                AssessmentPurpose = AssessmentPurposes.ExamTemplate,
                TemplateScope = TemplateScopes.Curriculum,
                Status = "draft",
                PassScore = 50,
                DurationMinutes = 45,
                CreatedAt = sameTime,
                UpdatedAt = sameTime,
            });
        }
        await db.SaveChangesAsync();

        var svc = new ContentAssessmentsService(db, new NoopAuditWriter(), new FixedClock(), new SeqIdGenerator());
        var p1 = await svc.ListAssessmentsAsync(assessmentPurpose: AssessmentPurposes.ExamTemplate, page: 1, pageSize: 10);
        var p2 = await svc.ListAssessmentsAsync(assessmentPurpose: AssessmentPurposes.ExamTemplate, page: 2, pageSize: 10);
        var p3 = await svc.ListAssessmentsAsync(assessmentPurpose: AssessmentPurposes.ExamTemplate, page: 3, pageSize: 10);

        Assert.Equal(25, p1.TotalCount);
        Assert.Equal(10, p1.Items.Count);
        Assert.Equal(10, p2.Items.Count);
        Assert.Equal(5, p3.Items.Count);

        var allIds = p1.Items.Concat(p2.Items).Concat(p3.Items).Select(x => x.Id).ToList();
        Assert.Equal(25, allIds.Distinct().Count());
    }

    [Fact]
    public async Task TeacherAssignments_Pagination_WithIdenticalTimestamps_IsDeterministicAndExcludesArchived()
    {
        using var db = CreateDb();
        var sameTime = new DateTimeOffset(2026, 12, 11, 8, 0, 0, TimeSpan.Zero);
        var teacher = new User { Id = "t1", Email = "t1@test.local", EmailNormalized = "T1@TEST.LOCAL", DisplayName = "Teacher 1", Role = "teacher", Status = "active", PasswordHash = "h" };
        var cls = new Classroom { Id = "c1", Name = "12A1", TeacherId = "t1", Subject = "Toán", Grade = "12", CreatedAt = sameTime, UpdatedAt = sameTime };
        db.Users.Add(teacher);
        db.Classrooms.Add(cls);

        for (int i = 1; i <= 25; i++)
        {
            db.Assignments.Add(new Assignment
            {
                Id = $"asg_{i:D2}",
                ClassroomId = "c1",
                CreatedByTeacherId = "t1",
                Title = $"Bài tập {i:D2}",
                Status = i <= 23 ? "active" : "archived",
                MaxScore = 10,
                DueDate = sameTime.AddDays(5),
                CreatedAt = sameTime,
                UpdatedAt = sameTime,
            });
        }
        await db.SaveChangesAsync();

        var svc = new TeacherAssignmentsService(db, new NoopAuditWriter(), new FixedClock(), new SeqIdGenerator());
        var p1 = await svc.ListAssignmentsPagedAsync("t1", "teacher", status: "non-archived", page: 1, pageSize: 10);
        var p2 = await svc.ListAssignmentsPagedAsync("t1", "teacher", status: "non-archived", page: 2, pageSize: 10);
        var p3 = await svc.ListAssignmentsPagedAsync("t1", "teacher", status: "non-archived", page: 3, pageSize: 10);

        Assert.Equal(23, p1.TotalCount);
        Assert.Equal(10, p1.Items.Count);
        Assert.Equal(10, p2.Items.Count);
        Assert.Equal(3, p3.Items.Count);

        var allIds = p1.Items.Concat(p2.Items).Concat(p3.Items).Select(x => x.Id).ToList();
        Assert.Equal(23, allIds.Distinct().Count());
        Assert.DoesNotContain(allIds, id => id is "asg_24" or "asg_25");
    }

    [Fact]
    public async Task TeacherExams_Pagination_IsDeterministicAndRespectsFilters()
    {
        using var db = CreateDb();
        var sameTime = new DateTimeOffset(2026, 12, 11, 8, 0, 0, TimeSpan.Zero);
        for (int i = 1; i <= 22; i++)
        {
            db.TeacherExams.Add(new TeacherExam
            {
                Id = $"ex_{i:D2}",
                ClassroomId = "c1",
                TeacherId = "t1",
                Title = $"Đề kiểm tra {i:D2}",
                Status = "published",
                DurationMinutes = 45,
                CreatedAt = sameTime,
                UpdatedAt = sameTime,
            });
        }
        await db.SaveChangesAsync();

        var svc = new TeacherWorkspaceService(db, null!, auditWriter: new NoopAuditWriter());
        var p1 = await svc.GetExamsPagedAsync("t1", isAdmin: false, page: 1, pageSize: 20);
        var p2 = await svc.GetExamsPagedAsync("t1", isAdmin: false, page: 2, pageSize: 20);

        Assert.Equal(22, p1.TotalCount);
        Assert.Equal(20, p1.Items.Count);
        Assert.Equal(2, p2.Items.Count);
        var allIds = p1.Items.Concat(p2.Items).Select(x => x.Id).ToList();
        Assert.Equal(22, allIds.Distinct().Count());
    }

    [Fact]
    public async Task TeacherExams_ExposeCourseScopeForCourseOnlyResults()
    {
        using var db = CreateDb();
        db.TeacherCourses.Add(new TeacherCourse { Id = "course-1", TeacherId = "t1", Title = "Toán 12", Status = "approved" });
        db.TeacherExams.Add(new TeacherExam
        {
            Id = "course-exam", CourseId = "course-1", TeacherId = "t1", Title = "Kiểm tra giữa kỳ",
            Status = "published", CreatedAt = new DateTimeOffset(2026, 12, 11, 8, 0, 0, TimeSpan.Zero)
        });
        await db.SaveChangesAsync();

        var result = await new TeacherWorkspaceService(db, null!, auditWriter: new NoopAuditWriter())
            .GetExamsPagedAsync("t1", isAdmin: false);

        var exam = Assert.Single(result.Items);
        Assert.Equal("course-1", exam.CourseId);
        Assert.Equal("Toán 12", exam.ScopeName);
    }

    [Fact]
    public async Task QuestionStatistics_MatchesExpectedCounts_WithDeletedNullsAndTopics()
    {
        using var db = CreateDb();
        db.ContentQuestions.AddRange(
            new ContentQuestion { Id = "q1", Prompt = "Q1", Status = "published", Difficulty = "easy", Type = "multiple_choice", SourceType = "vnhsge", Topic = "mathematics", IsDeleted = false },
            new ContentQuestion { Id = "q2", Prompt = "Q2", Status = "approved", Difficulty = "medium", Type = "short_answer", SourceType = "manual", Topic = "Toán", IsDeleted = false },
            new ContentQuestion { Id = "q3", Prompt = "Q3", Status = "draft", Difficulty = "", Type = "", SourceType = "", Topic = null, SubjectId = null, IsDeleted = false },
            new ContentQuestion { Id = "q4", Prompt = "Q4", Status = "in-review", Difficulty = "hard", Type = "true_false_group", SourceType = "ai", Topic = "physics", IsDeleted = false },
            new ContentQuestion { Id = "q5", Prompt = "Q5", Status = "rejected", Difficulty = "very_hard", Type = "multiple_choice", SourceType = "manual", IsDeleted = false },
            new ContentQuestion { Id = "q6", Prompt = "Q6", Status = "published", Difficulty = "easy", Type = "multiple_choice", SourceType = "vnhsge", IsDeleted = true }
        );
        await db.SaveChangesAsync();

        var contentSvc = new ContentQuestionsService(db, new NoopAuditWriter(), new FixedClock(), new SeqIdGenerator());
        var stats = await contentSvc.GetQuestionStatisticsAsync();

        Assert.Equal(5, stats.TotalQuestions);
        Assert.Equal(1, stats.DeletedCount);
        Assert.Equal(1, stats.PublishedCount);
        Assert.Equal(1, stats.ApprovedCount);
        Assert.Equal(1, stats.DraftCount);
        Assert.Equal(1, stats.InReviewCount);
        Assert.Equal(1, stats.RejectedCount);
        Assert.Equal(2, stats.BySubject["Toán 12"]);
        Assert.Equal(2, stats.BySubject["Chưa phân loại"]);

        var studentSvc = new StudentCurriculumService(db, new NoopAuditWriter());
        var stuStatsObj = await studentSvc.GetQuestionBankStatsAsync();
        var json = System.Text.Json.JsonSerializer.Serialize(stuStatsObj);
        using var doc = System.Text.Json.JsonDocument.Parse(json);
        Assert.Equal(2, doc.RootElement.GetProperty("total").GetInt32());
        Assert.Equal(1, doc.RootElement.GetProperty("needsReviewCount").GetInt32());
        Assert.Equal(1, doc.RootElement.GetProperty("draftCount").GetInt32());
        Assert.Equal(1, doc.RootElement.GetProperty("rejectedCount").GetInt32());
    }
}
