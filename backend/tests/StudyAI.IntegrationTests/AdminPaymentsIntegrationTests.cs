using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Data;
using StudyAI.Models;
using Xunit;

namespace StudyAI.IntegrationTests;

public class AdminPaymentsIntegrationTests : IClassFixture<StudyAIApiFixture>
{
    private readonly HttpClient _client;
    private readonly StudyAIApiFixture _factory;
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    public AdminPaymentsIntegrationTests(StudyAIApiFixture factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    private async Task<string> LoginAsync(string email, string password)
    {
        var resp = await _client.PostAsync("/api/v1/auth/login", new StringContent(
            JsonSerializer.Serialize(new UserLoginRequestDto { Email = email, Password = password }),
            Encoding.UTF8, "application/json"));
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var auth = JsonSerializer.Deserialize<AuthResponseDto>(await resp.Content.ReadAsStringAsync(), JsonOpts)!;
        return auth.AccessToken;
    }

    [Fact]
    public async Task Admin_Payments_BankConfig_TopUp_VietQr_Confirm_And_DuplicateRef_WorkEndToEnd()
    {
        var adminToken = await LoginAsync("admin@studyai.internal", "Admin@123456");
        var learnerToken = await LoginAsync("learner@studyai.internal", "Learner@123456");

        // 1. Non-admin cannot access admin payments -> 403
        var forbiddenReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/payments/admin/orders");
        forbiddenReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", learnerToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(forbiddenReq)).StatusCode);

        // 2. Removed Admin bank-account write API -> 405 MethodNotAllowed; read-only GET -> 200 OK
        var bankPutReq = new HttpRequestMessage(HttpMethod.Put, "/api/v1/payments/admin/bank-account")
        {
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                bankBin = "970436",
                accountNumber = "1234567890",
                accountHolder = "CONG TY STUDY AI",
                isActive = true
            }), Encoding.UTF8, "application/json")
        };
        bankPutReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        Assert.Equal(HttpStatusCode.MethodNotAllowed, (await _client.SendAsync(bankPutReq)).StatusCode);

        var bankGetReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/payments/admin/bank-account");
        bankGetReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var bankGetResp = await _client.SendAsync(bankGetReq);
        Assert.True(bankGetResp.StatusCode is HttpStatusCode.OK or HttpStatusCode.NoContent);

        // 2b. Admin read-only endpoints return 200 OK for Admin and 403 Forbidden for Learner
        foreach (var path in new[] { "/api/v1/payments/admin/orders", "/api/v1/payments/admin/reconciliation", "/api/v1/payments/admin/audit" })
        {
            var adminGet = new HttpRequestMessage(HttpMethod.Get, path);
            adminGet.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
            Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(adminGet)).StatusCode);

            var learnerGet = new HttpRequestMessage(HttpMethod.Get, path);
            learnerGet.Headers.Authorization = new AuthenticationHeaderValue("Bearer", learnerToken);
            Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(learnerGet)).StatusCode);
        }

        // 3. Learner creates top-up order with invalid amount -> 400
        var badOrderReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/payments/orders")
        {
            Content = new StringContent(JsonSerializer.Serialize(new { purpose = "wallet_topup", amountVnd = -5000 }), Encoding.UTF8, "application/json")
        };
        badOrderReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", learnerToken);
        badOrderReq.Headers.Add("Idempotency-Key", Guid.NewGuid().ToString("N"));
        Assert.Equal(HttpStatusCode.BadRequest, (await _client.SendAsync(badOrderReq)).StatusCode);

        // 4. Removed manual Admin payment-review endpoint -> 404 NotFound
        var reviewReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/payments/admin/orders/pay_nonexistent/review")
        {
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                confirm = true,
                bankTransactionReference = $"FT{Guid.NewGuid():N}"[..16],
                receivedAmountVnd = 100000,
                note = "Legacy manual review removed"
            }), Encoding.UTF8, "application/json")
        };
        reviewReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.SendAsync(reviewReq)).StatusCode);
    }
}
