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

public class AdminSubscriptionsIntegrationTests : IClassFixture<StudyAIApiFixture>
{
    private readonly HttpClient _client;
    private readonly StudyAIApiFixture _factory;
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    public AdminSubscriptionsIntegrationTests(StudyAIApiFixture factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    private async Task<string> GetAdminTokenAsync()
    {
        var resp = await _client.PostAsync("/api/v1/auth/login", new StringContent(
            JsonSerializer.Serialize(new UserLoginRequestDto { Email = "admin@studyai.internal", Password = "Admin@123456" }),
            Encoding.UTF8, "application/json"));
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var auth = JsonSerializer.Deserialize<AuthResponseDto>(await resp.Content.ReadAsStringAsync(), JsonOpts)!;
        return auth.AccessToken;
    }

    [Fact]
    public async Task Admin_Subscriptions_CreateUpdateListAndLifecycle_WorksEndToEnd()
    {
        var adminToken = await GetAdminTokenAsync();
        var planId = $"pro_{Guid.NewGuid():N}"[..16];

        // 1. Create plan
        var createReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/subscriptions/admin/plans")
        {
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                id = planId,
                name = "Gói Pro Test",
                priceVndMonthly = 199000,
                dailyAiRequestLimit = 200,
                benefits = new[] { "AI Tutor 24/7", "Luyện đề không giới hạn" },
                isActive = true
            }), Encoding.UTF8, "application/json")
        };
        createReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var createResp = await _client.SendAsync(createReq);
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);

        // 2. Duplicate plan -> 409
        var dupReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/subscriptions/admin/plans")
        {
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                id = planId,
                name = "Gói Pro Test Dup",
                priceVndMonthly = 199000,
                dailyAiRequestLimit = 200,
                benefits = Array.Empty<string>(),
                isActive = true
            }), Encoding.UTF8, "application/json")
        };
        dupReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        Assert.Equal(HttpStatusCode.Conflict, (await _client.SendAsync(dupReq)).StatusCode);

        // 3. Invalid price -> 400
        var badReq = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/subscriptions/admin/plans/{planId}")
        {
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                priceVndMonthly = -100,
                dailyAiRequestLimit = 200,
                benefits = Array.Empty<string>(),
                isActive = true
            }), Encoding.UTF8, "application/json")
        };
        badReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        Assert.Equal(HttpStatusCode.BadRequest, (await _client.SendAsync(badReq)).StatusCode);

        // 4. Update name, price, quota, benefits, isActive
        var updateReq = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/subscriptions/admin/plans/{planId}")
        {
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                name = "Gói Pro Updated",
                priceVndMonthly = 249000,
                dailyAiRequestLimit = 300,
                benefits = new[] { "AI Tutor Pro" },
                isActive = false
            }), Encoding.UTF8, "application/json")
        };
        updateReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var updateResp = await _client.SendAsync(updateReq);
        Assert.Equal(HttpStatusCode.OK, updateResp.StatusCode);

        // 5. Admin overview lists the updated plan
        var listReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/subscriptions/admin");
        listReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var listResp = await _client.SendAsync(listReq);
        Assert.Equal(HttpStatusCode.OK, listResp.StatusCode);
        using var doc = JsonDocument.Parse(await listResp.Content.ReadAsStringAsync());
        var plans = doc.RootElement.GetProperty("plans").EnumerateArray().ToList();
        var updatedPlan = plans.FirstOrDefault(p => p.GetProperty("id").GetString() == planId);
        Assert.Equal("Gói Pro Updated", updatedPlan.GetProperty("name").GetString());
        Assert.Equal(249000, updatedPlan.GetProperty("priceVndMonthly").GetInt64());
        Assert.False(updatedPlan.GetProperty("isActive").GetBoolean());
    }
}
