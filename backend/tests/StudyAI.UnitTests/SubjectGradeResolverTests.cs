using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using StudyAI.Models;
using StudyAI.Data;
using StudyAI.Common.Utilities;
using StudyAI.Common.Exceptions;
using StudyAI.Features.Student;
using Xunit;

namespace StudyAI.UnitTests;

public class SubjectGradeResolverTests
{
    private StudyAIDbContext CreateInMemoryDbContext()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(databaseName: $"StudyAI_Resolver_Test_{Guid.NewGuid():N}")
            .Options;

        var context = new StudyAIDbContext(options);

        // Seed subjects
        context.ContentSubjects.AddRange(
            new ContentSubject
            {
                Id = "sub_math10",
                Code = "MATH10",
                Name = "Toán 10",
                Grade = "10",
                OrderIndex = 1,
                IsActive = true
            },
            new ContentSubject
            {
                Id = "sub_math11",
                Code = "MATH11",
                Name = "Toán 11",
                Grade = "11",
                OrderIndex = 2,
                IsActive = true
            },
            new ContentSubject
            {
                Id = "sub_math12",
                Code = "MATH12",
                Name = "Toán 12",
                Grade = "12",
                OrderIndex = 3,
                IsActive = true
            },
            new ContentSubject
            {
                Id = "sub_math_locked",
                Code = "MATH_LOCKED",
                Name = "Toán Tạm Khóa",
                Grade = "12",
                OrderIndex = 4,
                IsActive = false
            }
        );

        // Seed chapter and lesson for Grade 12 (Supported scope)
        var chp12 = new ContentChapter
        {
            Id = "chp_m12_c1",
            SubjectId = "sub_math12",
            Title = "Chương 1: Khảo sát hàm số",
            OrderIndex = 1,
            IsActive = true
        };
        context.ContentChapters.Add(chp12);

        var les12 = new ContentLesson
        {
            Id = "les_m12_c1_b1",
            ChapterId = "chp_m12_c1",
            Title = "Bài 1: Tính đơn điệu của hàm số",
            Slug = "tinh-don-dieu",
            OrderIndex = 1,
            Status = "published",
            AuthorId = "usr_author1"
        };
        context.ContentLessons.Add(les12);

        context.SaveChanges();
        return context;
    }

    [Theory]
    [InlineData("10", "10")]
    [InlineData("Lớp 10", "10")]
    [InlineData("Toán 10", "10")]
    [InlineData("grade 10", "10")]
    [InlineData("11", "11")]
    [InlineData("Lớp 11", "11")]
    [InlineData("12", "12")]
    [InlineData("Lớp 12", "12")]
    [InlineData("unknown", null)]
    [InlineData(null, null)]
    [InlineData("", null)]
    public void NormalizeGrade_ReturnsExpectedGrade(string? input, string? expected)
    {
        var context = CreateInMemoryDbContext();
        var resolver = new SubjectGradeResolver(context);

        var result = resolver.NormalizeGrade(input);

        Assert.Equal(expected, result);
    }

    [Fact]
    public async Task ResolveSubjectAsync_WithGrade10_FailsClosedOutOfScope()
    {
        var context = CreateInMemoryDbContext();
        var resolver = new SubjectGradeResolver(context);

        var result = await resolver.ResolveSubjectAsync(userGrade: "10");

        Assert.False(result.Success);
        Assert.Null(result.SubjectId);
        Assert.Contains("phạm vi hỗ trợ", result.ErrorMessage);
    }

    [Fact]
    public async Task ResolveSubjectAsync_WithGrade11_FailsClosedOutOfScope()
    {
        var context = CreateInMemoryDbContext();
        var resolver = new SubjectGradeResolver(context);

        var result = await resolver.ResolveSubjectAsync(userGrade: "11");

        Assert.False(result.Success);
        Assert.Null(result.SubjectId);
        Assert.Contains("phạm vi hỗ trợ", result.ErrorMessage);
    }

    [Fact]
    public async Task ResolveSubjectAsync_WithValidGrade12_ResolvesMath12()
    {
        var context = CreateInMemoryDbContext();
        var resolver = new SubjectGradeResolver(context);

        var result = await resolver.ResolveSubjectAsync(userGrade: "12");

        Assert.True(result.Success);
        Assert.Equal("sub_math12", result.SubjectId);
        Assert.Equal("12", result.Grade);
        Assert.Equal("Toán 12", result.SubjectName);
    }

    [Fact]
    public async Task ResolveSubjectAsync_WithExplicitMath10_FailsClosedOutOfScope()
    {
        var context = CreateInMemoryDbContext();
        var resolver = new SubjectGradeResolver(context);

        var result = await resolver.ResolveSubjectAsync(
            requestedSubjectId: "sub_math10",
            userGrade: "12");

        Assert.False(result.Success);
        Assert.Null(result.SubjectId);
        Assert.Contains("phạm vi hỗ trợ", result.ErrorMessage);
    }

    [Fact]
    public async Task ResolveSubjectAsync_WithExplicitMath12_Succeeds()
    {
        var context = CreateInMemoryDbContext();
        var resolver = new SubjectGradeResolver(context);

        var result = await resolver.ResolveSubjectAsync(
            requestedSubjectId: "sub_math12",
            userGrade: "12");

        Assert.True(result.Success);
        Assert.Equal("sub_math12", result.SubjectId);
        Assert.Equal("12", result.Grade);
    }

    [Fact]
    public async Task ResolveSubjectAsync_WithInvalidExplicitSubject_FailsAndDoesNotFallbackTo12()
    {
        var context = CreateInMemoryDbContext();
        var resolver = new SubjectGradeResolver(context);

        var result = await resolver.ResolveSubjectAsync(
            requestedSubjectId: "non_existent_subject",
            userGrade: "12");

        Assert.False(result.Success);
        Assert.Null(result.SubjectId);
        Assert.Contains("phạm vi hỗ trợ", result.ErrorMessage);
    }

    [Fact]
    public async Task ResolveSubjectAsync_WithLockedSubject_FailsWithLockedMessage()
    {
        var context = CreateInMemoryDbContext();
        var resolver = new SubjectGradeResolver(context);

        var result = await resolver.ResolveSubjectAsync(requestedSubjectId: "sub_math_locked");

        Assert.False(result.Success);
        Assert.Null(result.SubjectId);
        Assert.Contains("phạm vi hỗ trợ", result.ErrorMessage);
    }

    [Fact]
    public async Task ResolveSubjectAsync_WithLessonId_ResolvesFromLessonChapter()
    {
        var context = CreateInMemoryDbContext();
        var resolver = new SubjectGradeResolver(context);

        var result = await resolver.ResolveSubjectAsync(lessonId: "les_m12_c1_b1");

        Assert.True(result.Success);
        Assert.Equal("sub_math12", result.SubjectId);
    }

    [Fact]
    public async Task ResolveSubjectAsync_WithChapterId_ResolvesFromChapter()
    {
        var context = CreateInMemoryDbContext();
        var resolver = new SubjectGradeResolver(context);

        var result = await resolver.ResolveSubjectAsync(chapterId: "chp_m12_c1");

        Assert.True(result.Success);
        Assert.Equal("sub_math12", result.SubjectId);
    }

    [Fact]
    public async Task ResolveSubjectAsync_WithUnknownGrade_FailsAndDoesNotDefaultTo12()
    {
        var context = CreateInMemoryDbContext();
        var resolver = new SubjectGradeResolver(context);

        var result = await resolver.ResolveSubjectAsync(userGrade: "unknown_grade");

        Assert.False(result.Success);
        Assert.Null(result.SubjectId);
        Assert.Contains("không hợp lệ", result.ErrorMessage);
    }

    [Fact]
    public async Task ResolveSubjectAsync_WithNoInput_FailsAndDoesNotDefaultTo12()
    {
        var context = CreateInMemoryDbContext();
        var resolver = new SubjectGradeResolver(context);

        var result = await resolver.ResolveSubjectAsync();

        Assert.False(result.Success);
        Assert.Null(result.SubjectId);
        Assert.NotNull(result.ErrorMessage);
    }

    [Fact]
    public async Task ResolveSubjectAsync_Grade12SucceedsAndGrade10FailsClosed()
    {
        var context = CreateInMemoryDbContext();
        var resolver = new SubjectGradeResolver(context);

        // User A is Grade 10 -> rejected
        var userAResult = await resolver.ResolveSubjectAsync(userGrade: "10");
        Assert.False(userAResult.Success);
        Assert.Null(userAResult.SubjectId);

        // User B is Grade 12 -> accepted
        var userBResult = await resolver.ResolveSubjectAsync(userGrade: "12");
        Assert.True(userBResult.Success);
        Assert.Equal("sub_math12", userBResult.SubjectId);
        Assert.Equal("12", userBResult.Grade);
    }

    [Fact]
    public void ProductScope_EnforcesMath12ScopeStrictly()
    {
        Assert.True(ProductScope.IsSupportedGrade("12"));
        Assert.True(ProductScope.IsSupportedGrade("Lớp 12"));
        Assert.True(ProductScope.IsSupportedGrade(null));
        Assert.False(ProductScope.IsSupportedGrade("10"));
        Assert.False(ProductScope.IsSupportedGrade("11"));

        Assert.True(ProductScope.IsSupportedSubjectId("sub_math12"));
        Assert.True(ProductScope.IsSupportedSubjectId("MATH12"));
        Assert.False(ProductScope.IsSupportedSubjectId("sub_math10"));
        Assert.False(ProductScope.IsSupportedSubjectId("sub_math11"));
        Assert.False(ProductScope.IsSupportedSubjectId("sub_phys12"));
        Assert.False(ProductScope.IsSupportedSubjectId("sub_chem12"));

        Assert.Throws<ValidationException>(() => ProductScope.EnforceScope("sub_phys12", "12"));
        Assert.Throws<ValidationException>(() => ProductScope.EnforceScope("sub_math10", "10"));
        Assert.Throws<ValidationException>(() => ProductScope.EnforceScope("sub_math12", "10"));

        // Should not throw:
        ProductScope.EnforceScope("sub_math12", "12");
        ProductScope.EnforceScope(null, null);
    }

    [Fact]
    public void ProductScope_ResolveGrade_ExplicitAndOmittedPolicy()
    {
        // Omitted / blank scope defaults to Grade 12
        Assert.Equal("12", ProductScope.ResolveGrade(null));
        Assert.Equal("12", ProductScope.ResolveGrade(""));
        Assert.Equal("12", ProductScope.ResolveGrade("   "));

        // Valid Grade 12 values resolve to "12"
        Assert.Equal("12", ProductScope.ResolveGrade("12"));
        Assert.Equal("12", ProductScope.ResolveGrade("Lớp 12"));
        Assert.Equal("12", ProductScope.ResolveGrade("grade 12"));

        // Explicit non-12 grades must fail-closed with ValidationException
        var ex10 = Assert.Throws<ValidationException>(() => ProductScope.ResolveGrade("10"));
        Assert.True(ex10.Errors.ContainsKey("Grade"));

        var ex11 = Assert.Throws<ValidationException>(() => ProductScope.ResolveGrade("11"));
        Assert.True(ex11.Errors.ContainsKey("Grade"));
    }

    [Fact]
    public void ProductScope_ResolveSubjectId_ExplicitAndOmittedPolicy()
    {
        // Omitted / blank scope defaults to canonical Math 12
        Assert.Equal("sub_math12", ProductScope.ResolveSubjectId(null));
        Assert.Equal("sub_math12", ProductScope.ResolveSubjectId(""));
        Assert.Equal("sub_math12", ProductScope.ResolveSubjectId("   "));

        // Valid Math 12 identifiers resolve to "sub_math12"
        Assert.Equal("sub_math12", ProductScope.ResolveSubjectId("sub_math12"));
        Assert.Equal("sub_math12", ProductScope.ResolveSubjectId("MATH12"));
        Assert.Equal("sub_math12", ProductScope.ResolveSubjectId("toan12"));

        // Explicit non-Math12 subjects must fail-closed with ValidationException
        var ex10 = Assert.Throws<ValidationException>(() => ProductScope.ResolveSubjectId("sub_math10"));
        Assert.True(ex10.Errors.ContainsKey("SubjectId"));

        var ex11 = Assert.Throws<ValidationException>(() => ProductScope.ResolveSubjectId("sub_math11"));
        Assert.True(ex11.Errors.ContainsKey("SubjectId"));

        var exPhys = Assert.Throws<ValidationException>(() => ProductScope.ResolveSubjectId("sub_phys12"));
        Assert.True(exPhys.Errors.ContainsKey("SubjectId"));
    }

    [Fact]
    public async Task IntelligentExamService_StrictMath12Scope_RejectsNon12SubjectAndGrade()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        using var db = new StudyAIDbContext(options);
        db.Users.Add(new User
        {
            Id = "user_non12_student",
            DisplayName = "Student 10",
            Grade = "10"
        });
        await db.SaveChangesAsync();

        var service = new IntelligentExamService(db, NullLogger<IntelligentExamService>.Instance);

        // 1. Explicit non-12 subject must fail closed
        var reqNon12Subj = new ExamMatrixRequestDto { SubjectId = "sub_math10" };
        var exSubj = await Assert.ThrowsAsync<ValidationException>(() =>
            service.GenerateMatrixExamAsync("user_normal", reqNon12Subj));
        Assert.True(exSubj.Errors.ContainsKey("SubjectId"));

        // 2. User with non-12 grade must fail closed
        var reqOmitted = new ExamMatrixRequestDto { SubjectId = "" };
        var exGrade = await Assert.ThrowsAsync<ValidationException>(() =>
            service.GenerateMatrixExamAsync("user_non12_student", reqOmitted));
        Assert.True(exGrade.Errors.ContainsKey("Grade"));
    }
}
