using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Data;
using StudyAI.Features.Payments;
using StudyAI.Models;

namespace StudyAI.IntegrationTests;

public sealed class FinancialLifecycleIntegrationTests(StudyAIApiFixture fixture) : IClassFixture<StudyAIApiFixture>
{
    [Fact]
    public async Task FullDemoFinancialLifecycle_UnifiedCourse_ContentManagerApproval_SePayWebhook_And_Reconcile()
    {

        var client = fixture.CreateClient();
        var learnerToken = await LoginAsync(client, "learner@studyai.internal", "Learner@123456");
        var contentToken = await LoginAsync(client, "content@studyai.internal", "Content@123456");
        var adminToken = await LoginAsync(client, "admin@studyai.internal", "Admin@123456");
        var teacherEmail = $"teacher_{Guid.NewGuid():N}@studyai.internal";
        var createTeacher = await SendAsync(client, HttpMethod.Post, "/api/v1/admin/users", adminToken,
            new { email = teacherEmail, password = "Teacher@123456", displayName = "V4 Teacher", role = "teacher" });
        Assert.True(createTeacher.IsSuccessStatusCode, $"Create teacher failed: {createTeacher.StatusCode}");
        var teacherToken = await LoginAsync(client, teacherEmail, "Teacher@123456");

        // 0. Class-code join bypass is retired (410 Gone)
        var joinResp = await SendAsync(client, HttpMethod.Post, "/api/v1/learner/workspace/classrooms/join", learnerToken, new { code = "ANY" });
        Assert.Equal(HttpStatusCode.Gone, joinResp.StatusCode);

        // 1. Payment mode is demo on Testing Clean GUID DB
        var modeResp = await SendAsync(client, HttpMethod.Get, "/api/v1/payments/mode", learnerToken);
        Assert.Equal(HttpStatusCode.OK, modeResp.StatusCode);
        var modeJson = JsonDocument.Parse(await modeResp.Content.ReadAsStringAsync()).RootElement;
        Assert.Equal("demo", modeJson.GetProperty("mode").GetString());
        Assert.True(modeJson.GetProperty("withdrawalsEnabled").GetBoolean());
        Assert.False(modeJson.GetProperty("livePayoutEnabled").GetBoolean());

        // 2. Student Demo top-up (300,000 VND) with exact before/after balance check
        var learnerStartBalance = await GetWalletBalanceAsync(client, learnerToken);
        var learnerOrderResp = await SendAsync(client, HttpMethod.Post, "/api/v1/payments/orders", learnerToken,
            new { purpose = "wallet_topup", amountVnd = 300000m }, $"topup-s-{Guid.NewGuid():N}");
        Assert.Equal(HttpStatusCode.OK, learnerOrderResp.StatusCode);
        var learnerOrderId = JsonDocument.Parse(await learnerOrderResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;

        var confirm1 = await SendAsync(client, HttpMethod.Post, $"/api/v1/payments/orders/{learnerOrderId}/demo-confirm", learnerToken);
        var confirm2 = await SendAsync(client, HttpMethod.Post, $"/api/v1/payments/orders/{learnerOrderId}/demo-confirm", learnerToken);
        Assert.Equal(HttpStatusCode.OK, confirm1.StatusCode);
        Assert.Equal(HttpStatusCode.OK, confirm2.StatusCode);
        var learnerAfterTopUp = await GetWalletBalanceAsync(client, learnerToken);
        Assert.Equal(learnerStartBalance + 300000m, learnerAfterTopUp);

        // 2b. SePay webhook service test: valid incoming credit, duplicate ignored, mismatch & expired rejected
        using (var sePayScope = fixture.Services.CreateScope())
        {
            var db = sePayScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var fin = sePayScope.ServiceProvider.GetRequiredService<FinancialService>();
            var learnerId = (await db.Users.AsNoTracking().SingleAsync(u => u.Email == "learner@studyai.internal")).Id;
            var liveRef = $"SEVQRST{Guid.NewGuid():N}"[..23].ToUpperInvariant();
            var liveOrder = new PaymentOrder
            {
                Id = $"pay_{Guid.NewGuid():N}", UserId = learnerId, Purpose = "wallet_topup", AmountVnd = 50000m,
                IdempotencyKey = $"sepay-{Guid.NewGuid():N}", TransferReference = liveRef, Status = "pending_payment",
                ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(30), CreatedAt = DateTimeOffset.UtcNow,
                BankBinSnapshot = "970415", AccountNumberSnapshot = "123456", AccountHolderSnapshot = "AITUTOR"
            };
            db.PaymentOrders.Add(liveOrder);
            await db.SaveChangesAsync();

            var wrongAccount = await fin.ProcessSePayWebhookAsync(
                new SePayWebhookPayload(9000, "VCB", "2026-12-13", "999999", null, liveRef, liveRef, "in", 50000m, 50000m, "FT9000", null),
                "123456", default);
            Assert.Equal("account_mismatch", wrongAccount.Outcome);
            (await db.PaymentOrders.SingleAsync(x => x.Id == liveOrder.Id)).AccountNumberSnapshot = "999999";
            await db.SaveChangesAsync();
            var wrongOrderAccount = await fin.ProcessSePayWebhookAsync(
                new SePayWebhookPayload(9010, "VCB", "2026-12-13", "123456", null, liveRef, liveRef, "in", 50000m, 50000m, "FT9010", null),
                "123456", default);
            Assert.Equal("order_account_mismatch", wrongOrderAccount.Outcome);
            Assert.Equal(learnerAfterTopUp, await GetWalletBalanceAsync(client, learnerToken));
            (await db.PaymentOrders.SingleAsync(x => x.Id == liveOrder.Id)).AccountNumberSnapshot = "123456";
            await db.SaveChangesAsync();

            var mismatch = await fin.ProcessSePayWebhookAsync(
                new SePayWebhookPayload(9001, "VCB", "2026-12-13", "123456", null, liveRef, liveRef, "in", 10000m, 10000m, "FT9001", null),
                "123456", default);
            Assert.Equal("amount_mismatch", mismatch.Outcome);
            Assert.Equal(learnerAfterTopUp, await GetWalletBalanceAsync(client, learnerToken));

            var settled = await fin.ProcessSePayWebhookAsync(
                new SePayWebhookPayload(9002, "VCB", "2026-12-13", "123456", null, liveRef[5..], liveRef, "in", 50000m, 60000m, "FT9002", null),
                "123456", default);
            Assert.Equal("confirmed", settled.Outcome);

            var dup = await fin.ProcessSePayWebhookAsync(
                new SePayWebhookPayload(9002, "VCB", "2026-12-13", "123456", null, liveRef, liveRef, "in", 50000m, 60000m, "FT9002", null),
                "123456", default);
            Assert.Equal("duplicate_ignored", dup.Outcome);

            learnerAfterTopUp += 50000m;
            Assert.Equal(learnerAfterTopUp, await GetWalletBalanceAsync(client, learnerToken));

            var v2Reference = $"SEVQRST{Guid.NewGuid():N}"[..23].ToUpperInvariant();
            var earlier = DateTimeOffset.UtcNow;
            var bankAccountId = Guid.NewGuid();
            db.PaymentOrders.Add(new PaymentOrder
            {
                Id = $"pay_{Guid.NewGuid():N}", UserId = learnerId, Purpose = "wallet_topup", AmountVnd = 17000m,
                IdempotencyKey = $"v2-{Guid.NewGuid():N}", TransferReference = v2Reference, Status = "expired",
                CreatedAt = earlier.AddHours(-2), ExpiresAt = earlier.AddHours(-1),
                BankBinSnapshot = "970415", AccountNumberSnapshot = "123456", AccountHolderSnapshot = "AITUTOR"
            });
            await db.SaveChangesAsync();
            var v2 = new SePayV2Transaction(Guid.NewGuid(), earlier.AddMinutes(-90).ToString("o"), "123456", "in", 17000m,
                v2Reference, "FT-V2", null, "VietinBank", bankAccountId);
            Assert.Equal("confirmed", (await fin.ProcessSePayV2Async(v2, bankAccountId, "123456", default)).Outcome);
            Assert.Equal("duplicate_ignored", (await fin.ProcessSePayV2Async(v2, bankAccountId, "123456", default)).Outcome);
            var webhookAfterV2 = new SePayWebhookPayload(9003, "VietinBank", "", "123456", null, null, v2Reference, "in", 17000m, 0, "FT-V2", null);
            Assert.Equal("already_confirmed", (await fin.ProcessSePayWebhookAsync(webhookAfterV2, "123456", default)).Outcome);
            learnerAfterTopUp += 17000m;
            Assert.Equal(learnerAfterTopUp, await GetWalletBalanceAsync(client, learnerToken));
        }

        // 3. Teacher creates unified courses (no Classroom!), submits for moderation, Admin gets 403, Content Manager approves
        var courseCompleteId = await CreateSubmitAndApproveCourseAsync(client, teacherToken, contentToken, adminToken, "V4 Unified Complete Course", 60000m, maxStudents: 10);
        var courseCancelId = await CreateSubmitAndApproveCourseAsync(client, teacherToken, contentToken, adminToken, "V4 Unified Cancel Course", 40000m, maxStudents: 10);

        // 4. Concurrent enrollment -> charged once (60,000), single enrollment, Student sees it in /api/v1/student/courses/enrolled
        var concurrentEnroll = await Task.WhenAll(
            SendAsync(client, HttpMethod.Post, $"/api/v1/student/courses/{courseCompleteId}/enroll", learnerToken),
            SendAsync(client, HttpMethod.Post, $"/api/v1/student/courses/{courseCompleteId}/enroll", learnerToken));
        Assert.All(concurrentEnroll, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(client, HttpMethod.Post, $"/api/v1/student/courses/{courseCancelId}/enroll", learnerToken)).StatusCode);

        var learnerAfterEnroll = await GetWalletBalanceAsync(client, learnerToken);
        Assert.Equal(learnerAfterTopUp - 100000m, learnerAfterEnroll);

        var enrolledResp = await SendAsync(client, HttpMethod.Get, "/api/v1/student/courses/enrolled", learnerToken);
        Assert.Equal(HttpStatusCode.OK, enrolledResp.StatusCode);
        var enrolledItems = JsonDocument.Parse(await enrolledResp.Content.ReadAsStringAsync()).RootElement.GetProperty("items");
        Assert.Contains(enrolledItems.EnumerateArray(), c => c.GetProperty("courseId").GetString() == courseCompleteId);

        // Exercise learning work on the same approved and paid course before settlement.
        using var materialForm = new MultipartFormDataContent();
        materialForm.Add(new StringContent(courseCompleteId), "courseId");
        materialForm.Add(new StringContent("Học liệu nghiệm thu"), "title");
        var materialBytes = System.Text.Encoding.UTF8.GetBytes("Nội dung học liệu kiểm thử");
        var materialFile = new ByteArrayContent(materialBytes);
        materialFile.Headers.ContentType = new MediaTypeHeaderValue("text/plain");
        materialForm.Add(materialFile, "file", "hoc-lieu.txt");
        using var materialRequest = new HttpRequestMessage(HttpMethod.Post, "/api/v1/teacher/workspace/materials/upload") { Content = materialForm };
        materialRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", teacherToken);
        var materialResponse = await client.SendAsync(materialRequest);
        Assert.Equal(HttpStatusCode.Created, materialResponse.StatusCode);
        var materialId = JsonDocument.Parse(await materialResponse.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;
        var downloadResponse = await SendAsync(client, HttpMethod.Get, $"/api/v1/learner/workspace/courses/{courseCompleteId}/materials/{materialId}/download", learnerToken);
        Assert.Equal(HttpStatusCode.OK, downloadResponse.StatusCode);
        Assert.Equal(materialBytes, await downloadResponse.Content.ReadAsByteArrayAsync());

        var assignmentResponse = await SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseCompleteId}/assignments", teacherToken,
            new { title = "Bài tập nghiệm thu", dueDate = DateTimeOffset.UtcNow.AddDays(1), maxScore = 10 });
        Assert.True(assignmentResponse.IsSuccessStatusCode, $"Create assignment failed: {assignmentResponse.StatusCode}");
        var assignmentId = JsonDocument.Parse(await assignmentResponse.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;
        var submitResponse = await SendAsync(client, HttpMethod.Post, $"/api/v1/assignments/{assignmentId}/submissions", learnerToken,
            new { content = "Bài làm nghiệm thu", saveAsDraft = false });
        Assert.True(submitResponse.IsSuccessStatusCode, $"Submit assignment failed: {submitResponse.StatusCode}");
        var submissionId = JsonDocument.Parse(await submitResponse.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;
        var gradeResponse = await SendAsync(client, HttpMethod.Post, $"/api/v1/assignments/{assignmentId}/submissions/{submissionId}/grade", teacherToken,
            new { score = 8, feedback = "Đã chấm" });
        Assert.True(gradeResponse.IsSuccessStatusCode, $"Grade assignment failed: {gradeResponse.StatusCode}");
        var mySubmission = await SendAsync(client, HttpMethod.Get, $"/api/v1/assignments/{assignmentId}/my-submission", learnerToken);
        Assert.Equal(HttpStatusCode.OK, mySubmission.StatusCode);
        Assert.Equal(8, JsonDocument.Parse(await mySubmission.Content.ReadAsStringAsync()).RootElement.GetProperty("score").GetDouble());
        Assert.Equal(learnerAfterEnroll, await GetWalletBalanceAsync(client, learnerToken));
        using (var learningScope = fixture.Services.CreateScope())
        {
            var learningDb = learningScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            Assert.Single(await learningDb.CourseEnrollments.AsNoTracking().Where(e => e.CourseId == courseCompleteId).ToListAsync());
            Assert.Equal("active", (await learningDb.CourseEnrollments.AsNoTracking().SingleAsync(e => e.CourseId == courseCompleteId)).Status);
        }

        // 5. Concurrent completion -> teacher credited 60,000 once
        var teacherStartBalance = await GetWalletBalanceAsync(client, teacherToken);
        var concurrentComplete = await Task.WhenAll(
            SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseCompleteId}/complete", teacherToken),
            SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseCompleteId}/complete", teacherToken));
        Assert.All(concurrentComplete, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        Assert.Equal(teacherStartBalance + 60000m, await GetWalletBalanceAsync(client, teacherToken));

        // 6. Concurrent cancellation -> learner refunded 40,000 once
        var concurrentCancel = await Task.WhenAll(
            SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseCancelId}/cancel", teacherToken),
            SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseCancelId}/cancel", teacherToken));
        Assert.All(concurrentCancel, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        Assert.Equal(learnerAfterEnroll + 40000m, await GetWalletBalanceAsync(client, learnerToken));

        // 7. Admin reconciliation + direct DB invariants on Clean GUID DB
        var reconcileResp = await SendAsync(client, HttpMethod.Get, "/api/v1/payments/admin/reconciliation", adminToken);
        Assert.Equal(HttpStatusCode.OK, reconcileResp.StatusCode);
        Assert.Equal(0, JsonDocument.Parse(await reconcileResp.Content.ReadAsStringAsync()).RootElement.GetProperty("discrepancies").GetArrayLength());

        using var scope = fixture.Services.CreateScope();
        var finalDb = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        var completeEnrollment = await finalDb.CourseEnrollments.AsNoTracking().SingleAsync(e => e.CourseId == courseCompleteId);
        var cancelledEnrollment = await finalDb.CourseEnrollments.AsNoTracking().SingleAsync(e => e.CourseId == courseCancelId);
        Assert.Equal("settled", completeEnrollment.Status);
        Assert.Equal("refunded", cancelledEnrollment.Status);
        Assert.Equal(60000m, completeEnrollment.TuitionVnd);
        Assert.Equal(40000m, cancelledEnrollment.TuitionVnd);
        Assert.Single(await finalDb.WalletTransactions.AsNoTracking().Where(t => t.UserId == completeEnrollment.TeacherId && t.Type == "credit" && t.AmountVnd == 60000m && t.Description == "Completed course tuition").ToListAsync());
        Assert.Single(await finalDb.WalletTransactions.AsNoTracking().Where(t => t.UserId == cancelledEnrollment.StudentId && t.Type == "credit" && t.AmountVnd == 40000m && t.Description == "Course cancelled before settlement").ToListAsync());
        foreach (var w in await finalDb.Wallets.AsNoTracking().ToListAsync())
        {
            var sum = await finalDb.WalletTransactions.AsNoTracking().Where(t => t.WalletId == w.Id).SumAsync(t => t.Type == "credit" ? t.AmountVnd : -t.AmountVnd);
            Assert.Equal(w.BalanceVnd, sum);
        }
    }

    private static async Task<string> LoginAsync(HttpClient client, string email, string password)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/auth/login", new { email, password });
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        return JsonDocument.Parse(await resp.Content.ReadAsStringAsync()).RootElement.GetProperty("accessToken").GetString()!;
    }

    private static async Task<HttpResponseMessage> SendAsync(HttpClient client, HttpMethod method, string path, string token, object? body = null, string? idempotencyKey = null)
    {
        var req = new HttpRequestMessage(method, path);
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (idempotencyKey != null) req.Headers.Add("Idempotency-Key", idempotencyKey);
        if (body != null) req.Content = JsonContent.Create(body);
        return await client.SendAsync(req);
    }

    private static async Task<decimal> GetWalletBalanceAsync(HttpClient client, string token)
    {
        var resp = await SendAsync(client, HttpMethod.Get, "/api/v1/wallet", token);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        return JsonDocument.Parse(await resp.Content.ReadAsStringAsync()).RootElement.GetProperty("balanceVnd").GetDecimal();
    }

    private static async Task<string> CreateSubmitAndApproveCourseAsync(HttpClient client, string teacherToken, string contentToken, string adminToken, string title, decimal priceVnd, int maxStudents)
    {
        var createResp = await SendAsync(client, HttpMethod.Post, "/api/v1/teacher/courses", teacherToken,
            new { title, description = "Unified course", subject = "Toán", grade = "12", priceVnd, maxStudents, learningObjectives = "Làm chủ Toán 12" });
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var courseId = JsonDocument.Parse(await createResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;

        // Teacher cannot self-publish
        Assert.Equal(HttpStatusCode.NotFound, (await SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseId}/publish", teacherToken)).StatusCode);

        // Teacher submits to Content Manager
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseId}/submit", teacherToken)).StatusCode);

        // Admin cannot approve courses anymore
        Assert.Equal(HttpStatusCode.Forbidden, (await SendAsync(client, HttpMethod.Post, $"/api/v1/content/courses/{courseId}/approve", adminToken)).StatusCode);

        // Content Manager approves
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(client, HttpMethod.Post, $"/api/v1/content/courses/{courseId}/approve", contentToken)).StatusCode);
        return courseId;
    }
}
