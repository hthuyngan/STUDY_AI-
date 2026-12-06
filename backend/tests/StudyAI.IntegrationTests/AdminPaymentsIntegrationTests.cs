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

        // 2. Configure bank account
        var bankReq = new HttpRequestMessage(HttpMethod.Put, "/api/v1/payments/admin/bank-account")
        {
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                bankBin = "970436",
                accountNumber = "1234567890",
                accountHolder = "CONG TY STUDY AI",
                isActive = true
            }), Encoding.UTF8, "application/json")
        };
        bankReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(bankReq)).StatusCode);

        // 3. Learner creates top-up order with invalid amount -> 400
        var badOrderReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/payments/orders")
        {
            Content = new StringContent(JsonSerializer.Serialize(new { purpose = "wallet_topup", amountVnd = -5000 }), Encoding.UTF8, "application/json")
        };
        badOrderReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", learnerToken);
        badOrderReq.Headers.Add("Idempotency-Key", Guid.NewGuid().ToString("N"));
        Assert.Equal(HttpStatusCode.BadRequest, (await _client.SendAsync(badOrderReq)).StatusCode);

        // 4. Learner creates valid top-up order
        var orderReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/payments/orders")
        {
            Content = new StringContent(JsonSerializer.Serialize(new { purpose = "wallet_topup", amountVnd = 100000 }), Encoding.UTF8, "application/json")
        };
        orderReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", learnerToken);
        orderReq.Headers.Add("Idempotency-Key", Guid.NewGuid().ToString("N"));
        var orderResp = await _client.SendAsync(orderReq);
        Assert.Equal(HttpStatusCode.OK, orderResp.StatusCode);
        using var orderDoc = JsonDocument.Parse(await orderResp.Content.ReadAsStringAsync());
        var orderId = orderDoc.RootElement.GetProperty("id").GetString()!;

        // 5. Learner gets VietQR
        var qrReq = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/payments/orders/{orderId}/vietqr");
        qrReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", learnerToken);
        var qrResp = await _client.SendAsync(qrReq);
        Assert.Equal(HttpStatusCode.OK, qrResp.StatusCode);

        // 6. Learner reports transfer
        var reportReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/payments/orders/{orderId}/report-transfer");
        reportReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", learnerToken);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(reportReq)).StatusCode);

        // 7. Admin confirms order
        var bankRef = $"FT{Guid.NewGuid():N}"[..16];
        var confirmReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/payments/admin/orders/{orderId}/review")
        {
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                confirm = true,
                bankTransactionReference = bankRef,
                receivedAmountVnd = 100000,
                note = "Đã nhận tiền"
            }), Encoding.UTF8, "application/json")
        };
        confirmReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(confirmReq)).StatusCode);

        // 8. Re-confirming already confirmed order with same bankRef is idempotent (200 OK)
        var reConfirmReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/payments/admin/orders/{orderId}/review")
        {
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                confirm = true,
                bankTransactionReference = bankRef,
                receivedAmountVnd = 100000,
                note = "Confirm again"
            }), Encoding.UTF8, "application/json")
        };
        reConfirmReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(reConfirmReq)).StatusCode);

        // 8b. Confirming already confirmed order with DIFFERENT bankRef -> 409 Conflict
        var diffConfirmReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/payments/admin/orders/{orderId}/review")
        {
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                confirm = true,
                bankTransactionReference = $"FT{Guid.NewGuid():N}"[..16],
                receivedAmountVnd = 100000,
                note = "Confirm diff ref"
            }), Encoding.UTF8, "application/json")
        };
        diffConfirmReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        Assert.Equal(HttpStatusCode.Conflict, (await _client.SendAsync(diffConfirmReq)).StatusCode);

        // 9. Admin reconciliation & audit endpoints return 200
        var reconReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/payments/admin/reconciliation");
        reconReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(reconReq)).StatusCode);

        var auditReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/payments/admin/audit");
        auditReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(auditReq)).StatusCode);
    }
}
