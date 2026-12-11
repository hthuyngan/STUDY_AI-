using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Exceptions;
using StudyAI.Common.Security;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Content;
using StudyAI.Features.Student;
using StudyAI.Features.Teacher;
using StudyAI.Models;
using Xunit;

namespace StudyAI.UnitTests;

public class AssessmentTemplateSeparationTests
{
    private sealed class FixedClock : IClock
    {
        public DateTimeOffset UtcNow { get; } = new(2026, 12, 11, 9, 0, 0, TimeSpan.Zero);
    }

    private sealed class SeqIdGenerator : IIdGenerator
    {
        private int _n;
        public string NewId() => $"id_{++_n}";
        public string NewId(string prefix) => $"{prefix}_{++_n}";
    }

    private sealed class NoopAuditWriter : IAuditWriter
    {
        public Task WriteStaffAuditAsync(string action, string entityType, string? entityId = null, string? beforeJson = null, string? afterJson = null, CancellationToken ct = default)
            => Task.CompletedTask;
        public Task WriteSecurityAuditAsync(string action, string? userId = null, string? details = null, CancellationToken ct = default)
            => Task.CompletedTask;
        public Task WriteAdminAuditAsync(string action, string targetType, string targetId, string? payload = null, CancellationToken ct = default)
            => Task.CompletedTask;
    }

    private static StudyAIDbContext CreateDb() =>
        new(new DbContextOptionsBuilder<StudyAIDbContext>().UseInMemoryDatabase($"Sep_{Guid.NewGuid():N}").Options);

    private static async Task<(ContentChapter chap1, ContentChapter chap2, ContentLesson les1, ContentLesson les2, ContentQuestion q1, ContentQuestion q2)> SeedCatalogAsync(StudyAIDbContext db)
    {
        var subj = new CatalogSubject { Id = "cat_math", Code = "MATH12", Name = "Toán 12", Status = "published" };
        var grade = new GradeLevel { Id = "grd_12", Code = "12", Name = "Lớp 12", Status = "published" };
        var cur = new Curriculum { Id = "cur_12", SubjectId = subj.Id, GradeLevelId = grade.Id, Subject = subj, GradeLevel = grade, Status = "published" };
        var ed = new CurriculumEdition { Id = "ed_12", CurriculumId = cur.Id, Curriculum = cur, Status = "published" };
        var chap1 = new ContentChapter { Id = "ch_1", SubjectId = ProductScope.SubjectId, CurriculumEditionId = ed.Id, CurriculumEdition = ed, Title = "Chương 1", IsActive = true, Status = "published", OrderIndex = 1 };
        var chap2 = new ContentChapter { Id = "ch_2", SubjectId = ProductScope.SubjectId, CurriculumEditionId = ed.Id, CurriculumEdition = ed, Title = "Chương 2", IsActive = true, Status = "published", OrderIndex = 2 };
        var les1 = new ContentLesson { Id = "les_1", ChapterId = chap1.Id, Chapter = chap1, Title = "Bài 1", Status = "published", OrderIndex = 1 };
        var les2 = new ContentLesson { Id = "les_2", ChapterId = chap2.Id, Chapter = chap2, Title = "Bài 2", Status = "published", OrderIndex = 1 };

        var q1 = new ContentQuestion
        {
            Id = "q_1", LessonId = les1.Id, ChapterId = chap1.Id, SubjectId = ProductScope.SubjectId, Grade = "12",
            Prompt = "Câu 1", OptionsJson = "[\"A\",\"B\"]", CorrectAnswer = "A", Type = "multiple-choice", Status = "published", Version = 1,
            ContentFingerprint = "fp1"
        };
        var q2 = new ContentQuestion
        {
            Id = "q_2", LessonId = les2.Id, ChapterId = chap2.Id, SubjectId = ProductScope.SubjectId, Grade = "12",
            Prompt = "Câu 2", OptionsJson = "[\"A\",\"B\"]", CorrectAnswer = "B", Type = "multiple-choice", Status = "published", Version = 1,
            ContentFingerprint = "fp2"
        };

        db.CatalogSubjects.Add(subj);
        db.GradeLevels.Add(grade);
        db.Curricula.Add(cur);
        db.CurriculumEditions.Add(ed);
        db.ContentChapters.AddRange(chap1, chap2);
        db.ContentLessons.AddRange(les1, les2);
        db.ContentQuestions.AddRange(q1, q2);
        await db.SaveChangesAsync();
        return (chap1, chap2, les1, les2, q1, q2);
    }

    [Fact]
    public async Task CreateAssessment_EnforcesSingleLessonAssessment_AllowsMultipleExamTemplates()
    {
        await using var db = CreateDb();
        var (_, _, les1, _, _, _) = await SeedCatalogAsync(db);
        var svc = new ContentAssessmentsService(db, new NoopAuditWriter(), new FixedClock(), new SeqIdGenerator());

        var main1 = await svc.CreateAssessmentAsync(new CreateAssessmentRequestDto
        {
            LessonId = les1.Id,
            AssessmentPurpose = AssessmentPurposes.LessonAssessment,
            Title = "Đánh giá chính Bài 1"
        }, "content_1");
        Assert.Equal(AssessmentPurposes.LessonAssessment, main1.AssessmentPurpose);

        await Assert.ThrowsAsync<ConflictException>(() => svc.CreateAssessmentAsync(new CreateAssessmentRequestDto
        {
            LessonId = les1.Id,
            AssessmentPurpose = AssessmentPurposes.LessonAssessment,
            Title = "Đánh giá chính trùng"
        }, "content_1"));

        var tpl1 = await svc.CreateAssessmentAsync(new CreateAssessmentRequestDto
        {
            LessonId = les1.Id,
            AssessmentPurpose = AssessmentPurposes.ExamTemplate,
            TemplateScope = TemplateScopes.Lesson,
            Title = "Đề mẫu 15p Bài 1 - Đề 1"
        }, "content_1");
        var tpl2 = await svc.CreateAssessmentAsync(new CreateAssessmentRequestDto
        {
            LessonId = les1.Id,
            AssessmentPurpose = AssessmentPurposes.ExamTemplate,
            TemplateScope = TemplateScopes.Lesson,
            Title = "Đề mẫu 15p Bài 1 - Đề 2"
        }, "content_1");

        Assert.Equal(AssessmentPurposes.ExamTemplate, tpl1.AssessmentPurpose);
        Assert.Equal(AssessmentPurposes.ExamTemplate, tpl2.AssessmentPurpose);
        Assert.NotEqual(tpl1.Id, tpl2.Id);
    }

    [Fact]
    public async Task ExamTemplate_ScopeValidation_ChapterAndCurriculum()
    {
        await using var db = CreateDb();
        var (chap1, _, _, _, q1, q2) = await SeedCatalogAsync(db);
        var svc = new ContentAssessmentsService(db, new NoopAuditWriter(), new FixedClock(), new SeqIdGenerator());

        var chapTpl = await svc.CreateAssessmentAsync(new CreateAssessmentRequestDto
        {
            AssessmentPurpose = AssessmentPurposes.ExamTemplate,
            TemplateScope = TemplateScopes.Chapter,
            ChapterId = chap1.Id,
            Title = "Đề mẫu Chương 1"
        }, "content_1");

        // q2 belongs to chap2 -> rejected for chap1 template
        await Assert.ThrowsAsync<ValidationException>(() => svc.ComposeAssessmentQuestionsAsync(chapTpl.Id, new ComposeAssessmentQuestionsRequestDto
        {
            Items = new List<ComposeAssessmentQuestionsItemDto> { new() { QuestionId = q2.Id, Points = 1 } }
        }, "content_1"));

        // q1 belongs to chap1 -> accepted & publishable
        await svc.ComposeAssessmentQuestionsAsync(chapTpl.Id, new ComposeAssessmentQuestionsRequestDto
        {
            Items = new List<ComposeAssessmentQuestionsItemDto> { new() { QuestionId = q1.Id, Points = 1 } }
        }, "content_1");
        var pubChap = await svc.UpdateAssessmentStatusAsync(chapTpl.Id, new System.Text.Json.Nodes.JsonObject { ["status"] = "published" }, "content_1");
        Assert.Equal("published", pubChap.Status);

        // Curriculum-wide template accepts both q1 (chap1) and q2 (chap2)
        var curTpl = await svc.CreateAssessmentAsync(new CreateAssessmentRequestDto
        {
            AssessmentPurpose = AssessmentPurposes.ExamTemplate,
            TemplateScope = TemplateScopes.Curriculum,
            Title = "Đề thi thử THPT số 01"
        }, "content_1");
        await svc.ComposeAssessmentQuestionsAsync(curTpl.Id, new ComposeAssessmentQuestionsRequestDto
        {
            Items = new List<ComposeAssessmentQuestionsItemDto>
            {
                new() { QuestionId = q1.Id, Points = 1 },
                new() { QuestionId = q2.Id, Points = 1 }
            }
        }, "content_1");
        var pubCur = await svc.UpdateAssessmentStatusAsync(curTpl.Id, new System.Text.Json.Nodes.JsonObject { ["status"] = "published" }, "content_1");
        Assert.Equal("published", pubCur.Status);
        Assert.Equal(2, pubCur.QuestionCount);
    }

    [Fact]
    public async Task DeleteAssessment_DeletesUnused_ArchivesUsed_PreservesQuestionBank()
    {
        await using var db = CreateDb();
        var (chap1, _, _, _, q1, _) = await SeedCatalogAsync(db);
        var svc = new ContentAssessmentsService(db, new NoopAuditWriter(), new FixedClock(), new SeqIdGenerator());

        var unused = await svc.CreateAssessmentAsync(new CreateAssessmentRequestDto
        {
            AssessmentPurpose = AssessmentPurposes.ExamTemplate,
            TemplateScope = TemplateScopes.Chapter,
            ChapterId = chap1.Id,
            Title = "Đề chưa dùng"
        }, "content_1");
        await svc.ComposeAssessmentQuestionsAsync(unused.Id, new ComposeAssessmentQuestionsRequestDto
        {
            Items = new List<ComposeAssessmentQuestionsItemDto> { new() { QuestionId = q1.Id, Points = 1 } }
        }, "content_1");

        var delUnused = await svc.DeleteAssessmentAsync(unused.Id, "content_1");
        Assert.False(delUnused.IsArchived);
        Assert.Null(await db.ContentAssessments.FirstOrDefaultAsync(a => a.Id == unused.Id));
        // Question in bank is preserved!
        Assert.NotNull(await db.ContentQuestions.FirstOrDefaultAsync(q => q.Id == q1.Id));

        var used = await svc.CreateAssessmentAsync(new CreateAssessmentRequestDto
        {
            AssessmentPurpose = AssessmentPurposes.ExamTemplate,
            TemplateScope = TemplateScopes.Chapter,
            ChapterId = chap1.Id,
            Title = "Đề đã dùng"
        }, "content_1");
        db.TeacherExams.Add(new TeacherExam { Id = "te_1", ClassroomId = "cls_1", TeacherId = "t_1", SourceAssessmentId = used.Id, Title = "Kiem tra" });
        await db.SaveChangesAsync();

        var delUsed = await svc.DeleteAssessmentAsync(used.Id, "content_1");
        Assert.True(delUsed.IsArchived);
        var reloaded = await db.ContentAssessments.FirstOrDefaultAsync(a => a.Id == used.Id);
        Assert.NotNull(reloaded);
        Assert.Equal("archived", reloaded!.Status);
    }
}
