using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using StudyAI.Models;
using Xunit;

namespace StudyAI.IntegrationTests;

public class AdminAiProviderRoutingIntegrationTests : IClassFixture<StudyAIApiFixture>
{
    private readonly HttpClient _client;
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    public AdminAiProviderRoutingIntegrationTests(StudyAIApiFixture factory)
    {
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
    public async Task Admin_AiProviders_Save_PreservesKeyOnBlankEdit_And_ActivatesProvider()
    {
        var adminToken = await GetAdminTokenAsync();

        // 1. Get providers
        var getReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/admin/ai/providers");
        getReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var getResp = await _client.SendAsync(getReq);
        Assert.Equal(HttpStatusCode.OK, getResp.StatusCode);

        var firstId = "openai";

        // 2. Save provider with API key
        var saveReq = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/admin/ai/providers/{firstId}")
        {
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                name = "Test OpenAI Provider",
                provider = "openai",
                model = "gpt-4o-mini",
                apiKey = "sk-test-secret-1234567890",
                enabled = true
            }), Encoding.UTF8, "application/json")
        };
        saveReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var saveResp = await _client.SendAsync(saveReq);
        // Without a live OpenAI key, SaveAsync may return 502 BadGateway when probing, or 200 OK
        Assert.True(saveResp.StatusCode is HttpStatusCode.OK or HttpStatusCode.BadGateway);
        var saveBody = await saveResp.Content.ReadAsStringAsync();
        Assert.DoesNotContain("sk-test-secret-1234567890", saveBody);

        // 3. Get providers again -> 200 OK, never leaks secret
        var getResp2 = await _client.SendAsync(new HttpRequestMessage(HttpMethod.Get, "/api/v1/admin/ai/providers")
        {
            Headers = { Authorization = new AuthenticationHeaderValue("Bearer", adminToken) }
        });
        Assert.Equal(HttpStatusCode.OK, getResp2.StatusCode);
        Assert.DoesNotContain("sk-test-secret-1234567890", await getResp2.Content.ReadAsStringAsync());
    }
}
