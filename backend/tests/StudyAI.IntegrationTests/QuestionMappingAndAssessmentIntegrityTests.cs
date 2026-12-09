using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Data;
using Xunit;

namespace StudyAI.IntegrationTests;

public class QuestionMappingAndAssessmentIntegrityTests : IClassFixture<StudyAIApiFixture>
{
    private readonly StudyAIApiFixture _fixture;
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    public QuestionMappingAndAssessmentIntegrityTests(StudyAIApiFixture fixture)
    {
        _fixture = fixture;
    }

    private async Task<string> LoginAsAsync(HttpClient client, string email, string password)
    {
        var res = await client.PostAsJsonAsync("/api/v1/auth/login", new { email, password });
        res.EnsureSuccessStatusCode();
        var body = await res.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        return body.GetProperty("accessToken").GetString()!;
    }

    private static HttpClient CreateAuthedClient(StudyAIApiFixture fixture, string token)
    {
        var client = fixture.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    [Fact]
    public async Task P05_DurableKey_FingerprintDuplicate_SkillMapping_AssessmentCompose_ZeroLeak_And_ImmutableFinalize()
    {
        using var anon = _fixture.CreateClient();
        var adminToken = await LoginAsAsync(anon, "admin@studyai.internal", "Admin@123456");
        var reviewerToken = await LoginAsAsync(anon, "content@studyai.internal", "Content@123456");
        var studentToken = await LoginAsAsync(anon, "learner@studyai.internal", "Learner@123456");
        var teacherToken = await LoginAsAsync(anon, "content2@studyai.internal", "Content2@123456");

        using var admin = CreateAuthedClient(_fixture, adminToken);
        using var reviewer = CreateAuthedClient(_fixture, reviewerToken);
        using var student = CreateAuthedClient(_fixture, studentToken);
        using var otherUser = CreateAuthedClient(_fixture, teacherToken);

        var key = Guid.NewGuid().ToString("N")[..8].ToUpperInvariant();

        // Setup Chapter -> Lesson + Skill using canonical Math 12 edition & subject from fixture
        var edId = _fixture.Math12EditionId;
        string subjId = "sub_math12";
        string currId;
        using (var seedScope = _fixture.Services.CreateScope())
        {
            var seedDb = seedScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var edEntity = await seedDb.CurriculumEditions.AsNoTracking().FirstAsync(x => x.Id == edId);
            currId = edEntity.CurriculumId;
            if (!await seedDb.ContentSubjects.AnyAsync(s => s.Id == "sub_math12" || s.Code == "MATH12"))
            {
                seedDb.ContentSubjects.Add(new ContentSubject
                {
                    Id = "sub_math12",
                    Code = "MATH12",
                    Name = "Toán 12",
                    Grade = "12"
                });
                await seedDb.SaveChangesAsync();
            }
        }

        var ch = await (await admin.PostAsJsonAsync("/api/v1/content/chapters", new { curriculumEditionId = edId, code = $"CHP5_{key}", title = $"Chương P05 {key}" })).Content.ReadFromJsonAsync<JsonElement>();
        var chId = ch.GetProperty("id").GetString()!;
        var chSub = await (await admin.PostAsJsonAsync($"/api/v1/content/chapters/{chId}/submit-review", new { rowVersion = ch.GetProperty("rowVersion").GetString() })).Content.ReadFromJsonAsync<JsonElement>();
        var chApp = await (await reviewer.PostAsJsonAsync($"/api/v1/content/chapters/{chId}/approve", new { rowVersion = chSub.GetProperty("rowVersion").GetString() })).Content.ReadFromJsonAsync<JsonElement>();
        (await reviewer.PostAsJsonAsync($"/api/v1/content/chapters/{chId}/publish", new { rowVersion = chApp.GetProperty("rowVersion").GetString() })).EnsureSuccessStatusCode();

        var les = await (await admin.PostAsJsonAsync("/api/v1/content/lessons", new
        {
            chapterId = chId,
            code = $"LP5_{key}",
            title = $"Bài học P05 {key}",
            slug = $"bai-p05-{key.ToLowerInvariant()}",
            introduction = "Mở đầu P05.",
            definitions = new[] { new { term = "Định nghĩa P05", content = "Nội dung P05" } },
            sourceName = "SGK Lý",
            sourceLicense = "Internal-Approved"
        })).Content.ReadFromJsonAsync<JsonElement>();
        var lessonId = les.GetProperty("id").GetString()!;
        var lesSub = await (await admin.PostAsJsonAsync($"/api/v1/content/lessons/{lessonId}/submit-review", new { rowVersion = les.GetProperty("rowVersion").GetString() })).Content.ReadFromJsonAsync<JsonElement>();
        var lesApp = await (await reviewer.PostAsJsonAsync($"/api/v1/content/lessons/{lessonId}/approve", new { rowVersion = lesSub.GetProperty("rowVersion").GetString() })).Content.ReadFromJsonAsync<JsonElement>();
        (await reviewer.PostAsJsonAsync($"/api/v1/content/lessons/{lessonId}/publish", new { rowVersion = lesApp.GetProperty("rowVersion").GetString() })).EnsureSuccessStatusCode();

        var skill = await (await admin.PostAsJsonAsync($"/api/v1/content/curricula/{currId}/skills", new
        {
            code = $"SKP5_{key}",
            title = "Vận dụng định luật P05",
            sourceName = "SGK Lý",
            sourceLicense = "Internal-Approved"
        })).Content.ReadFromJsonAsync<JsonElement>();
        var skillId = skill.GetProperty("id").GetString()!;

        // 1. Invalid skill or lesson ID rejected
        var badSkillCreate = await reviewer.PostAsJsonAsync("/api/v1/content/questions", new
        {
            lessonId,
            prompt = $"Câu hỏi P05 {key}",
            options = new[] { "A", "B", "C", "D" },
            correctAnswer = "A",
            skillIds = new[] { "non_existent_skill" }
        });
        Assert.Equal(HttpStatusCode.BadRequest, badSkillCreate.StatusCode);

        // 2. Create question with real LessonId & SkillId -> starts draft with QuestionKey + Fingerprint + RowVersion
        var createQResp = await reviewer.PostAsJsonAsync("/api/v1/content/questions", new
        {
            lessonId,
            prompt = $"Tính vận tốc P05 {key}?",
            options = new[] { "10 m/s", "20 m/s", "30 m/s", "40 m/s" },
            correctAnswer = "20 m/s",
            explanation = "v = s / t = 20 m/s",
            skillIds = new[] { skillId }
        });
        Assert.Equal(HttpStatusCode.Created, createQResp.StatusCode);
        var qDto = await createQResp.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        var qId = qDto.GetProperty("id").GetString()!;
        var qKey = qDto.GetProperty("questionKey").GetString()!;
        var qFp = qDto.GetProperty("contentFingerprint").GetString()!;
        var qRv = qDto.GetProperty("rowVersion").GetString()!;
        Assert.StartsWith("qkey_", qKey);
        Assert.Equal("draft", qDto.GetProperty("status").GetString());
        Assert.Equal(64, qFp.Length);
        Assert.Equal(skillId, qDto.GetProperty("skillIds")[0].GetString());

        // 3. Duplicate fingerprint prevention -> 409 Conflict
        var dupResp = await reviewer.PostAsJsonAsync("/api/v1/content/questions", new
        {
            lessonId,
            prompt = $"  tính   vận tốc p05 {key}? ",
            options = new[] { "10 m/s", "20 m/s", "30 m/s", "40 m/s" },
            correctAnswer = "20 m/s"
        });
        Assert.Equal(HttpStatusCode.Conflict, dupResp.StatusCode);

        // 4. Stale RowVersion on update & skill mapping -> 409 Conflict
        var staleSkill = await reviewer.PutAsJsonAsync($"/api/v1/content/questions/{qId}/skills", new
        {
            skillIds = new[] { skillId },
            rowVersion = "AAAAAAAAAAA="
        });
        Assert.Equal(HttpStatusCode.Conflict, staleSkill.StatusCode);

        // 5. Publish question via workflow (independent reviewer content2 approves & publishes)
        (await reviewer.PostAsync($"/api/v1/content/questions/{qId}/submit-review", null)).EnsureSuccessStatusCode();
        (await otherUser.PostAsync($"/api/v1/content/questions/{qId}/approve", null)).EnsureSuccessStatusCode();
        (await otherUser.PostAsync($"/api/v1/content/questions/{qId}/publish", null)).EnsureSuccessStatusCode();

        // 6. Create Assessment & compose pinned question
        var assess = await (await admin.PostAsJsonAsync("/api/v1/content/assessments", new
        {
            lessonId,
            title = $"Kiểm tra P05 {key}",
            passScore = 60,
            durationMinutes = 15
        })).Content.ReadFromJsonAsync<JsonElement>();
        var assessId = assess.GetProperty("id").GetString()!;

        var composeResp = await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/questions", new
        {
            items = new[] { new { questionId = qId, points = 2 } }
        });
        composeResp.EnsureSuccessStatusCode();
        {
            var pubAssessResp = await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/status", new { status = "published" });
            if (!pubAssessResp.IsSuccessStatusCode)
            {
                var errBody = await pubAssessResp.Content.ReadAsStringAsync();
                throw new Exception($"Publish assessment failed ({pubAssessResp.StatusCode}): {errBody}");
            }
        }

        // 7. Zero answer-key leak on learner question bank / lesson questions
        var learnerQuestions = await (await student.GetAsync($"/api/v1/curriculum/lessons/{lessonId}/questions")).Content.ReadAsStringAsync();
        Assert.DoesNotContain("correctAnswer", learnerQuestions, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("explanation", learnerQuestions, StringComparison.OrdinalIgnoreCase);

        var bankList = await (await student.GetAsync($"/api/v1/curriculum/question-bank?lessonId={lessonId}")).Content.ReadAsStringAsync();
        Assert.DoesNotContain("correctAnswer", bankList, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("SKILL-GENERAL", bankList, StringComparison.OrdinalIgnoreCase);

        // Progress must not trust client completion and must synchronize on finalize.
        var progressPut = await student.PutAsJsonAsync($"/api/v1/me/lesson-progress/{lessonId}", new {
            subjectId = subjId, contentProgress = 100, overallProgress = 100,
            assessmentStatus = "completed", assessmentAttemptId = "forged", completedSectionIds = new[] { "section-1" }
        });
        progressPut.EnsureSuccessStatusCode();
        var beforeProgress = await progressPut.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.Equal(50, beforeProgress.GetProperty("overallProgress").GetInt32());
        Assert.Equal("not-attempted", beforeProgress.GetProperty("assessmentStatus").GetString());

        // 8. Create attempt, verify cross-user isolation (403), server-side finalize, and immutability (409)
        var createAttResp = await student.PostAsJsonAsync("/api/v1/me/assessment-attempts", new
        {
            assessmentId = assessId,
            lessonId,
            completionStatus = "incomplete"
        });
        Assert.Equal(HttpStatusCode.Created, createAttResp.StatusCode);
        var attDto = await createAttResp.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        var attId = attDto.GetProperty("id").GetString()!;

        // Cross-user isolation: another user cannot finalize student's attempt
        var crossFinalize = await otherUser.PostAsJsonAsync($"/api/v1/me/assessment-attempts/{attId}/finalize", new
        {
            answers = new Dictionary<string, List<string>> { [qId] = new() { "20 m/s" } }
        });
        Assert.Equal(HttpStatusCode.Forbidden, crossFinalize.StatusCode);

        // Arbitrary question ID rejected (400)
        var badQFinalize = await student.PostAsJsonAsync($"/api/v1/me/assessment-attempts/{attId}/finalize", new
        {
            answers = new Dictionary<string, List<string>> { ["fake_question_id"] = new() { "A" } }
        });
        Assert.Equal(HttpStatusCode.BadRequest, badQFinalize.StatusCode);

        // Valid server-side finalize
        var finalizeResp = await student.PostAsJsonAsync($"/api/v1/me/assessment-attempts/{attId}/finalize", new
        {
            answers = new Dictionary<string, List<string>> { [qId] = new() { "20 m/s" } },
            sessionTimeMs = 12000
        });
        finalizeResp.EnsureSuccessStatusCode();
        var finalized = await finalizeResp.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.True(finalized.GetProperty("isFinalized").GetBoolean());
        Assert.Equal("completed", finalized.GetProperty("completionStatus").GetString());
        Assert.Equal("passed", finalized.GetProperty("successStatus").GetString());
        Assert.Equal(2.0, finalized.GetProperty("scoreRaw").GetDouble());
        Assert.Equal(2.0, finalized.GetProperty("scoreMax").GetDouble());

        var afterProgress = await (await student.GetAsync($"/api/v1/me/lesson-progress/{lessonId}")).Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.Equal(100, afterProgress.GetProperty("contentProgress").GetInt32());
        Assert.Equal(100, afterProgress.GetProperty("overallProgress").GetInt32());
        Assert.Equal("completed", afterProgress.GetProperty("assessmentStatus").GetString());
        Assert.Equal(attId, afterProgress.GetProperty("assessmentAttemptId").GetString());
        Assert.Contains(afterProgress.GetProperty("completedSectionIds").EnumerateArray(), x => x.GetString() == "section-1");

        // Finalized attempt is immutable: repeated finalize or PUT returns 409 Conflict
        var reFinalize = await student.PostAsJsonAsync($"/api/v1/me/assessment-attempts/{attId}/finalize", new
        {
            answers = new Dictionary<string, List<string>> { [qId] = new() { "10 m/s" } }
        });
        Assert.Equal(HttpStatusCode.Conflict, reFinalize.StatusCode);

        var mutateFinalized = await student.PutAsJsonAsync($"/api/v1/me/assessment-attempts/{attId}", new
        {
            id = attId,
            assessmentId = assessId,
            lessonId,
            subjectId = subjId,
            scoreRaw = 0.0
        });
        Assert.Equal(HttpStatusCode.Conflict, mutateFinalized.StatusCode);

        // 9. Verify QuestionKey, AssessmentQuestion pin, and StaffAuditLog persisted in SQL
        using var scope = _fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        var pin = await db.AssessmentQuestions.FirstOrDefaultAsync(x => x.AssessmentId == assessId && x.QuestionId == qId);
        Assert.NotNull(pin);
        Assert.Equal(qFp, pin!.PinnedFingerprint);
        Assert.True(await db.StaffAuditLogs.AnyAsync(a => a.TargetId == qId && a.Action == "question_created"));
        Assert.True(await db.StaffAuditLogs.AnyAsync(a => a.TargetId == assessId && a.Action == "assessment_questions_composed"));

        // P05-002 & P05-004: Reject draft question, cross-lesson question, and blank QuestionId in Compose
        (await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/status", new { status = "draft" })).EnsureSuccessStatusCode();
        var draftQ = await (await reviewer.PostAsJsonAsync("/api/v1/content/questions", new
        {
            lessonId,
            prompt = $"Draft Q {key}",
            options = new[] { "A", "B" },
            correctAnswer = "A"
        })).Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        var draftQId = draftQ.GetProperty("id").GetString()!;

        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/questions", new
        {
            items = new[] { new { questionId = draftQId, points = 1 } }
        })).StatusCode);

        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/questions", new
        {
            items = new[] { new { questionId = "   ", points = 1 } }
        })).StatusCode);

        // P05-001 & P05-003: Pinned snapshot grading survives source edit + order-insensitive multi-select grading
        var msQ = await (await reviewer.PostAsJsonAsync("/api/v1/content/questions", new
        {
            lessonId,
            subjectId = subjId,
            type = "multiple-select",
            prompt = $"Chọn các số chẵn {key}",
            options = new[] { "A", "B", "C", "D" },
            correctAnswer = "A,B"
        })).Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        var msQId = msQ.GetProperty("id").GetString()!;
        var msQRv = msQ.GetProperty("rowVersion").GetString()!;
        (await reviewer.PostAsync($"/api/v1/content/questions/{msQId}/submit-review", null)).EnsureSuccessStatusCode();
        (await otherUser.PostAsync($"/api/v1/content/questions/{msQId}/approve", null)).EnsureSuccessStatusCode();
        (await otherUser.PostAsync($"/api/v1/content/questions/{msQId}/publish", null)).EnsureSuccessStatusCode();

        (await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/status", new { status = "draft" })).EnsureSuccessStatusCode();
        (await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/questions", new
        {
            items = new[] { new { questionId = msQId, points = 3 } }
        })).EnsureSuccessStatusCode();
        {
            var pubAssessResp = await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/status", new { status = "published" });
            if (!pubAssessResp.IsSuccessStatusCode)
            {
                var errBody = await pubAssessResp.Content.ReadAsStringAsync();
                throw new Exception($"Publish assessment failed ({pubAssessResp.StatusCode}): {errBody}");
            }
        }

        var att2 = await (await student.PostAsJsonAsync("/api/v1/me/assessment-attempts", new
        {
            assessmentId = assessId,
            lessonId,
            completionStatus = "incomplete"
        })).Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        var att2Id = att2.GetProperty("id").GetString()!;

        // Edit source question's CorrectAnswer AFTER attempt started
        var msLatest = await (await reviewer.GetAsync($"/api/v1/content/questions/{msQId}")).Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        (await reviewer.PutAsJsonAsync($"/api/v1/content/questions/{msQId}", new
        {
            correctAnswer = "C,D",
            rowVersion = msLatest.GetProperty("rowVersion").GetString()
        })).EnsureSuccessStatusCode();

        // Student submits ["B", "A"] (reversed order) -> grades against pinned snapshot "A,B" as 3/3!
        var fin2Resp = await student.PostAsJsonAsync($"/api/v1/me/assessment-attempts/{att2Id}/finalize", new
        {
            answers = new Dictionary<string, List<string>> { [msQId] = new() { "B", "A" } }
        });
        fin2Resp.EnsureSuccessStatusCode();
        var fin2 = await fin2Resp.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.Equal(3.0, fin2.GetProperty("scoreRaw").GetDouble());
        Assert.Equal("passed", fin2.GetProperty("successStatus").GetString());

        // P05-002 extended: null SubjectId rejected at compose; unpublishing composed question blocks assessment publish & attempt finalization
        var noSubjQ = await (await reviewer.PostAsJsonAsync("/api/v1/content/questions", new
        {
            prompt = $"No Subject Q {key}",
            options = new[] { "A", "B" },
            correctAnswer = "A"
        })).Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        var noSubjQId = noSubjQ.GetProperty("id").GetString()!;
        (await reviewer.PostAsync($"/api/v1/content/questions/{noSubjQId}/submit-review", null)).EnsureSuccessStatusCode();
        (await otherUser.PostAsync($"/api/v1/content/questions/{noSubjQId}/approve", null)).EnsureSuccessStatusCode();
        (await otherUser.PostAsync($"/api/v1/content/questions/{noSubjQId}/publish", null)).EnsureSuccessStatusCode();

        (await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/status", new { status = "draft" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/questions", new
        {
            items = new[] { new { questionId = noSubjQId, points = 1 } }
        })).StatusCode);

        // Re-pin updated msQId (now v2) before re-publishing assessId
        (await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/questions", new
        {
            items = new[] { new { questionId = msQId, points = 3 } }
        })).EnsureSuccessStatusCode();

        // Start att3 on assessId (currently composed with published msQId), then unpublish msQId
        {
            var pubAssessResp = await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/status", new { status = "published" });
            if (!pubAssessResp.IsSuccessStatusCode)
            {
                var errBody = await pubAssessResp.Content.ReadAsStringAsync();
                throw new Exception($"Publish assessment failed ({pubAssessResp.StatusCode}): {errBody}");
            }
        }
        var att3 = await (await student.PostAsJsonAsync("/api/v1/me/assessment-attempts", new
        {
            assessmentId = assessId,
            lessonId,
            completionStatus = "incomplete"
        })).Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        var att3Id = att3.GetProperty("id").GetString()!;

        (await otherUser.PostAsync($"/api/v1/content/questions/{msQId}/unpublish", null)).EnsureSuccessStatusCode();

        // Publishing assessment with withdrawn/unpublished question fails (409 Conflict)
        var pubWithdrawn = await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/status", new { status = "published" });
        Assert.Equal(HttpStatusCode.Conflict, pubWithdrawn.StatusCode);

        // Finalizing attempt with withdrawn/unpublished question fails closed (409)
        var finWithdrawn = await student.PostAsJsonAsync($"/api/v1/me/assessment-attempts/{att3Id}/finalize", new
        {
            answers = new Dictionary<string, List<string>> { [msQId] = new() { "A", "B" } }
        });
        Assert.Equal(HttpStatusCode.Conflict, finWithdrawn.StatusCode);

        // Starting a new attempt after question withdrawal/unpublish also fails closed (409)
        var startWithdrawn = await student.PostAsJsonAsync("/api/v1/me/assessment-attempts", new
        {
            assessmentId = assessId,
            lessonId,
            subjectId = subjId,
            completionStatus = "incomplete"
        });
        Assert.Equal(HttpStatusCode.Conflict, startWithdrawn.StatusCode);

        // R1: Fail-closed attempt start checks (404 missing, 409 unpublished/empty, 400 LessonId/SubjectId mismatch) with 0 SQL side effects
        var attemptsBeforeR1 = await db.AssessmentAttempts.AsNoTracking().CountAsync();

        var missingAssessStart = await student.PostAsJsonAsync("/api/v1/me/assessment-attempts", new
        {
            assessmentId = $"asm_missing_{key}",
            lessonId,
            subjectId = subjId,
            completionStatus = "incomplete"
        });
        Assert.Equal(HttpStatusCode.NotFound, missingAssessStart.StatusCode);

        // Create a second lesson with a draft assessment & 0 questions
        var les2 = await (await admin.PostAsJsonAsync("/api/v1/content/lessons", new
        {
            chapterId = chId,
            code = $"LP5B_{key}",
            title = $"Bài học P05B {key}",
            slug = $"bai-p05b-{key.ToLowerInvariant()}",
            introduction = "Mở đầu P05B.",
            definitions = new[] { new { term = "Định nghĩa B", content = "Nội dung B" } },
            sourceName = "SGK Lý",
            sourceLicense = "Internal-Approved"
        })).Content.ReadFromJsonAsync<JsonElement>();
        var lesson2Id = les2.GetProperty("id").GetString()!;
        var les2Sub = await (await admin.PostAsJsonAsync($"/api/v1/content/lessons/{lesson2Id}/submit-review", new { rowVersion = les2.GetProperty("rowVersion").GetString() })).Content.ReadFromJsonAsync<JsonElement>();
        var les2App = await (await reviewer.PostAsJsonAsync($"/api/v1/content/lessons/{lesson2Id}/approve", new { rowVersion = les2Sub.GetProperty("rowVersion").GetString() })).Content.ReadFromJsonAsync<JsonElement>();
        (await reviewer.PostAsJsonAsync($"/api/v1/content/lessons/{lesson2Id}/publish", new { rowVersion = les2App.GetProperty("rowVersion").GetString() })).EnsureSuccessStatusCode();

        var emptyAssess = await (await admin.PostAsJsonAsync("/api/v1/content/assessments", new
        {
            lessonId = lesson2Id,
            title = $"Kiểm tra Rỗng {key}",
            passScore = 60,
            durationMinutes = 10
        })).Content.ReadFromJsonAsync<JsonElement>();
        var emptyAssessId = emptyAssess.GetProperty("id").GetString()!;

        // Draft assessment -> 409 Conflict
        var draftStart = await student.PostAsJsonAsync("/api/v1/me/assessment-attempts", new
        {
            assessmentId = emptyAssessId,
            lessonId = lesson2Id,
            subjectId = subjId
        });
        Assert.Equal(HttpStatusCode.Conflict, draftStart.StatusCode);

        // Publish empty assessment (0 questions) -> fails with 409 Conflict; starting attempt still returns 409 Conflict
        var pubEmptyResp = await admin.PutAsJsonAsync($"/api/v1/content/assessments/{emptyAssessId}/status", new { status = "published" });
        Assert.Equal(HttpStatusCode.Conflict, pubEmptyResp.StatusCode);
        var emptyStart = await student.PostAsJsonAsync("/api/v1/me/assessment-attempts", new
        {
            assessmentId = emptyAssessId,
            lessonId = lesson2Id,
            subjectId = subjId
        });
        Assert.Equal(HttpStatusCode.Conflict, emptyStart.StatusCode);

        // Re-compose valid published question on assessId and publish assessId
        var qLatest = await (await reviewer.GetAsync($"/api/v1/content/questions/{qId}")).Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.Equal("published", qLatest.GetProperty("status").GetString());
        (await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/status", new { status = "draft" })).EnsureSuccessStatusCode();
        (await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/questions", new
        {
            items = new[] { new { questionId = qId, points = 2 } }
        })).EnsureSuccessStatusCode();
        {
            var pubAssessResp = await admin.PutAsJsonAsync($"/api/v1/content/assessments/{assessId}/status", new { status = "published" });
            if (!pubAssessResp.IsSuccessStatusCode)
            {
                var errBody = await pubAssessResp.Content.ReadAsStringAsync();
                throw new Exception($"Publish assessment failed ({pubAssessResp.StatusCode}): {errBody}");
            }
        }

        // LessonId mismatch -> 400 BadRequest
        var badLessonStart = await student.PostAsJsonAsync("/api/v1/me/assessment-attempts", new
        {
            assessmentId = assessId,
            lessonId = lesson2Id,
            subjectId = subjId
        });
        Assert.Equal(HttpStatusCode.BadRequest, badLessonStart.StatusCode);

        // SubjectId mismatch -> 400 BadRequest
        var badSubjectStart = await student.PostAsJsonAsync("/api/v1/me/assessment-attempts", new
        {
            assessmentId = assessId,
            lessonId,
            subjectId = "sub_wrong_999"
        });
        Assert.Equal(HttpStatusCode.BadRequest, badSubjectStart.StatusCode);

        var attemptsAfterR1 = await db.AssessmentAttempts.AsNoTracking().CountAsync();
        Assert.Equal(attemptsBeforeR1, attemptsAfterR1);

        // Client-supplied score/completionStatus on POST is ignored; PUT cannot bypass finalize
        var spoofStart = await student.PostAsJsonAsync("/api/v1/me/assessment-attempts", new
        {
            assessmentId = assessId,
            completionStatus = "completed",
            successStatus = "passed",
            scoreRaw = 999.0
        });
        Assert.Equal(HttpStatusCode.Created, spoofStart.StatusCode);
        var spoofDto = await spoofStart.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.Equal("incomplete", spoofDto.GetProperty("completionStatus").GetString());
        Assert.False(spoofDto.GetProperty("isFinalized").GetBoolean());
        Assert.Equal(lessonId, spoofDto.GetProperty("lessonId").GetString());

        var bypassPut = await student.PutAsJsonAsync($"/api/v1/me/assessment-attempts/{spoofDto.GetProperty("id").GetString()}", new
        {
            completionStatus = "completed",
            scoreRaw = 999.0
        });
        Assert.Equal(HttpStatusCode.Conflict, bypassPut.StatusCode);

        var mappedAttemptId = spoofDto.GetProperty("id").GetString()!;

        // Changing AssessmentId of an existing mapped attempt -> 409 Conflict
        var changeAssessPut = await student.PutAsJsonAsync($"/api/v1/me/assessment-attempts/{mappedAttemptId}", new
        {
            assessmentId = emptyAssessId
        });
        Assert.Equal(HttpStatusCode.Conflict, changeAssessPut.StatusCode);

        // Unmapped practice attempt cannot be converted to mapped attempt via PUT/PATCH
        var unmappedCreate = await student.PostAsJsonAsync("/api/v1/me/assessment-attempts", new
        {
            lessonId,
            subjectId = subjId,
            completionStatus = "incomplete",
            progressMeasure = 0.5
        });
        Assert.Equal(HttpStatusCode.Created, unmappedCreate.StatusCode);
        var unmappedDto = await unmappedCreate.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        var unmappedId = unmappedDto.GetProperty("id").GetString()!;

        var unmappedSpoofPut = await student.PutAsJsonAsync($"/api/v1/me/assessment-attempts/{unmappedId}", new
        {
            assessmentId = assessId,
            completionStatus = "completed",
            successStatus = "passed",
            scoreRaw = 100.0,
            scoreScaled = 1.0
        });
        Assert.Equal(HttpStatusCode.Conflict, unmappedSpoofPut.StatusCode);

        var unmappedAfterSpoof = await (await student.GetAsync($"/api/v1/me/assessment-attempts/{unmappedId}")).Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.True(
            !unmappedAfterSpoof.TryGetProperty("assessmentId", out var aIdProp) ||
            aIdProp.ValueKind == JsonValueKind.Null ||
            (aIdProp.ValueKind == JsonValueKind.String && string.IsNullOrEmpty(aIdProp.GetString())),
            $"Unmapped attempt must remain unmapped after rejected spoof PUT, got '{(aIdProp.ValueKind == JsonValueKind.String ? aIdProp.GetString() : aIdProp.ToString())}'.");
        Assert.Equal("incomplete", unmappedAfterSpoof.GetProperty("completionStatus").GetString());
        Assert.False(unmappedAfterSpoof.GetProperty("isFinalized").GetBoolean());

        // Valid unmapped practice completion still works
        var validUnmappedComplete = await student.PutAsJsonAsync($"/api/v1/me/assessment-attempts/{unmappedId}", new
        {
            completionStatus = "completed",
            progressMeasure = 1.0,
            scoreRaw = 8.0,
            scoreMax = 10.0,
            scoreScaled = 0.8
        });
        Assert.Equal(HttpStatusCode.OK, validUnmappedComplete.StatusCode);

        // Other student cannot update or finalize another student's attempt -> 403 Forbidden
        var otherUpdate = await otherUser.PutAsJsonAsync($"/api/v1/me/assessment-attempts/{mappedAttemptId}", new
        {
            progressMeasure = 0.2
        });
        Assert.Equal(HttpStatusCode.Forbidden, otherUpdate.StatusCode);

        var otherFinalize = await otherUser.PostAsJsonAsync($"/api/v1/me/assessment-attempts/{mappedAttemptId}/finalize", new
        {
            answers = new Dictionary<string, string[]>(),
            sessionTimeMs = 1000
        });
        Assert.Equal(HttpStatusCode.Forbidden, otherFinalize.StatusCode);

        // Non-existent assessmentId on POST -> 404 NotFound
        var nonExistentAssessStart = await student.PostAsJsonAsync("/api/v1/me/assessment-attempts", new
        {
            assessmentId = "assess_does_not_exist_999"
        });
        Assert.Equal(HttpStatusCode.NotFound, nonExistentAssessStart.StatusCode);

        // A learner can finalize without having saved lesson progress first.
        var learnerId = beforeProgress.GetProperty("userId").GetString()!;
        var previousProgress = await db.LessonProgresses.SingleAsync(p => p.UserId == learnerId && p.LessonId == lessonId);
        db.LessonProgresses.Remove(previousProgress);
        await db.SaveChangesAsync();

        // Valid server-side finalize succeeds, grades accurately, and blocks duplicate finalize/PUT
        var validFinalize = await student.PostAsJsonAsync($"/api/v1/me/assessment-attempts/{mappedAttemptId}/finalize", new
        {
            answers = new Dictionary<string, string[]> { [qId] = new[] { "20 m/s" } },
            sessionTimeMs = 5000
        });
        Assert.Equal(HttpStatusCode.OK, validFinalize.StatusCode);
        var finalizedDto = await validFinalize.Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.True(finalizedDto.GetProperty("isFinalized").GetBoolean());
        Assert.Equal("completed", finalizedDto.GetProperty("completionStatus").GetString());
        Assert.Equal(2.0, finalizedDto.GetProperty("scoreRaw").GetDouble());
        var createdProgress = await (await student.GetAsync($"/api/v1/me/lesson-progress/{lessonId}")).Content.ReadFromJsonAsync<JsonElement>(JsonOpts);
        Assert.Equal(0, createdProgress.GetProperty("contentProgress").GetInt32());
        Assert.Equal(50, createdProgress.GetProperty("overallProgress").GetInt32());
        Assert.Equal(mappedAttemptId, createdProgress.GetProperty("assessmentAttemptId").GetString());

        var duplicateFinalize = await student.PostAsJsonAsync($"/api/v1/me/assessment-attempts/{mappedAttemptId}/finalize", new
        {
            answers = new Dictionary<string, string[]> { [qId] = new[] { "A" } },
            sessionTimeMs = 6000
        });
        Assert.Equal(HttpStatusCode.Conflict, duplicateFinalize.StatusCode);

        var postFinalizePut = await student.PutAsJsonAsync($"/api/v1/me/assessment-attempts/{mappedAttemptId}", new
        {
            scoreRaw = 0.0
        });
        Assert.Equal(HttpStatusCode.Conflict, postFinalizePut.StatusCode);
    }
}
