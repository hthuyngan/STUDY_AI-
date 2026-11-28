using System.Linq;
using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Features.Content;
using StudyAI.Models;
using Xunit;

namespace StudyAI.UnitTests;

public class QuestionIdentityAndIntegrityTests
{
    [Fact]
    public void ComputeFingerprint_IsDeterministicAcrossWhitespaceAndCase()
    {
        var fp1 = QuestionIdentityHelper.ComputeFingerprint(
            "multiple-choice",
            "  Tính   đạo hàm của   y = x^2  ",
            new[] { "2x", " x^2 ", "2" },
            " 2x ");

        var fp2 = QuestionIdentityHelper.ComputeFingerprint(
            "MULTIPLE-CHOICE",
            "tính đạo hàm của y = x^2",
            new[] { " 2X", "x^2", "2 " },
            "2X");

        Assert.Equal(fp1, fp2);
        Assert.Equal(64, fp1.Length);
    }

    [Fact]
    public void ComputeFingerprint_ChangesWhenAnswerOrOptionsChange()
    {
        var fp1 = QuestionIdentityHelper.ComputeFingerprint(
            "multiple-choice",
            "1 + 1 = ?",
            new[] { "1", "2" },
            "2");

        var fp2 = QuestionIdentityHelper.ComputeFingerprint(
            "multiple-choice",
            "1 + 1 = ?",
            new[] { "1", "3" },
            "3");

        Assert.NotEqual(fp1, fp2);
    }

    [Fact]
    public void ModelConfiguration_QuestionAndAssessmentEntities_MustDefineSchemaAndConcurrencyTokens()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseSqlServer("Server=.\\SQLEXPRESS;Database=StudyAIDb_Clean_00000000000000000000000000000001;Trusted_Connection=True;TrustServerCertificate=True;")
            .Options;

        using var context = new StudyAIDbContext(options);
        var model = context.Model;

        // 1. ContentQuestion entity schema verification
        var questionEntity = model.FindEntityType(typeof(ContentQuestion));
        Assert.NotNull(questionEntity);
        Assert.Equal("content_questions", questionEntity.GetTableName());

        var qKeyProp = questionEntity.FindProperty(nameof(ContentQuestion.QuestionKey));
        Assert.NotNull(qKeyProp);
        Assert.Equal(64, qKeyProp.GetMaxLength());
        Assert.True(qKeyProp.IsNullable);

        var qFpProp = questionEntity.FindProperty(nameof(ContentQuestion.ContentFingerprint));
        Assert.NotNull(qFpProp);
        Assert.Equal(128, qFpProp.GetMaxLength());
        Assert.True(qFpProp.IsNullable);

        var qRowVer = questionEntity.FindProperty(nameof(ContentQuestion.RowVersion));
        Assert.NotNull(qRowVer);
        Assert.True(qRowVer.IsConcurrencyToken);

        // Verify QuestionKey unique filtered index
        var qKeyIndex = questionEntity.GetIndexes()
            .FirstOrDefault(i => i.Properties.Any(p => p.Name == nameof(ContentQuestion.QuestionKey)));
        Assert.NotNull(qKeyIndex);
        Assert.True(qKeyIndex.IsUnique);

        // 2. ContentAssessment RowVersion concurrency token
        var assessmentEntity = model.FindEntityType(typeof(ContentAssessment));
        Assert.NotNull(assessmentEntity);
        Assert.Equal("content_assessments", assessmentEntity.GetTableName());

        var aRowVer = assessmentEntity.FindProperty(nameof(ContentAssessment.RowVersion));
        Assert.NotNull(aRowVer);
        Assert.True(aRowVer.IsConcurrencyToken);

        // 3. AssessmentAttempt RowVersion and Finalization properties
        var attemptEntity = model.FindEntityType(typeof(AssessmentAttempt));
        Assert.NotNull(attemptEntity);
        Assert.Equal("assessment_attempts", attemptEntity.GetTableName());

        var attRowVer = attemptEntity.FindProperty(nameof(AssessmentAttempt.RowVersion));
        Assert.NotNull(attRowVer);
        Assert.True(attRowVer.IsConcurrencyToken);

        var attFinalizedAt = attemptEntity.FindProperty(nameof(AssessmentAttempt.FinalizedAt));
        Assert.NotNull(attFinalizedAt);
        Assert.True(attFinalizedAt.IsNullable);

        var attIsFinalized = attemptEntity.FindProperty(nameof(AssessmentAttempt.IsFinalized));
        Assert.NotNull(attIsFinalized);
        Assert.False(attIsFinalized.IsNullable);

        // 4. AssessmentQuestion mapping and relationships
        var asmtQuestionEntity = model.FindEntityType(typeof(AssessmentQuestion));
        Assert.NotNull(asmtQuestionEntity);
        Assert.Equal("assessment_questions", asmtQuestionEntity.GetTableName());

        var fks = asmtQuestionEntity.GetForeignKeys().ToList();
        var toAssessment = fks.FirstOrDefault(fk => fk.PrincipalEntityType.ClrType == typeof(ContentAssessment));
        Assert.NotNull(toAssessment);
        Assert.Equal(DeleteBehavior.Cascade, toAssessment.DeleteBehavior);

        var toQuestion = fks.FirstOrDefault(fk => fk.PrincipalEntityType.ClrType == typeof(ContentQuestion));
        Assert.NotNull(toQuestion);
        Assert.Equal(DeleteBehavior.Restrict, toQuestion.DeleteBehavior);
    }
}
