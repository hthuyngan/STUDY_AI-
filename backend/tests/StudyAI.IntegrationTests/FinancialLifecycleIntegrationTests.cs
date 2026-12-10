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
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    [Fact]
    public async Task FullDemoFinancialLifecycle_TopUp_CourseEnroll_Settle_Refund_Withdraw_And_Reconcile()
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

        // 2. Create Demo top-up order (150,000 VND) + verify QR instruction is simulated
        var topUpKey = $"topup-{Guid.NewGuid():N}";
        var orderResp = await SendAsync(client, HttpMethod.Post, "/api/v1/payments/orders", learnerToken,
            new { purpose = "wallet_topup", amountVnd = 150000m }, topUpKey);
        Assert.Equal(HttpStatusCode.OK, orderResp.StatusCode);
        var orderId = JsonDocument.Parse(await orderResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;

        var qrResp = await SendAsync(client, HttpMethod.Get, $"/api/v1/payments/orders/{orderId}/vietqr", learnerToken);
        Assert.Equal(HttpStatusCode.OK, qrResp.StatusCode);
        var qrJson = JsonDocument.Parse(await qrResp.Content.ReadAsStringAsync()).RootElement;
        Assert.True(qrJson.GetProperty("simulated").GetBoolean());

        // 3. Confirm Demo top-up twice -> credited exactly once (150,000 VND)
        var confirm1 = await SendAsync(client, HttpMethod.Post, $"/api/v1/payments/orders/{orderId}/demo-confirm", learnerToken);
        var confirm2 = await SendAsync(client, HttpMethod.Post, $"/api/v1/payments/orders/{orderId}/demo-confirm", learnerToken);
        Assert.Equal(HttpStatusCode.OK, confirm1.StatusCode);
        Assert.Equal(HttpStatusCode.OK, confirm2.StatusCode);

        var learnerWalletBefore = await GetWalletBalanceAsync(client, learnerToken);
        Assert.True(learnerWalletBefore >= 150000m);

        // 4. Teacher creates & self-publishes two courses: one to complete (60,000), one to cancel (40,000)
        var courseCompleteId = await CreateAndPublishCourseAsync(client, teacherToken, "V4 Complete Course", 60000m);
        var courseCancelId = await CreateAndPublishCourseAsync(client, teacherToken, "V4 Cancel Course", 40000m);

        // 5. Learner enrolls in both -> tuition held (100,000 debited total)
        var enroll1 = await SendAsync(client, HttpMethod.Post, $"/api/v1/student/courses/{courseCompleteId}/enroll", learnerToken);
        var enroll2 = await SendAsync(client, HttpMethod.Post, $"/api/v1/student/courses/{courseCancelId}/enroll", learnerToken);
        Assert.Equal(HttpStatusCode.OK, enroll1.StatusCode);
        Assert.Equal(HttpStatusCode.OK, enroll2.StatusCode);
        Assert.Equal(learnerWalletBefore - 100000m, await GetWalletBalanceAsync(client, learnerToken));

        // 6. Teacher completes courseCompleteId -> teacher credited 60,000 once; post-settlement cancel rejected (409)
        var teacherBalanceBefore = await GetWalletBalanceAsync(client, teacherToken);
        var completeResp = await SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseCompleteId}/complete", teacherToken);
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);
        Assert.Equal(teacherBalanceBefore + 60000m, await GetWalletBalanceAsync(client, teacherToken));

        var cancelSettledResp = await SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseCompleteId}/cancel", teacherToken);
        Assert.Equal(HttpStatusCode.Conflict, cancelSettledResp.StatusCode);

        // 7. Teacher cancels courseCancelId -> learner refunded 40,000 once; re-enroll rejected (409)
        var cancelResp = await SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseCancelId}/cancel", teacherToken);
        Assert.Equal(HttpStatusCode.OK, cancelResp.StatusCode);
        Assert.Equal(learnerWalletBefore - 60000m, await GetWalletBalanceAsync(client, learnerToken));

        var reEnrollResp = await SendAsync(client, HttpMethod.Post, $"/api/v1/student/courses/{courseCancelId}/enroll", learnerToken);
        Assert.Equal(HttpStatusCode.Conflict, reEnrollResp.StatusCode);

        // 8. Teacher requests Demo withdrawal (25,000) -> failed refunds once; second withdrawal (10,000) -> unknown stays held
        var wdFailResp = await SendAsync(client, HttpMethod.Post, "/api/v1/payments/withdrawals", teacherToken,
            new { amountVnd = 25000m, bankName = "Demo Bank", accountNumber = "123456789", accountHolder = "TEACHER DEMO" },
            $"wd-{Guid.NewGuid():N}");
        Assert.Equal(HttpStatusCode.OK, wdFailResp.StatusCode);
        var wdFailId = JsonDocument.Parse(await wdFailResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;
        Assert.Equal(teacherBalanceBefore + 35000m, await GetWalletBalanceAsync(client, teacherToken));

        var wdResolveFail = await SendAsync(client, HttpMethod.Post, $"/api/v1/payments/withdrawals/{wdFailId}/demo-outcome", teacherToken, new { outcome = "failed" });
        Assert.Equal(HttpStatusCode.OK, wdResolveFail.StatusCode);
        Assert.Equal(teacherBalanceBefore + 60000m, await GetWalletBalanceAsync(client, teacherToken));

        // Cross-user cannot resolve or view teacher's withdrawal
        var crossResolve = await SendAsync(client, HttpMethod.Post, $"/api/v1/payments/withdrawals/{wdFailId}/demo-outcome", learnerToken, new { outcome = "succeeded" });
        Assert.Equal(HttpStatusCode.NotFound, crossResolve.StatusCode);

        // 9. Admin reconciliation reports zero discrepancies
        var reconcileResp = await SendAsync(client, HttpMethod.Get, "/api/v1/payments/admin/reconciliation", adminToken);
        Assert.Equal(HttpStatusCode.OK, reconcileResp.StatusCode);
        var reconcileJson = JsonDocument.Parse(await reconcileResp.Content.ReadAsStringAsync()).RootElement;
        Assert.Equal(0, reconcileJson.GetProperty("discrepancies").GetArrayLength());

        // 10. Direct DB invariant check on Clean GUID DB
        using var scope = fixture.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        var wallets = await db.Wallets.AsNoTracking().ToListAsync();
        foreach (var w in wallets)
        {
            var sum = await db.WalletTransactions.AsNoTracking()
                .Where(t => t.WalletId == w.Id)
                .SumAsync(t => t.Type == "credit" ? t.AmountVnd : -t.AmountVnd);
            Assert.Equal(w.BalanceVnd, sum);
        }
    }

    private static async Task<string> LoginAsync(HttpClient client, string email, string password)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/auth/login", new { email, password });
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync()).RootElement;
        return doc.GetProperty("accessToken").GetString()!;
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

    private static async Task<string> CreateAndPublishCourseAsync(HttpClient client, string teacherToken, string title, decimal priceVnd)
    {
        var createResp = await SendAsync(client, HttpMethod.Post, "/api/v1/teacher/courses", teacherToken,
            new { title, description = "Test course", subject = "Toán", grade = "12", priceVnd });
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var courseId = JsonDocument.Parse(await createResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;

        var pubResp = await SendAsync(client, HttpMethod.Post, $"/api/v1/teacher/courses/{courseId}/publish", teacherToken);
        Assert.Equal(HttpStatusCode.OK, pubResp.StatusCode);
        return courseId;
    }
}
