using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using StudyAI.Data;
using StudyAI.Models;
using Xunit;

namespace StudyAI.IntegrationTests;

public sealed class ContextCaptureProvider : ILlmProvider
{
    public string ProviderName => "mock";
    public string DefaultModel => "mock";
    public string? ReasoningModel => null;
    public string FallbackModel => "mock";
    public bool IsConfigured => true;
    public LlmCompletionRequest? LastRequest { get; private set; }
    public Exception? NextException { get; set; }
    public Task<LlmCompletionResponse> GenerateCompletionAsync(LlmCompletionRequest request)
    {
        LastRequest = request;
        if (NextException != null)
        {
            var ex = NextException;
            NextException = null;
            return Task.FromException<LlmCompletionResponse>(ex);
        }
        return Task.FromResult(new LlmCompletionResponse("Giải thích $x^2$.", 10, 10));
    }
}

public sealed class ContextCaptureFixture : StudyAIApiFixture
{
    public ContextCaptureProvider Provider { get; } = new();
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.ConfigureTestServices(services => { services.RemoveAll<ILlmProvider>(); services.AddSingleton<ILlmProvider>(Provider); });
    }
}

[Collection("SequentialTests")]
public sealed class ContextAiIntegrationTests : IClassFixture<ContextCaptureFixture>
{
    private readonly ContextCaptureFixture fixture;
    private readonly HttpClient client;
    public ContextAiIntegrationTests(ContextCaptureFixture fixture) { this.fixture = fixture; client = fixture.CreateClient(); }

    [Fact]
    public async Task LegacyMathSubjectWithNoncanonicalId_IsReadableAndUsableForAi()
    {
        var suffix = Guid.NewGuid().ToString("N")[..10];
        var subjectId = "ctx_subject_" + suffix;
        var chapterId = "ctx_ch_" + suffix;
        var lessonId = "ctx_l_" + suffix;
        using (var scope = fixture.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var author = await db.Users.FirstAsync(u => u.EmailNormalized == "LEARNER@STUDYAI.INTERNAL" || u.EmailNormalized == "learner@studyai.internal");
            db.ContentSubjects.Add(new ContentSubject { Id = subjectId, Code = "MATH", Name = "Toán 12", Grade = "12", IsActive = true });
            db.ContentChapters.Add(new ContentChapter { Id = chapterId, SubjectId = subjectId, Title = "Context", IsActive = true });
            db.ContentLessons.Add(new ContentLesson { Id = lessonId, ChapterId = chapterId, AuthorId = author.Id, Title = "Bài học", Slug = lessonId, Status = "published", Introduction = "Nội dung được xuất bản" });
            await db.SaveChangesAsync();
        }
        var login = await client.PostAsJsonAsync("/api/v1/auth/login", new { email = "learner@studyai.internal", password = "Learner@123456" });
        login.EnsureSuccessStatusCode();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", (await login.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("accessToken").GetString());
        var lesson = await client.GetAsync("/api/v1/curriculum/lessons/" + lessonId);
        Assert.Equal(HttpStatusCode.OK, lesson.StatusCode);
        var create = await client.PostAsJsonAsync("/api/v1/ai/conversations", new { title = "Kiểm tra quyền" });
        create.EnsureSuccessStatusCode();
        var id = (await create.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString();
        var response = await client.PostAsJsonAsync($"/api/v1/ai/conversations/{id}/messages", new { message = "Giải thích", lessonId, pageContext = new { pageType = "learn", sections = new[] { "introduction:0" } } });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        using var snapshot = JsonDocument.Parse(body.GetProperty("userMessage").GetProperty("learningContextSnapshotJson").GetString()!);
        Assert.Equal("Nội dung được xuất bản", snapshot.RootElement.GetProperty("selected")[0].GetProperty("content").GetString());
    }

    [Fact]
    public async Task PublishedFormula_IsResolvedOnServer_AndInvalidSelectionsFailClosed()
    {
        var suffix = Guid.NewGuid().ToString("N")[..12];
        var chapterId = "ctx_ch_" + suffix;
        var lessonId = "ctx_l_" + suffix;
        var otherId = "ctx_other_" + suffix;
        var draftId = "ctx_draft_" + suffix;
        var blockId = "ctx_b_" + suffix;
        var secondId = "ctx_b2_" + suffix;
        var otherBlock = "ctx_ob_" + suffix;
        const string latex = @"\int_0^1 x^2\,dx = \frac{1}{3}";
        using (var scope = fixture.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var author = await db.Users.FirstAsync(u => u.EmailNormalized == "LEARNER@STUDYAI.INTERNAL" || u.EmailNormalized == "learner@studyai.internal");
            db.ContentChapters.Add(new ContentChapter { Id = chapterId, SubjectId = ProductScope.SubjectId, Title = "Context test", IsActive = true });
            db.ContentLessons.AddRange(
                new ContentLesson { Id = lessonId, ChapterId = chapterId, AuthorId = author.Id, Title = "Tích phân", Slug = lessonId, Status = "published" },
                new ContentLesson { Id = otherId, ChapterId = chapterId, AuthorId = author.Id, Title = "Khác", Slug = otherId, Status = "published" },
                new ContentLesson { Id = draftId, ChapterId = chapterId, AuthorId = author.Id, Title = "Nháp", Slug = draftId, Status = "draft" });
            db.LessonContentBlocks.AddRange(
                new LessonContentBlock { Id = blockId, LessonId = lessonId, BlockType = "formula", Status = "published", PayloadJson = JsonSerializer.Serialize(new { latex }) },
                new LessonContentBlock { Id = secondId, LessonId = lessonId, OrderIndex = 1, BlockType = "text", Status = "published", PayloadJson = "{\"text\":\"verified second block\"}" },
                new LessonContentBlock { Id = otherBlock, LessonId = otherId, BlockType = "formula", Status = "published", PayloadJson = "{\"latex\":\"x\"}" });
            await db.SaveChangesAsync();
        }
        var login = await client.PostAsJsonAsync("/api/v1/auth/login", new { email = "learner@studyai.internal", password = "Learner@123456" });
        login.EnsureSuccessStatusCode();
        var auth = await login.Content.ReadFromJsonAsync<JsonElement>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.GetProperty("accessToken").GetString());
        var create = await client.PostAsJsonAsync("/api/v1/ai/conversations", new { title = "Context verification" });
        create.EnsureSuccessStatusCode();
        var conversation = await create.Content.ReadFromJsonAsync<JsonElement>();
        var path = "/api/v1/ai/conversations/" + conversation.GetProperty("id").GetString() + "/messages";
        var response = await client.PostAsJsonAsync(path, new { message = "Giải thích", lessonId, learningContextJson = "forged-secret", pageContext = new { pageType = "learn", contentBlockIds = new[] { blockId, secondId } } });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<JsonElement>();
        var snapshot = result.GetProperty("userMessage").GetProperty("learningContextSnapshotJson").GetString()!;
        using var snapshotDoc = JsonDocument.Parse(snapshot);
        var selected = snapshotDoc.RootElement.GetProperty("selected").EnumerateArray().ToArray();
        Assert.Equal(latex, selected.Single(x => x.GetProperty("id").GetString() == blockId).GetProperty("content").GetProperty("latex").GetString());
        Assert.Equal(2, selected.Length);
        Assert.Contains(snapshot, fixture.Provider.LastRequest!.SystemPrompt);
        Assert.DoesNotContain("forged-secret", fixture.Provider.LastRequest.SystemPrompt);
        Assert.Equal(snapshot, result.GetProperty("assistantMessage").GetProperty("learningContextSnapshotJson").GetString());
        foreach (var (targetLesson, id) in new[] { (lessonId, "missing"), (lessonId, otherBlock), (draftId, blockId) })
        {
            var denied = await client.PostAsJsonAsync(path, new { message = "Giải thích", lessonId = targetLesson, pageContext = new { pageType = "learn", contentBlockIds = new[] { id } } });
            Assert.True(denied.StatusCode is HttpStatusCode.Forbidden or HttpStatusCode.NotFound or HttpStatusCode.BadRequest, $"Unexpected {denied.StatusCode}");
        }
    }

    [Fact]
    public async Task OtherStudent_CannotReadSendOrDelete_Conversation()
    {
        var suffix = Guid.NewGuid().ToString("N")[..10];
        var otherEmail = $"student2_{suffix}@studyai.internal";
        using (var scope = fixture.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var hasher = scope.ServiceProvider.GetRequiredService<StudyAI.Common.Security.IPasswordHasher>();
            await DbInitializer.BootstrapLearnerAsync(db, hasher, otherEmail, "Student2@123456", "Student Two", "12");
        }

        var login1 = await client.PostAsJsonAsync("/api/v1/auth/login", new { email = "learner@studyai.internal", password = "Learner@123456" });
        login1.EnsureSuccessStatusCode();
        var tok1 = (await login1.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("accessToken").GetString()!;

        using var c1 = fixture.CreateClient();
        c1.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tok1);
        var create = await c1.PostAsJsonAsync("/api/v1/ai/conversations", new { title = "Private conv" });
        create.EnsureSuccessStatusCode();
        var convId = (await create.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;

        var login2 = await client.PostAsJsonAsync("/api/v1/auth/login", new { email = otherEmail, password = "Student2@123456" });
        login2.EnsureSuccessStatusCode();
        var tok2 = (await login2.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("accessToken").GetString()!;

        using var c2 = fixture.CreateClient();
        c2.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tok2);

        var getRes = await c2.GetAsync($"/api/v1/ai/conversations/{convId}");
        Assert.True(getRes.StatusCode is HttpStatusCode.Forbidden or HttpStatusCode.NotFound, $"GET got {getRes.StatusCode}");

        var postRes = await c2.PostAsJsonAsync($"/api/v1/ai/conversations/{convId}/messages", new { message = "Steal context" });
        Assert.True(postRes.StatusCode is HttpStatusCode.Forbidden or HttpStatusCode.NotFound, $"POST got {postRes.StatusCode}");

        var delRes = await c2.DeleteAsync($"/api/v1/ai/conversations/{convId}");
        Assert.True(delRes.StatusCode is HttpStatusCode.Forbidden or HttpStatusCode.NotFound, $"DELETE got {delRes.StatusCode}");
    }

    [Fact]
    public async Task SwitchingLessonInSameConversation_PreservesPriorSnapshot_AndPageContextDoesNotInheritLesson()
    {
        var suffix = Guid.NewGuid().ToString("N")[..10];
        var chId = "sw_ch_" + suffix;
        var l1Id = "sw_l1_" + suffix;
        var l2Id = "sw_l2_" + suffix;
        using (var scope = fixture.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var author = await db.Users.FirstAsync(u => u.EmailNormalized == "LEARNER@STUDYAI.INTERNAL" || u.EmailNormalized == "learner@studyai.internal");
            db.ContentChapters.Add(new ContentChapter { Id = chId, SubjectId = ProductScope.SubjectId, Title = "Switch Ch", IsActive = true });
            db.ContentLessons.AddRange(
                new ContentLesson { Id = l1Id, ChapterId = chId, AuthorId = author.Id, Title = "Bài 1 Tích phân", Slug = l1Id, Status = "published", FormulasJson = "[{\"latex\":\"\\\\int x\\\\,dx\"}]" },
                new ContentLesson { Id = l2Id, ChapterId = chId, AuthorId = author.Id, Title = "Bài 2 Oxyz", Slug = l2Id, Status = "published", FormulasJson = "[{\"latex\":\"\\\\vec{n}=(1;2;3)\"}]" });
            await db.SaveChangesAsync();
        }

        var login = await client.PostAsJsonAsync("/api/v1/auth/login", new { email = "learner@studyai.internal", password = "Learner@123456" });
        login.EnsureSuccessStatusCode();
        var tok = (await login.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("accessToken").GetString()!;
        using var c = fixture.CreateClient();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tok);

        var create = await c.PostAsJsonAsync("/api/v1/ai/conversations", new { title = "Switch test", lessonId = l1Id });
        create.EnsureSuccessStatusCode();
        var convId = (await create.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;

        var m1 = await c.PostAsJsonAsync($"/api/v1/ai/conversations/{convId}/messages", new { message = "Hỏi bài 1", lessonId = l1Id, pageContext = new { pageType = "learn", sections = new[] { "formula:0" } } });
        Assert.Equal(HttpStatusCode.OK, m1.StatusCode);

        var m2 = await c.PostAsJsonAsync($"/api/v1/ai/conversations/{convId}/messages", new { message = "Hỏi bài 2", lessonId = l2Id, pageContext = new { pageType = "learn", sections = new[] { "formula:0" } } });
        Assert.Equal(HttpStatusCode.OK, m2.StatusCode);

        // Sending from overview with pageContext and no lessonId must NOT inherit conv.LessonId (l1Id)
        var m3 = await c.PostAsJsonAsync($"/api/v1/ai/conversations/{convId}/messages", new { message = "Hỏi tổng quan", pageContext = new { pageType = "overview" } });
        Assert.Equal(HttpStatusCode.OK, m3.StatusCode);
        var m3Body = await m3.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(m3Body.GetProperty("userMessage").GetProperty("learningContextSnapshotJson").ValueKind == JsonValueKind.Null);

        var detail = await c.GetFromJsonAsync<JsonElement>($"/api/v1/ai/conversations/{convId}");
        var msgs = detail.GetProperty("messages").EnumerateArray().ToArray();
        using var snap0 = JsonDocument.Parse(msgs[0].GetProperty("learningContextSnapshotJson").GetString()!);
        using var snap2 = JsonDocument.Parse(msgs[2].GetProperty("learningContextSnapshotJson").GetString()!);
        Assert.Equal("Bài 1 Tích phân", snap0.RootElement.GetProperty("lessonTitle").GetString());
        Assert.Equal("Bài 2 Oxyz", snap2.RootElement.GetProperty("lessonTitle").GetString());
    }

    [Fact]
    public async Task SelfPracticeAllowed_WhileRestrictedExamBlocked_AndQuestionSnapshotOmitsAnswer()
    {
        var suffix = Guid.NewGuid().ToString("N")[..10];
        var chId = "ex_ch_" + suffix;
        var lId = "ex_l_" + suffix;
        var qId = "ex_q_" + suffix;
        string learnerId;
        using (var scope = fixture.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var learner = await db.Users.FirstAsync(u => u.EmailNormalized == "LEARNER@STUDYAI.INTERNAL" || u.EmailNormalized == "learner@studyai.internal");
            learnerId = learner.Id;
            db.ContentChapters.Add(new ContentChapter { Id = chId, SubjectId = ProductScope.SubjectId, Title = "Exam Guard", IsActive = true });
            db.ContentLessons.Add(new ContentLesson { Id = lId, ChapterId = chId, AuthorId = learner.Id, Title = "Bài luyện tập", Slug = lId, Status = "published" });
            db.ContentQuestions.Add(new ContentQuestion
            {
                Id = qId,
                LessonId = lId,
                Type = "multiple_choice",
                Difficulty = "medium",
                Prompt = "Tính đạo hàm của x^3",
                OptionsJson = "[\"3x^2\",\"x^2\",\"3x\",\"1\"]",
                CorrectAnswer = "SECRET_ANSWER_3X2",
                Explanation = "SECRET_EXPLANATION_POWER_RULE",
                Status = "published"
            });
            db.AssessmentAttempts.Add(new AssessmentAttempt
            {
                Id = "att_prac_" + suffix,
                UserId = learnerId,
                AssessmentId = "asmt_practice_" + suffix,
                LessonId = lId,
                SubjectId = ProductScope.SubjectId,
                CompletionStatus = "in_progress",
                SuspendDataJson = "{\"mode\":\"practice\"}"
            });
            await db.SaveChangesAsync();
        }

        var login = await client.PostAsJsonAsync("/api/v1/auth/login", new { email = "learner@studyai.internal", password = "Learner@123456" });
        login.EnsureSuccessStatusCode();
        var tok = (await login.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("accessToken").GetString()!;
        using var c = fixture.CreateClient();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tok);

        var create = await c.PostAsJsonAsync("/api/v1/ai/conversations", new { title = "Practice vs Exam" });
        create.EnsureSuccessStatusCode();
        var convId = (await create.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;

        // 1. Self-practice is allowed and question snapshot omits CorrectAnswer / Explanation
        var okRes = await c.PostAsJsonAsync($"/api/v1/ai/conversations/{convId}/messages", new { message = "Gợi ý giúp em", lessonId = lId, pageContext = new { pageType = "learn", questionId = qId } });
        Assert.Equal(HttpStatusCode.OK, okRes.StatusCode);
        Assert.DoesNotContain("SECRET_ANSWER_3X2", fixture.Provider.LastRequest!.SystemPrompt);
        Assert.DoesNotContain("SECRET_EXPLANATION_POWER_RULE", fixture.Provider.LastRequest.SystemPrompt);

        // 2. Teacher exam / restricted assessment attempt blocks AI
        using (var scope = fixture.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            db.AssessmentAttempts.Add(new AssessmentAttempt
            {
                Id = "att_exam_" + suffix,
                UserId = learnerId,
                AssessmentId = "asmt_teacher_" + suffix,
                LessonId = lId,
                SubjectId = ProductScope.SubjectId,
                CompletionStatus = "in_progress",
                SuspendDataJson = "{\"mode\":\"exam\",\"teacherExamId\":\"exam_1\"}"
            });
            await db.SaveChangesAsync();
        }
        try
        {
            var blocked = await c.PostAsJsonAsync($"/api/v1/ai/conversations/{convId}/messages", new { message = "Giải giúp đề kiểm tra", lessonId = lId });
            Assert.True(blocked.StatusCode is HttpStatusCode.Forbidden or HttpStatusCode.BadRequest, $"Expected blocked exam, got {blocked.StatusCode}");
        }
        finally
        {
            using var scope = fixture.Services.CreateScope();
            {
                var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
                await db.AssessmentAttempts.Where(a => a.Id == "att_exam_" + suffix || a.Id == "att_prac_" + suffix).ExecuteDeleteAsync();
            }
        }
    }

    [Fact]
    public async Task QuotaOnlyCountsSuccessfulAiRequests_NotLessonLoadTimeoutOrDenied_AndLegacyTutorWorks()
    {
        var suffix = Guid.NewGuid().ToString("N")[..10];
        var chId = "qt_ch_" + suffix;
        var lId = "qt_l_" + suffix;
        string learnerId;
        int initialSuccessLogs;
        using (var scope = fixture.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var learner = await db.Users.FirstAsync(u => u.EmailNormalized == "LEARNER@STUDYAI.INTERNAL" || u.EmailNormalized == "learner@studyai.internal");
            learnerId = learner.Id;
            db.ContentChapters.Add(new ContentChapter { Id = chId, SubjectId = ProductScope.SubjectId, Title = "Quota Ch", IsActive = true });
            db.ContentLessons.Add(new ContentLesson { Id = lId, ChapterId = chId, AuthorId = learner.Id, Title = "Bài Quota", Slug = lId, Status = "published", FormulasJson = "[{\"latex\":\"x^2+1\"}]" });
            await db.SaveChangesAsync();
            initialSuccessLogs = await db.AiUsageLogs.CountAsync(x => x.UserId == learnerId && x.Status == "success");
        }

        var login = await client.PostAsJsonAsync("/api/v1/auth/login", new { email = "learner@studyai.internal", password = "Learner@123456" });
        login.EnsureSuccessStatusCode();
        var tok = (await login.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("accessToken").GetString()!;
        using var c = fixture.CreateClient();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tok);

        // Opening popup (loading lesson + questions) does not charge quota
        var getL = await c.GetAsync($"/api/v1/curriculum/lessons/{lId}");
        Assert.Equal(HttpStatusCode.OK, getL.StatusCode);
        var getQ = await c.GetAsync($"/api/v1/curriculum/lessons/{lId}/questions");
        Assert.Equal(HttpStatusCode.OK, getQ.StatusCode);

        var create = await c.PostAsJsonAsync("/api/v1/ai/conversations", new { title = "Quota & Legacy", lessonId = lId });
        create.EnsureSuccessStatusCode();
        var convId = (await create.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;

        // Denied selection does not charge quota
        var denied = await c.PostAsJsonAsync($"/api/v1/ai/conversations/{convId}/messages", new { message = "Hỏi", lessonId = lId, pageContext = new { pageType = "learn", contentBlockIds = new[] { "nonexistent" } } });
        Assert.False(denied.IsSuccessStatusCode);

        // Timeout does not charge quota
        fixture.Provider.NextException = new TimeoutException("Simulated timeout");
        var timedOut = await c.PostAsJsonAsync($"/api/v1/ai/conversations/{convId}/messages", new { message = "Hỏi timeout", lessonId = lId });
        Assert.False(timedOut.IsSuccessStatusCode);

        using (var scope = fixture.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var afterFailures = await db.AiUsageLogs.CountAsync(x => x.UserId == learnerId && x.Status == "success");
            Assert.Equal(initialSuccessLogs, afterFailures);
        }

        // Legacy full-screen AI tutor (lessonId without pageContext) still includes lesson context & counts 1 success
        var legacyOk = await c.PostAsJsonAsync($"/api/v1/ai/conversations/{convId}/messages", new { message = "Giải thích bài này", lessonId = lId });
        Assert.Equal(HttpStatusCode.OK, legacyOk.StatusCode);
        Assert.Contains("Bài Quota", fixture.Provider.LastRequest!.SystemPrompt);

        using (var scope = fixture.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var afterSuccess = await db.AiUsageLogs.CountAsync(x => x.UserId == learnerId && x.Status == "success");
            Assert.Equal(initialSuccessLogs + 1, afterSuccess);
        }
    }
}


