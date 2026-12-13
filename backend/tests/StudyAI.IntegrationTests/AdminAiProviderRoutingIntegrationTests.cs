using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using StudyAI.Models;
using Xunit;

namespace StudyAI.IntegrationTests;

public sealed class AdminAiProviderRoutingIntegrationTests : IClassFixture<RuntimeAiFixture>
{
    private readonly RuntimeAiFixture _fixture;
    private readonly HttpClient _client;
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    public AdminAiProviderRoutingIntegrationTests(RuntimeAiFixture fixture)
    {
        _fixture = fixture;
        _client = fixture.CreateClient();
    }

    private async Task<string> LoginAsync(string email, string password)
    {
        var resp = await _client.PostAsync("/api/v1/auth/login", Json(new UserLoginRequestDto { Email = email, Password = password }));
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        return JsonSerializer.Deserialize<AuthResponseDto>(await resp.Content.ReadAsStringAsync(), JsonOpts)!.AccessToken;
    }

    [Fact]
    public async Task AdminConfiguration_IsPersistedAndStudentUsesLatestProviderModel()
    {
        var admin = await LoginAsync("admin@studyai.internal", "Admin@123456");
        var student = await LoginAsync("learner@studyai.internal", "Learner@123456");
        const string secret = "mock-provider-key";

        var save = await SendAsync(HttpMethod.Put, "/api/v1/admin/ai/providers/openai", admin, new
        { name = "Mock OpenAI", provider = "openai", model = "mock-model-a", apiKey = secret, enabled = true });
        Assert.Equal(HttpStatusCode.OK, save.StatusCode);
        Assert.DoesNotContain(secret, await save.Content.ReadAsStringAsync());

        var first = JsonDocument.Parse(await save.Content.ReadAsStringAsync()).RootElement;
        var providerId = first.GetProperty("id").GetString()!;
        var test = await SendAsync(HttpMethod.Post, $"/api/v1/admin/ai/providers/{providerId}/test", admin, new { verifyGeneration = true });
        Assert.Equal(HttpStatusCode.OK, test.StatusCode);
        var activated = await SendAsync(HttpMethod.Post, $"/api/v1/admin/ai/providers/{providerId}/activate", admin);
        Assert.Equal(HttpStatusCode.OK, activated.StatusCode);

        // An empty key is an edit, not a key deletion.
        var configuration = await SendAsync(HttpMethod.Get, "/api/v1/admin/ai/providers", admin);
        var configurationBody = await configuration.Content.ReadAsStringAsync();
        Assert.Equal(HttpStatusCode.OK, configuration.StatusCode);
        Assert.DoesNotContain(secret, configurationBody);
        using var configurationDoc = JsonDocument.Parse(configurationBody);
        var savedProvider = configurationDoc.RootElement.GetProperty("providers").EnumerateArray()
            .Single(item => item.GetProperty("id").GetString() == providerId);
        Assert.Equal("mock-model-a", savedProvider.GetProperty("model").GetString());
        Assert.True(savedProvider.GetProperty("hasApiKey").GetBoolean());
        Assert.True(savedProvider.GetProperty("isActive").GetBoolean());
        var version = configurationDoc.RootElement.GetProperty("configurationVersion").GetString();
        var blankEdit = await SendAsync(HttpMethod.Put, $"/api/v1/admin/ai/providers/{providerId}", admin, new
        { name = "Mock OpenAI", provider = "openai", model = "mock-model-a", apiKey = "", enabled = true, version });
        Assert.Equal(HttpStatusCode.OK, blankEdit.StatusCode);
        Assert.True(JsonDocument.Parse(await blankEdit.Content.ReadAsStringAsync()).RootElement.GetProperty("hasApiKey").GetBoolean());

        var chat1 = await SendAsync(HttpMethod.Post, "/api/v1/ai/chat", student, new { message = "Explain a quadratic equation" });
        Assert.Equal(HttpStatusCode.OK, chat1.StatusCode);
        Assert.Equal("mock-model-a", _fixture.Handler.GenerationModels.Last());
        Assert.Equal("Bearer " + secret, _fixture.Handler.AuthorizationHeaders.Last());
        Assert.Contains(_fixture.Handler.RequestUris, uri => uri.EndsWith("/models", StringComparison.Ordinal));
        Assert.Contains(_fixture.Handler.RequestUris, uri => uri.EndsWith("/chat/completions", StringComparison.Ordinal));

        // Editing retains the provider identity; verify and activate the updated configuration.
        configuration = await SendAsync(HttpMethod.Get, "/api/v1/admin/ai/providers", admin);
        version = JsonDocument.Parse(await configuration.Content.ReadAsStringAsync()).RootElement.GetProperty("configurationVersion").GetString();
        var changed = await SendAsync(HttpMethod.Put, $"/api/v1/admin/ai/providers/{providerId}", admin, new
        { name = "Mock OpenAI v2", provider = "openai", model = "mock-model-b", apiKey = "", enabled = true, version });
        Assert.Equal(HttpStatusCode.OK, changed.StatusCode);
        var changedId = JsonDocument.Parse(await changed.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;
        Assert.Equal(providerId, changedId);
        Assert.DoesNotContain(secret, await changed.Content.ReadAsStringAsync());
        // The same provider is subject to a 30-second test cooldown even after editing.
        Assert.Equal(HttpStatusCode.TooManyRequests, (await SendAsync(HttpMethod.Post, $"/api/v1/admin/ai/providers/{changedId}/test", admin, new { verifyGeneration = true })).StatusCode);
        await Task.Delay(TimeSpan.FromSeconds(31));
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(HttpMethod.Post, $"/api/v1/admin/ai/providers/{changedId}/test", admin, new { verifyGeneration = true })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(HttpMethod.Post, $"/api/v1/admin/ai/providers/{changedId}/activate", admin)).StatusCode);

        var chat2 = await SendAsync(HttpMethod.Post, "/api/v1/ai/chat", student, new { message = "Explain a second equation" });
        Assert.Equal(HttpStatusCode.OK, chat2.StatusCode);
        Assert.Equal("mock-model-b", _fixture.Handler.GenerationModels.Last());
        Assert.Equal("mock response", JsonDocument.Parse(await chat2.Content.ReadAsStringAsync()).RootElement.GetProperty("assistantMessage").GetProperty("content").GetString());
    }

    private static StringContent Json(object value) => new(JsonSerializer.Serialize(value), Encoding.UTF8, "application/json");

    private async Task<HttpResponseMessage> SendAsync(HttpMethod method, string path, string token, object? body = null)
    {
        using var request = new HttpRequestMessage(method, path);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (body != null) request.Content = Json(body);
        return await _client.SendAsync(request);
    }
}

public sealed class RuntimeAiFixture : StudyAIApiFixture
{
    public MockProviderHandler Handler { get; } = new();
    protected override bool UseFakeLlmProvider => false;

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<IHttpClientFactory>();
            services.AddSingleton<IHttpClientFactory>(new MockProviderHttpClientFactory(Handler));
        });
    }
}

public sealed class MockProviderHttpClientFactory(MockProviderHandler handler) : IHttpClientFactory
{
    public HttpClient CreateClient(string name) => new(handler, disposeHandler: false);
}

public sealed class MockProviderHandler : HttpMessageHandler
{
    public List<string> GenerationModels { get; } = [];
    public List<string> AuthorizationHeaders { get; } = [];
    public List<string> RequestUris { get; } = [];

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        RequestUris.Add(request.RequestUri!.ToString());
        var response = new HttpResponseMessage(HttpStatusCode.OK) { RequestMessage = request };
        response.Content = request.Method == HttpMethod.Get
            ? new StringContent("{\"data\":[{\"id\":\"mock-model-a\"},{\"id\":\"mock-model-b\"}]}", Encoding.UTF8, "application/json")
            : HandleGeneration(request);
        return Task.FromResult(response);
    }

    private HttpContent HandleGeneration(HttpRequestMessage request)
    {
        AuthorizationHeaders.Add(request.Headers.Authorization?.ToString() ?? string.Empty);
        var json = request.Content!.ReadAsStringAsync().GetAwaiter().GetResult();
        var model = JsonDocument.Parse(json).RootElement.GetProperty("model").GetString()!;
        GenerationModels.Add(model);
        return new StringContent("{\"choices\":[{\"message\":{\"content\":\"mock response\"}}],\"usage\":{\"prompt_tokens\":1,\"completion_tokens\":2}}", Encoding.UTF8, "application/json");
    }
}
