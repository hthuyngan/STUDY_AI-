using System.Net;
using System.Text;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.AI;

namespace StudyAI.UnitTests;

public sealed class AiProviderRuntimeAdapterTests
{
    [Fact]
    public async Task Gemini_UsesNativeGenerateContentEndpointAndParsesUsage()
    {
        HttpRequestMessage? captured = null;
        var handler = new RecordingHandler(request =>
        {
            captured = request;
            return Json("""
                {"candidates":[{"content":{"parts":[{"text":"2"}]}}],"usageMetadata":{"promptTokenCount":7,"candidatesTokenCount":1}}
                """);
        });
        var catalog = new AiProviderRuntimeCatalog();
        catalog.SetActive(new("gemini-id", "Gemini", "gemini", "gemini-fixture-model", "test-key", true, false));
        var provider = new RuntimeLlmProvider(new RecordingFactory(handler), catalog, NullLogger<RuntimeLlmProvider>.Instance);

        var result = await provider.GenerateCompletionAsync(new([new("user", "Reply 2")], SystemPrompt: "Be concise"));

        Assert.Equal("2", result.Content);
        Assert.Equal("Gemini", result.Provider);
        Assert.Equal(7, result.PromptTokens);
        Assert.Equal(1, result.CompletionTokens);
        Assert.True(catalog.Active!.GenerationVerified);
        Assert.Equal("https://generativelanguage.googleapis.com/v1beta/models/gemini-fixture-model:generateContent", captured!.RequestUri!.ToString());
        Assert.Equal("test-key", captured.Headers.GetValues("x-goog-api-key").Single());
        Assert.DoesNotContain("test-key", captured.RequestUri.ToString());
        Assert.Contains("systemInstruction", handler.RequestBody);
        Assert.Contains("\"role\":\"user\"", handler.RequestBody);
    }

    [Fact]
    public async Task ProviderSwitch_TakesOneConfigurationSnapshotPerNewRequest()
    {
        var requests = new List<string>();
        var handler = new RecordingHandler(request =>
        {
            requests.Add(request.RequestUri!.Host + request.RequestUri.AbsolutePath);
            return Json("""
                {"choices":[{"message":{"content":"ok"}}],"usage":{"prompt_tokens":3,"completion_tokens":1}}
                """);
        });
        var catalog = new AiProviderRuntimeCatalog();
        catalog.SetActive(new("first", "OpenAI config", "openai", "model-a", "key-a", true, true));
        var provider = new RuntimeLlmProvider(new RecordingFactory(handler), catalog, NullLogger<RuntimeLlmProvider>.Instance);

        var first = await provider.GenerateCompletionAsync(new([new("user", "one")]));
        catalog.SetActive(new("second", "Router config", "openrouter", "model-b", "key-b", true, true));
        var second = await provider.GenerateCompletionAsync(new([new("user", "two")]));

        Assert.Equal("OpenAI", first.Provider);
        Assert.Equal("model-a", first.Model);
        Assert.Equal(3, first.PromptTokens);
        Assert.Equal("OpenRouter", second.Provider);
        Assert.Equal("model-b", second.Model);
        Assert.Equal(new[] { "api.openai.com/v1/chat/completions", "openrouter.ai/api/v1/chat/completions" }, requests);
    }

    [Fact]
    public async Task ProviderSettings_SaveActivatesWithoutGenerationAndRejectsBadCandidatesWithoutReplacingActiveConfig()
    {
        var generationRequests = 0;
        var handler = new RecordingHandler(request =>
        {
            if (request.RequestUri!.AbsolutePath.EndsWith("/models", StringComparison.Ordinal))
            {
                if (request.Headers.Contains("x-goog-api-key") && request.Headers.GetValues("x-goog-api-key").Single() == "bad-key")
                    return new(HttpStatusCode.Unauthorized);
                return Json("""
                    {"models":[{"name":"models/gemini-fixture-model","supportedGenerationMethods":["generateContent"]}]}
                    """);
            }
            generationRequests++;
            return Json("""
                {"candidates":[{"content":{"parts":[{"text":"2"}]}}],"usageMetadata":{"promptTokenCount":7,"candidatesTokenCount":1}}
                """);
        });
        var options = new DbContextOptionsBuilder<StudyAIDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString("N")).Options;
        await using var db = new StudyAIDbContext(options);
        var catalog = new AiProviderRuntimeCatalog();
        using var keyRing = new TemporaryKeyRing();
        var protector = keyRing.CreateProvider();
        var service = new AiProviderManagementService(db, protector, catalog,
            new RecordingFactory(handler), new SystemClock(), new IdGenerator());
        var id = Guid.NewGuid().ToString("N");

        var draft = await service.SaveAsync(id, new("", "gemini", "gemini-fixture-model", "secret-live-key", false, "initial"), "admin-id", default);
        Assert.True(draft.HasApiKey);
        Assert.Equal("Google Gemini · gemini-fixture-model", draft.Name);
        Assert.True(draft.IsActive);
        Assert.False(catalog.Active!.GenerationVerified);
        Assert.Equal(0, generationRequests);
        var payload = (await db.SystemSettings.SingleAsync(x => x.Id == "ai_providers")).Payload;
        Assert.DoesNotContain("secret-live-key", payload);
        var modelList = await service.ListModelsAsync(id, default);
        Assert.Contains(modelList, x => x.Id == "gemini-fixture-model");

        var activeSnapshot = catalog.Active;
        Assert.Equal(id, activeSnapshot!.Id);
        Assert.False(activeSnapshot.GenerationVerified);

        var otherInstanceCatalog = new AiProviderRuntimeCatalog();
        var otherInstanceProvider = new RuntimeLlmProvider(new RecordingFactory(handler), otherInstanceCatalog,
            NullLogger<RuntimeLlmProvider>.Instance, db, keyRing.CreateProvider());
        var crossInstanceResponse = await otherInstanceProvider.GenerateCompletionAsync(new([new("user", "still uses active config")]));
        Assert.Equal("Gemini", crossInstanceResponse.Provider);
        Assert.Equal("gemini-fixture-model", crossInstanceResponse.Model);
        Assert.True(otherInstanceCatalog.Active!.GenerationVerified);
        Assert.Equal(id, otherInstanceCatalog.Active!.Id);
        Assert.Equal("secret-live-key", otherInstanceCatalog.Active.ApiKey);
        Assert.Equal(1, generationRequests);

        var afterActivation = await service.GetAsync(default);
        var rejectedCandidate = await Assert.ThrowsAsync<AiProviderCallException>(() => service.SaveAsync(id,
            new("Gemini edited", "gemini", "gemini-fixture-model", "bad-key", true, afterActivation.ConfigurationVersion), "admin-id", default));
        Assert.Equal("invalid_api_key", rejectedCandidate.FailureCode);
        Assert.Equal(id, catalog.Active!.Id);
        Assert.Equal("secret-live-key", catalog.Active.ApiKey);
        Assert.Equal(id, (await service.GetAsync(default)).Active!.Id);
    }

    private static HttpResponseMessage Json(string content) => new(HttpStatusCode.OK)
    { Content = new StringContent(content, Encoding.UTF8, "application/json") };

    private sealed class RecordingHandler(Func<HttpRequestMessage, HttpResponseMessage> response) : HttpMessageHandler
    {
        public string? RequestBody { get; private set; }
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            if (request.Content is not null) RequestBody = await request.Content.ReadAsStringAsync(cancellationToken);
            return response(request);
        }
    }

    private sealed class RecordingFactory(HttpMessageHandler handler) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(handler, disposeHandler: false);
    }

    private sealed class TemporaryKeyRing : IDisposable
    {
        public string Path { get; } = System.IO.Path.Combine(System.IO.Path.GetTempPath(), "studyai-dp-" + Guid.NewGuid().ToString("N"));
        public TemporaryKeyRing() => Directory.CreateDirectory(Path);
        public IDataProtectionProvider CreateProvider() => DataProtectionProvider.Create(new DirectoryInfo(Path));
        public void Dispose() { if (Directory.Exists(Path)) Directory.Delete(Path, recursive: true); }
    }
}
