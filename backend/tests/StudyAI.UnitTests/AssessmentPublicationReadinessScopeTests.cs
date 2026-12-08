using StudyAI.Features.Content;
using StudyAI.Models;

namespace StudyAI.UnitTests;

public sealed class AssessmentPublicationReadinessScopeTests
{
    [Fact]
    public void CanonicalEdition_WithNullChapterSubject_AllowsValidMath12Question()
    {
        var (assessment, question) = CreateCanonicalAssessment();
        assessment.AssessmentQuestions.Add(new AssessmentQuestion
        {
            AssessmentId = assessment.Id,
            QuestionId = question.Id,
            Question = question,
            PinnedVersion = question.Version,
            PinnedFingerprint = question.ContentFingerprint,
            PinnedQuestionType = question.Type,
            PinnedOptionsJson = question.OptionsJson,
            PinnedCorrectAnswer = question.CorrectAnswer,
            Points = 1
        });

        var issues = AssessmentPublicationReadiness.Evaluate(assessment);

        Assert.DoesNotContain(issues, i => i.Code.Contains("scope", StringComparison.OrdinalIgnoreCase));
        Assert.Empty(issues);
    }

    [Theory]
    [InlineData("sub_phys12", "12", "question_subject_mismatch")]
    [InlineData("sub_math12", "11", "question_grade_mismatch")]
    public void WrongSubjectOrGrade_IsRejected(string subjectId, string grade, string expectedCode)
    {
        var (assessment, question) = CreateCanonicalAssessment();
        question.SubjectId = subjectId;
        question.Grade = grade;
        assessment.Questions.Add(question);

        var issues = AssessmentPublicationReadiness.Evaluate(assessment);

        Assert.Contains(issues, i => i.Code == expectedCode && i.QuestionId == question.Id);
    }

    [Fact]
    public void WrongLessonAndChapter_AreRejected()
    {
        var (assessment, question) = CreateCanonicalAssessment();
        question.LessonId = "lesson_other";
        question.ChapterId = "chapter_other";
        assessment.Questions.Add(question);

        var issues = AssessmentPublicationReadiness.Evaluate(assessment);

        Assert.Contains(issues, i => i.Code == "question_scope_mismatch");
    }

    [Fact]
    public void InvalidCurriculumAssociation_IsRejectedFailClosed()
    {
        var (assessment, question) = CreateCanonicalAssessment(subjectCode: "PHYS12", subjectId: "catalog_phys12");
        assessment.Questions.Add(question);

        var issues = AssessmentPublicationReadiness.Evaluate(assessment);

        Assert.Contains(issues, i => i.Code == "assessment_scope_unsupported");
    }

    [Fact]
    public void CatalogSubjectId_IsNeverTreatedAsCanonicalContentSubjectId()
    {
        var (assessment, question) = CreateCanonicalAssessment(subjectCode: "", subjectId: "sub_math12");
        assessment.Lesson!.Chapter!.CurriculumEdition!.Curriculum!.Subject!.Code = "";
        assessment.Questions.Add(question);

        var issues = AssessmentPublicationReadiness.Evaluate(assessment);

        Assert.Contains(issues, i => i.Code == "assessment_scope_missing");
    }

    [Fact]
    public void ArchivedCatalogDependency_IsRejected()
    {
        var (assessment, question) = CreateCanonicalAssessment();
        assessment.Lesson!.Chapter!.CurriculumEdition!.Curriculum!.Subject!.Status = "archived";
        assessment.Questions.Add(question);

        var issues = AssessmentPublicationReadiness.Evaluate(assessment);

        Assert.Contains(issues, i => i.Code == "curriculum_archived");
    }

    [Fact]
    public void StalePinnedSnapshot_IsRejected()
    {
        var (assessment, question) = CreateCanonicalAssessment();
        assessment.AssessmentQuestions.Add(new AssessmentQuestion
        {
            AssessmentId = assessment.Id,
            QuestionId = question.Id,
            Question = question,
            PinnedVersion = question.Version - 1,
            PinnedFingerprint = "stale",
            PinnedQuestionType = question.Type,
            PinnedOptionsJson = question.OptionsJson,
            PinnedCorrectAnswer = question.CorrectAnswer,
            Points = 1
        });

        var issues = AssessmentPublicationReadiness.Evaluate(assessment);

        Assert.Contains(issues, i => i.Code == "pinned_version_stale");
        Assert.Contains(issues, i => i.Code == "pinned_fingerprint_stale");
    }

    private static (ContentAssessment Assessment, ContentQuestion Question) CreateCanonicalAssessment(
        string subjectCode = "MATH12", string subjectId = "catalog_math12")
    {
        var subject = new CatalogSubject { Id = subjectId, Code = subjectCode, Status = "published" };
        var curriculum = new Curriculum
        {
            Id = "curr_math12", SubjectId = subject.Id, Subject = subject,
            Status = "published", GradeLevel = new GradeLevel { Id = "grade12", Code = "12", Status = "published" }
        };
        var edition = new CurriculumEdition { Id = "edition_math12", CurriculumId = curriculum.Id, Curriculum = curriculum, Status = "published" };
        var chapter = new ContentChapter
        {
            Id = "chapter_math12", SubjectId = null, CurriculumEditionId = edition.Id,
            CurriculumEdition = edition, Status = "published", IsActive = true
        };
        var lesson = new ContentLesson { Id = "lesson_math12", ChapterId = chapter.Id, Chapter = chapter, Status = "published" };
        var assessment = new ContentAssessment { Id = "assessment_math12", LessonId = lesson.Id, Lesson = lesson };
        var question = new ContentQuestion
        {
            Id = "question_math12", SubjectId = "sub_math12", Grade = "12", LessonId = lesson.Id,
            ChapterId = chapter.Id, Status = "published", Type = "multiple-choice", CorrectAnswer = "A",
            OptionsJson = "[\"A\",\"B\"]", ContentFingerprint = "fp_math12", Version = 1
        };
        return (assessment, question);
    }
}
