using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Data;
using StudyAI.Models;

namespace StudyAI.IntegrationTests;

public sealed class FinancialLifecycleIntegrationTests(StudyAIApiFixture fixture) : IClassFixture<StudyAIApiFixture>
{
    [Fact]
    public async Task FullDemoFinancialLifecycle_TopUp_Vip_CourseClassroomAccess_Concurrency_Settle_Refund_Withdraw_And_Reconcile()
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection");
        DatabaseSafetyGuard.EnsureSafeTestDatabase(connection, nameof(FinancialLifecycleIntegrationTests));

        var client = fixture.CreateClient();
        var learnerToken = await LoginAsync(client, "learner@studyai.internal", "Learner@123456");
        var adminToken = await LoginAsync(client, "admin@studyai.internal", "Admin@123456");
        var teacherEmail = $"teacher_{Guid.NewGuid():N}@studyai.internal";
        var createTeacher = await SendAsync(client, HttpMethod.Post, "/api/v1/admin/users", adminToken,
            new { email = teacherEmail, password = "Teacher@123456", displayName = "V4 Teacher", role = "teacher" });
        Assert.True(createTeacher.IsSuccessStatusCode, $"Create teacher failed: {createTeacher.StatusCode}");
        var teacherToken = await LoginAsync(client, teacherEmail, "Teacher@123456");

        // 1. Payment mode is demo on Testing Clean GUID DB
        var modeResp = await SendAsync(client, HttpMethod.Get, "/api/v1/payments/mode", learnerToken);
        Assert.Equal(HttpStatusCode.OK, modeResp.StatusCode);
        var modeJson = JsonDocument.Parse(await modeResp.Content.ReadAsStringAsync()).RootElement;
        Assert.Equal("demo", modeJson.GetProperty("mode").GetString());
        Assert.True(modeJson.GetProperty("withdrawalsEnabled").GetBoolean());
        Assert.False(modeJson.GetProperty("livePayoutEnabled").GetBoolean());
        Assert.False(modeJson.GetProperty("liveTopUpConfirmation").GetBoolean());

        // 2. Student Demo top-up (300,000 VND) with exact before/after balance check
        var learnerStartBalance = await GetWalletBalanceAsync(client, learnerToken);
        var learnerOrderResp = await SendAsync(client, HttpMethod.Post, "/api/v1/payments/orders", learnerToken,
            new { purpose = "wallet_topup", amountVnd = 300000m }, $"topup-s-{Guid.NewGuid():N}");
        Assert.Equal(HttpStatusCode.OK, learnerOrderResp.StatusCode);
        var learnerOrderId = JsonDocument.Parse(await learnerOrderResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;

        var qrResp = await SendAsync(client, HttpMethod.Get, $"/api/v1/payments/orders/{learnerOrderId}/vietqr", learnerToken);
        Assert.Equal(HttpStatusCode.OK, qrResp.StatusCode);
        Assert.True(JsonDocument.Parse(await qrResp.Content.ReadAsStringAsync()).RootElement.GetProperty("simulated").GetBoolean());

        var confirm1 = await SendAsync(client, HttpMethod.Post, $"/api/v1/payments/orders/{learnerOrderId}/demo-confirm", learnerToken);
        var confirm2 = await SendAsync(client, HttpMethod.Post, $"/api/v1/payments/orders/{learnerOrderId}/demo-confirm", learnerToken);
        Assert.Equal(HttpStatusCode.OK, confirm1.StatusCode);
        Assert.Equal(HttpStatusCode.OK, confirm2.StatusCode);
        var learnerAfterTopUp = await GetWalletBalanceAsync(client, learnerToken);
        Assert.Equal(learnerStartBalance + 300000m, learnerAfterTopUp);

        // 3. Teacher Demo top-up (50,000 VND) with exact before/after balance check
        var teacherStartBalance = await GetWalletBalanceAsync(client, teacherToken);
        var teacherOrderResp = await SendAsync(client, HttpMethod.Post, "/api/v1/payments/orders", teacherToken,
            new { purpose = "wallet_topup", amountVnd = 50000m }, $"topup-t-{Guid.NewGuid():N}");
        Assert.Equal(HttpStatusCode.OK, teacherOrderResp.StatusCode);
        var teacherOrderId = JsonDocument.Parse(await teacherOrderResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(client, HttpMethod.Post, $"/api/v1/payments/orders/{teacherOrderId}/demo-confirm", teacherToken)).StatusCode);
        var teacherAfterTopUp = await GetWalletBalanceAsync(client, teacherToken);
        Assert.Equal(teacherStartBalance + 50000m, teacherAfterTopUp);

        // 4. VIP wallet purchase + real entitlement check (Plus plan)
        var plansResp = await SendAsync(client, HttpMethod.Get, "/api/v1/subscriptions/plans", learnerToken);
        Assert.Equal(HttpStatusCode.OK, plansResp.StatusCode);
        var plansDoc = JsonDocument.Parse(await plansResp.Content.ReadAsStringAsync()).RootElement;
        var paidPlan = plansDoc.EnumerateArray().First(p => p.GetProperty("id").GetString() != "free" && p.GetProperty("priceVndMonthly").GetDecimal() > 0);
        var planId = paidPlan.GetProperty("id").GetString()!;
        var planPrice = paidPlan.GetProperty("priceVndMonthly").GetDecimal();
        var planLimit = paidPlan.GetProperty("dailyAiRequestLimit").GetInt32();

        var vipResp = await SendAsync(client, HttpMethod.Post, "/api/v1/subscriptions/purchases/wallet", learnerToken,
            new { planId }, $"vip-{Guid.NewGuid():N}");
        Assert.Equal(HttpStatusCode.OK, vipResp.StatusCode);
        var learnerAfterVip = await GetWalletBalanceAsync(client, learnerToken);
        Assert.Equal(learnerAfterTopUp - planPrice, learnerAfterVip);

        var meSubResp = await SendAsync(client, HttpMethod.Get, "/api/v1/subscriptions/me", learnerToken);
        Assert.Equal(HttpStatusCode.OK, meSubResp.StatusCode);
        var meSubJson = JsonDocument.Parse(await meSubResp.Content.ReadAsStringAsync()).RootElement;
        Assert.Equal(planId, meSubJson.GetProperty("plan").GetProperty("id").GetString());
        Assert.Equal(planLimit, meSubJson.GetProperty("plan").GetProperty("dailyAiRequestLimit").GetInt32());

        // 5. Teacher creates 2 classrooms, assignment, material, and 2 linked courses (60,000 to complete, 40,000 to cancel)
        var classCompleteId = await CreateClassroomAsync(client, teacherToken, "Lớp V4 Quyết Toán");
        var classCancelId = await CreateClassroomAsync(client, teacherToken, "Lớp V4 Hoàn Tiền");
        var assignResp = await SendAsync(client, HttpMethod.Post, $"/api/v1/classrooms/{classCompleteId}/assignments", teacherToken,
            new { title = "Bài tập V4", description = "Bài tập kiểm tra quyền truy cập", dueDate = DateTimeOffset.UtcNow.AddDays(3), maxScore = 10 });
        Assert.True(assignResp.IsSuccessStatusCode, $"Create assignment failed: {assignResp.StatusCode}");
        var matResp = await SendAsync(client, HttpMethod.Post, "/api/v1/teacher/workspace/materials", teacherToken,
            new { classroomId = classCompleteId, title = "Tài liệu V4", category = "lecture", fileName = "v4.pdf", mimeType = "application/pdf", fileSizeBytes = 1024, storagePathOrUrl = "https://example.com/v4.pdf" });
        Assert.True(matResp.IsSuccessStatusCode, $"Create material failed: {matResp.StatusCode}");

        var courseCompleteId = await CreateAndPublishCourseAsync(client, teacherToken, "V4 Complete Course", 60000m, classCompleteId);
        var courseCancelId = await CreateAndPublishCourseAsync(client, teacherToken, "V4 Cancel Course", 40000m, classCancelId);

        // 6. Concurrent enrollment in courseCompleteId -> charged once (60,000), single enrollment, classroom access granted
        var concurrentEnroll = await Task.WhenAll(
            SendAsync(client, HttpMethod.Post, $"/api/v1/student/courses/{courseCompleteId}/enroll", learnerToken),
            SendAsync(client, HttpMethod.Post, $"/api/v1/student/courses/{courseCompleteId}/enroll", learnerToken));
        Assert.All(concurrentEnroll, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(client, HttpMethod.Post, $"/api/v1/student/courses/{courseCancelId}/enroll", learnerToken)).StatusCode);

        var learnerAfterEnroll = await GetWalletBalanceAsync(client, learnerToken);
        Assert.Equal(learnerAfterVip - 100000m, learnerAfterEnroll);

        // Verify learner actually has access to linked classrooms, assignments, classroom-exams, and materials
        var learnerClasses = JsonDocument.Parse(await (await SendAsync(client, HttpMethod.Get, "/api/v1/classrooms", learnerToken)).Content.ReadAsStringAsync()).RootElement;
        Assert.Contains(learnerClasses.EnumerateArray(), c => c.GetProperty("id").GetString() == classCompleteId);
        Assert.Contains(learnerClasses.EnumerateArray(), c => c.GetProperty("id").GetString() == classCancelId);

        var learnerAssignments = JsonDocument.Parse(await (await SendAsync(client, HttpMethod.Get, "/api/v1/assignments", learnerToken)).Content.ReadAsStringAsync()).RootElement;
        Assert.Contains(learnerAssignments.EnumerateArray(), a => a.GetProperty("classroomId").GetString() == classCompleteId);

        var learnerExamsResp = await SendAsync(client, HttpMethod.Get, "/api/v1/learner/classroom-exams", learnerToken);
        Assert.Equal(HttpStatusCode.OK, learnerExamsResp.StatusCode);

        var learnerWorkspaceClassesResp = await SendAsync(client, HttpMethod.Get, "/api/v1/learner/workspace/classrooms", learnerToken);
        Assert.Equal(HttpStatusCode.OK, learnerWorkspaceClassesResp.StatusCode);
        var learnerWorkspaceClasses = JsonDocument.Parse(await learnerWorkspaceClassesResp.Content.ReadAsStringAsync()).RootElement;
        var enrolledCompleteClass = learnerWorkspaceClasses.EnumerateArray().First(c => c.GetProperty("id").GetString() == classCompleteId);
        Assert.Contains(enrolledCompleteClass.GetProperty("materials").EnumerateArray(), m => m.GetProperty("title").GetString() == "Tài liệu V4");

        // Verify held tuition sum matches active enrollments (100,000 VND)
        using (var heldScope = fixture.Services.CreateScope())
        {
            var dbHeld = heldScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var activeHeldSum = await dbHeld.CourseEnrollments.AsNoTracking()
                .Where(e => (e.CourseId == courseCompleteId || e.CourseId == courseCancelId) && e.Status == "active")
                .SumAsync(e => e.TuitionVnd);
            Assert.Equal(100000m, activeHeldSum);
        }

        // 7. Concurrent & repeated completion of courseCompleteId -> teacher credited 60,000 once
        var concurrentComplete = await Task.WhenAll(
            SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseCompleteId}/complete", teacherToken),
            SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseCompleteId}/complete", teacherToken));
        Assert.All(concurrentComplete, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseCompleteId}/complete", teacherToken)).StatusCode);

        var teacherAfterSettle = await GetWalletBalanceAsync(client, teacherToken);
        Assert.Equal(teacherAfterTopUp + 60000m, teacherAfterSettle);
        Assert.Equal(HttpStatusCode.Conflict, (await SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseCompleteId}/cancel", teacherToken)).StatusCode);

        // 8. Concurrent cancellation of courseCancelId -> learner refunded 40,000 once, classroom access revoked, enrollment history kept
        var concurrentCancel = await Task.WhenAll(
            SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseCancelId}/cancel", teacherToken),
            SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseCancelId}/cancel", teacherToken));
        Assert.All(concurrentCancel, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));

        var learnerAfterRefund = await GetWalletBalanceAsync(client, learnerToken);
        Assert.Equal(learnerAfterEnroll + 40000m, learnerAfterRefund);
        Assert.Equal(HttpStatusCode.Conflict, (await SendAsync(client, HttpMethod.Post, $"/api/v1/student/courses/{courseCancelId}/enroll", learnerToken)).StatusCode);

        var classesAfterCancel = JsonDocument.Parse(await (await SendAsync(client, HttpMethod.Get, "/api/v1/classrooms", learnerToken)).Content.ReadAsStringAsync()).RootElement;
        Assert.DoesNotContain(classesAfterCancel.EnumerateArray(), c => c.GetProperty("id").GetString() == classCancelId);

        // 9. Withdrawals: Teacher succeeded (20,000), Teacher repeat-failed (25,000 -> refunded once), Student unknown (15,000 -> held)
        var wdOk = await SendAsync(client, HttpMethod.Post, "/api/v1/payments/withdrawals", teacherToken,
            new { amountVnd = 20000m, bankName = "Demo Bank", accountNumber = "111222333", accountHolder = "TEACHER DEMO" }, $"wd-ok-{Guid.NewGuid():N}");
        Assert.Equal(HttpStatusCode.OK, wdOk.StatusCode);
        var wdOkId = JsonDocument.Parse(await wdOk.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(client, HttpMethod.Post, $"/api/v1/payments/withdrawals/{wdOkId}/demo-outcome", teacherToken, new { outcome = "succeeded" })).StatusCode);
        Assert.Equal(teacherAfterSettle - 20000m, await GetWalletBalanceAsync(client, teacherToken));

        var wdFail = await SendAsync(client, HttpMethod.Post, "/api/v1/payments/withdrawals", teacherToken,
            new { amountVnd = 25000m, bankName = "Demo Bank", accountNumber = "123456789", accountHolder = "TEACHER DEMO" }, $"wd-fail-{Guid.NewGuid():N}");
        Assert.Equal(HttpStatusCode.OK, wdFail.StatusCode);
        var wdFailId = JsonDocument.Parse(await wdFail.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(client, HttpMethod.Post, $"/api/v1/payments/withdrawals/{wdFailId}/demo-outcome", teacherToken, new { outcome = "failed" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(client, HttpMethod.Post, $"/api/v1/payments/withdrawals/{wdFailId}/demo-outcome", teacherToken, new { outcome = "failed" })).StatusCode);
        Assert.Equal(teacherAfterSettle - 20000m, await GetWalletBalanceAsync(client, teacherToken));

        var wdUnknown = await SendAsync(client, HttpMethod.Post, "/api/v1/payments/withdrawals", learnerToken,
            new { amountVnd = 15000m, bankName = "Demo Bank", accountNumber = "999888777", accountHolder = "STUDENT DEMO" }, $"wd-unk-{Guid.NewGuid():N}");
        Assert.Equal(HttpStatusCode.OK, wdUnknown.StatusCode);
        var wdUnknownId = JsonDocument.Parse(await wdUnknown.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(client, HttpMethod.Post, $"/api/v1/payments/withdrawals/{wdUnknownId}/demo-outcome", learnerToken, new { outcome = "unknown" })).StatusCode);
        Assert.Equal(learnerAfterRefund - 15000m, await GetWalletBalanceAsync(client, learnerToken));

        // 10. Admin reconciliation + direct DB invariants on Clean GUID DB
        var reconcileResp = await SendAsync(client, HttpMethod.Get, "/api/v1/payments/admin/reconciliation", adminToken);
        Assert.Equal(HttpStatusCode.OK, reconcileResp.StatusCode);
        Assert.Equal(0, JsonDocument.Parse(await reconcileResp.Content.ReadAsStringAsync()).RootElement.GetProperty("discrepancies").GetArrayLength());

        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        Assert.Equal(0m, await db.CourseEnrollments.AsNoTracking().Where(e => (e.CourseId == courseCompleteId || e.CourseId == courseCancelId) && e.Status == "active").SumAsync(e => e.TuitionVnd));
        Assert.Equal("refunded", (await db.CourseEnrollments.AsNoTracking().SingleAsync(e => e.CourseId == courseCancelId)).Status);
        foreach (var w in await db.Wallets.AsNoTracking().ToListAsync())
        {
            var sum = await db.WalletTransactions.AsNoTracking().Where(t => t.WalletId == w.Id).SumAsync(t => t.Type == "credit" ? t.AmountVnd : -t.AmountVnd);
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

    private static async Task<string> CreateClassroomAsync(HttpClient client, string teacherToken, string name)
    {
        var resp = await SendAsync(client, HttpMethod.Post, "/api/v1/classrooms", teacherToken,
            new { name, grade = "12", subject = "Toán học" });
        Assert.True(resp.IsSuccessStatusCode, $"Create classroom failed: {resp.StatusCode}");
        return JsonDocument.Parse(await resp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;
    }

    private static async Task<string> CreateAndPublishCourseAsync(HttpClient client, string teacherToken, string title, decimal priceVnd, string classroomId)
    {
        var createResp = await SendAsync(client, HttpMethod.Post, "/api/v1/teacher/courses", teacherToken,
            new { title, description = "Test course", subject = "Toán", grade = "12", priceVnd, classroomId });
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var courseId = JsonDocument.Parse(await createResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseId}/publish", teacherToken)).StatusCode);
        return courseId;
    }
}
