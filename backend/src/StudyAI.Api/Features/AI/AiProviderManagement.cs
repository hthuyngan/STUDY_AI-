using System.Net;
using System.Net.Http.Headers;
using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using StudyAI.Common.Exceptions;
using StudyAI.Models;

namespace StudyAI.Features.AI;

public sealed record AiProviderRuntimeConfiguration(
    string Id, string Name, string Provider, string Model, string ApiKey, bool Enabled, bool GenerationVerified = false);

internal sealed record AiProviderStoredProvider(string Id, string Name, string Provider, string Model, string ProtectedApiKey,
    bool Enabled, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt, bool Verified = false,
    string? VerifiedModel = null, DateTimeOffset? VerifiedAt = null);
internal sealed class AiProviderStoredState
{
    public List<AiProviderStoredProvider> Providers { get; set; } = [];
    public string? ActiveId { get; set; }
    public List<AiProviderHistoryDto> History { get; set; } = [];
    public AiProviderStoredState() { }
    public AiProviderStoredState(List<AiProviderStoredProvider> providers, string? activeId, List<AiProviderHistoryDto> history)
    { Providers = providers; ActiveId = activeId; History = history; }
}

public sealed class AiProviderRuntimeCatalog
{
    private AiProviderRuntimeConfiguration? _active;
    public AiProviderRuntimeConfiguration? Active => Volatile.Read(ref _active);
    public void SetActive(AiProviderRuntimeConfiguration? value) => Volatile.Write(ref _active, value);
}

public sealed class AiProviderBootstrapService(IServiceScopeFactory scopeFactory, AiProviderRuntimeCatalog catalog,
    IDataProtectionProvider protectionProvider, IConfiguration configuration, IHostEnvironment environment,
    ILogger<AiProviderBootstrapService> logger) : BackgroundService
{
    private const string SettingId = "ai_providers";
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try { await ReloadAsync(stoppingToken); }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
            catch (Exception ex)
            {
                logger.LogWarning("Could not refresh the active AI provider configuration ({FailureType}).", ex.GetType().Name);
            }
            try { await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken); }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
        }
    }

    private async Task ReloadAsync(CancellationToken ct)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        var setting = await db.SystemSettings.AsNoTracking().FirstOrDefaultAsync(x => x.Id == SettingId, ct);
        if (setting is not null)
        {
            AiProviderStoredState? state;
            try { state = JsonSerializer.Deserialize<AiProviderStoredState>(setting.Payload, new JsonSerializerOptions(JsonSerializerDefaults.Web)); }
            catch (JsonException)
            {
                catalog.SetActive(null);
                logger.LogError("Saved AI provider configuration is malformed; AI is disabled until an Admin saves a valid provider.");
                return;
            }

            if (!string.IsNullOrWhiteSpace(state?.ActiveId))
            {
                var active = state.Providers.FirstOrDefault(x => x.Id == state.ActiveId && x.Enabled);
                if (active is null) { catalog.SetActive(null); return; }
                try
                {
                    var decryptedKey = protectionProvider.CreateProtector("STUDY_AI.AdminAiProvider.ApiKey.v1").Unprotect(active.ProtectedApiKey);
                    catalog.SetActive(string.IsNullOrWhiteSpace(decryptedKey) ? null : new(active.Id, active.Name, active.Provider,
                        active.Model, decryptedKey, true, active.Verified && active.VerifiedModel == active.Model));
                }
                catch (CryptographicException)
                {
                    catalog.SetActive(null);
                    logger.LogError("Saved AI provider key could not be decrypted; AI is disabled until the Admin replaces the key.");
                }
                return;
            }
        }

        // Use legacy environment configuration only when no saved active provider exists.
        var provider = (configuration["Llm:Provider"] ?? configuration["Llm:ProviderName"] ?? "").Trim().ToLowerInvariant();
        var key = configuration["Llm:ApiKey"] ?? Environment.GetEnvironmentVariable("STUDY_AI_LLM_API_KEY");
        if (environment.IsEnvironment("Testing") && !TestingAiMockHandlerFactory.IsQaMockCredential(key))
        {
            key = null;
        }
        var model = configuration["Llm:Model"] ?? Environment.GetEnvironmentVariable("STUDY_AI_LLM_DEFAULT_MODEL");
        if (provider is "gemini" or "google" or "openai" or "openrouter" && !string.IsNullOrWhiteSpace(key) && !string.IsNullOrWhiteSpace(model))
            catalog.SetActive(new("environment", "Environment configuration", NormalizeProvider(provider), model.Trim(), key, true));
        else
            catalog.SetActive(null);
    }

    internal static string NormalizeProvider(string provider) => provider.Trim().ToLowerInvariant() switch
    {
        "google" or "gemini" => "gemini", "openai" => "openai", "openrouter" => "openrouter",
        _ => throw new ArgumentException("Provider phải là Google Gemini, OpenAI hoặc OpenRouter.")
    };
}

public sealed record AiProviderSummaryDto(string Id, string Name, string Provider, string Model, bool Enabled,
    bool IsActive, bool HasApiKey, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt);
public sealed record AiProviderHistoryDto(string Id, string Action, string ProviderName, string Model,
    string Actor, DateTimeOffset CreatedAt, string? Note);
public sealed record AiProviderManagementDto(AiProviderSummaryDto? Active, IReadOnlyList<AiProviderSummaryDto> Providers,
    IReadOnlyList<AiProviderHistoryDto> History, string ConfigurationVersion);
public sealed record SaveAiProviderRequest(string Name, string Provider, string Model, string? ApiKey, bool Enabled, string? Version);
public sealed record AiProviderModelDto(string Id, string DisplayName);
public sealed record AiProviderTestRequest(bool VerifyGeneration);
public sealed record AiProviderModelsRequest(string Provider, string? ApiKey);
public sealed record AiProviderTestResult(string Status, string Provider, string Model, bool AuthenticationVerified,
    bool ModelAvailable, bool GenerationVerified, string Message, string? GeneratedText, DateTimeOffset TestedAt);

public sealed class AiProviderCallException(string failureCode, string message, HttpStatusCode statusCode)
    : HttpRequestException(message, null, statusCode)
{
    public string FailureCode { get; } = failureCode;
}

public interface IAiProviderManagementService
{
    Task<AiProviderManagementDto> GetAsync(CancellationToken ct);
    Task<AiProviderSummaryDto> SaveAsync(string id, SaveAiProviderRequest request, string actor, CancellationToken ct);
    Task<IReadOnlyList<AiProviderModelDto>> ListModelsAsync(string id, CancellationToken ct);
    Task<IReadOnlyList<AiProviderModelDto>> DiscoverModelsAsync(string id, AiProviderModelsRequest request, CancellationToken ct);
    Task<AiProviderTestResult> TestAsync(string id, AiProviderTestRequest request, string actor, CancellationToken ct);
    Task<AiProviderManagementDto> ActivateAsync(string id, string actor, CancellationToken ct);
    Task<AiProviderManagementDto> SetEnabledAsync(string id, bool enabled, string actor, CancellationToken ct);
}

public sealed class AiProviderManagementService(IApplicationDbContext db, IDataProtectionProvider protectionProvider,
    AiProviderRuntimeCatalog catalog, IHttpClientFactory clients, IClock clock, IIdGenerator ids) : IAiProviderManagementService
{
    private const string SettingId = "ai_providers";
    private static readonly Dictionary<string, DateTimeOffset> LastTest = new(StringComparer.Ordinal);
    private static readonly object LastTestLock = new();
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private static readonly ConcurrentDictionary<string, (DateTimeOffset Expires, IReadOnlyList<AiProviderModelDto> Models)> ModelCache = new();
    private static readonly ConcurrentDictionary<string, Lazy<Task<IReadOnlyList<AiProviderModelDto>>>> ModelRequests = new();

    public async Task<AiProviderManagementDto> GetAsync(CancellationToken ct)
    {
        var (setting, state) = await ReadAsync(ct);
        var providers = state.Providers.Select(x => ToDto(x, state.ActiveId)).ToArray();
        return new(providers.FirstOrDefault(x => x.IsActive), providers,
            state.History.OrderByDescending(x => x.CreatedAt).Take(100).ToArray(), setting?.Version ?? "initial");
    }

    public async Task<AiProviderSummaryDto> SaveAsync(string id, SaveAiProviderRequest request, string actor, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(id) || id.Length > 64) throw new ArgumentException("Mã cấu hình không hợp lệ.");
        if (request.Name?.Trim().Length > 80) throw new ArgumentException("Tên cấu hình tối đa 80 ký tự.");
        if (string.IsNullOrWhiteSpace(request.Provider)) throw new ArgumentException("Chọn một Provider được hỗ trợ.");
        string provider;
        try { provider = AiProviderBootstrapService.NormalizeProvider(request.Provider); }
        catch (ArgumentException ex) { throw new ArgumentException(ex.Message); }
        var model = request.Model?.Trim() ?? string.Empty;
        if (model.Length > 200 || model.Any(char.IsControl) || string.IsNullOrWhiteSpace(model))
            throw new ArgumentException("Chọn model từ danh sách Provider trước khi lưu cấu hình.");
        if (request.ApiKey?.Length > 4096 || request.ApiKey?.Any(char.IsControl) == true)
            throw new ArgumentException("API key không hợp lệ.");

        var (setting, state) = await ReadAsync(ct);
        CheckVersion(setting, request.Version);
        var current = state.Providers.FirstOrDefault(x => x.Id == id);
        var now = clock.UtcNow;
        var key = string.IsNullOrWhiteSpace(request.ApiKey)
            ? current is null ? null : Unprotect(current.ProtectedApiKey)
            : request.ApiKey.Trim();
        if (string.IsNullOrWhiteSpace(key)) throw new ArgumentException("Nhập API key trước khi lưu cấu hình.");
        var models = await FetchModelsAsync(provider, key, ct);
        if (!models.Any(x => string.Equals(x.Id, model, StringComparison.Ordinal)))
            throw new ArgumentException("Model không khả dụng với API key và Provider hiện tại.");
        var displayName = string.IsNullOrWhiteSpace(request.Name) ? $"{ProviderDisplay(provider)} · {model}" : request.Name.Trim();
        var sameRuntimeConfiguration = current is not null && current.Provider == provider && current.Model == model &&
            string.IsNullOrWhiteSpace(request.ApiKey);
        var item = new AiProviderStoredProvider(id, displayName, provider, model, Protect(key), request.Enabled,
            current?.CreatedAt ?? now, now, sameRuntimeConfiguration && current!.Verified,
            sameRuntimeConfiguration ? current!.VerifiedModel : null, sameRuntimeConfiguration ? current!.VerifiedAt : null);
        if (current is null) state.Providers.Add(item);
        else state.Providers[state.Providers.IndexOf(current)] = item;
        if (item.Enabled) state.ActiveId = item.Id;
        else if (state.ActiveId == item.Id) state.ActiveId = null;
        state.History.Insert(0, History("configuration_saved", item, actor, now, null));
        await WriteAsync(setting, state, actor, ct);
        if (item.Enabled) catalog.SetActive(ToRuntime(item));
        else if (state.ActiveId is null) catalog.SetActive(null);
        return ToDto(item, state.ActiveId);
    }

    public async Task<IReadOnlyList<AiProviderModelDto>> ListModelsAsync(string id, CancellationToken ct)
    {
        var (_, state) = await ReadAsync(ct);
        var item = RequireProvider(state, id);
        var key = Unprotect(item.ProtectedApiKey);
        return await FetchModelsAsync(item.Provider, key, ct);
    }

    public async Task<IReadOnlyList<AiProviderModelDto>> DiscoverModelsAsync(string id, AiProviderModelsRequest request, CancellationToken ct)
    {
        if (!string.IsNullOrWhiteSpace(request.ApiKey))
        {
            if (request.ApiKey.Length > 4096 || request.ApiKey.Any(char.IsControl)) throw new ArgumentException("API key không hợp lệ.");
            return await FetchModelsAsync(AiProviderBootstrapService.NormalizeProvider(request.Provider), request.ApiKey.Trim(), ct);
        }
        return await ListModelsAsync(id, ct);
    }

    public async Task<AiProviderTestResult> TestAsync(string id, AiProviderTestRequest request, string actor, CancellationToken ct)
    {
        var key = $"{actor}:{id}";
        var now = clock.UtcNow;
        lock (LastTestLock)
        {
            if (LastTest.TryGetValue(key, out var last) && now - last < TimeSpan.FromSeconds(30))
                throw new TooManyRequestsException("Kiểm tra nhà cung cấp được giới hạn một lần mỗi 30 giây.");
            LastTest[key] = now;
            if (LastTest.Count > 256)
                foreach (var expired in LastTest.Where(x => now - x.Value >= TimeSpan.FromMinutes(2)).Select(x => x.Key).ToArray()) LastTest.Remove(expired);
        }

        var (setting, state) = await ReadAsync(ct);
        var item = RequireProvider(state, id);
        var apiKey = Unprotect(item.ProtectedApiKey);
        var models = await ListModelsAsync(id, ct);
        var available = models.Any(x => string.Equals(x.Id, item.Model, StringComparison.Ordinal));
        if (!available) throw new InvalidOperationException("Xác thực API không thành công hoặc model đã chọn không khả dụng trên Provider hiện tại.");

        string? output = null;
        var generationVerified = false;
        if (request.VerifyGeneration)
        {
            var provider = new RuntimeLlmProvider(clients, catalog, NullLogger<RuntimeLlmProvider>.Instance);
            var testConfig = new AiProviderRuntimeConfiguration(item.Id, item.Name, item.Provider, item.Model, apiKey, true);
            output = (await provider.GenerateForConfigurationAsync(testConfig,
                new([new("user", "Reply with the single character 2.")], MaxTokens: 16, CancellationToken: ct))).Content;
            generationVerified = !string.IsNullOrWhiteSpace(output);
        }

        var verified = item with { Verified = generationVerified, VerifiedModel = generationVerified ? item.Model : null,
            VerifiedAt = generationVerified ? now : null, UpdatedAt = now };
        state.Providers[state.Providers.IndexOf(item)] = verified;
        state.History.Insert(0, History(request.VerifyGeneration ? "generation_verified" : "connection_verified", verified,
            actor, now, null));
        await WriteAsync(setting, state, actor, ct);
        var status = generationVerified ? "generation_verified" : "authentication_verified";
        return new(status, ProviderDisplay(item.Provider), item.Model, true, true, generationVerified,
            generationVerified ? "Kết nối và sinh nội dung đã được Provider xác nhận." : "API key hợp lệ, model có trong danh sách Provider. Generation chưa được kiểm tra.",
            output, now);
    }

    public async Task<AiProviderManagementDto> ActivateAsync(string id, string actor, CancellationToken ct)
    {
        var (setting, state) = await ReadAsync(ct);
        var item = RequireProvider(state, id);
        var previous = state.Providers.FirstOrDefault(x => x.Id == state.ActiveId);
        if (!item.Enabled) throw new InvalidOperationException("Không thể kích hoạt cấu hình đã tắt.");
        state.ActiveId = id;
        state.History.Insert(0, History("provider_activated", item, actor, clock.UtcNow,
            previous is null ? null : $"Switched from {previous.Provider}/{previous.Model}"));
        await WriteAsync(setting, state, actor, ct);
        catalog.SetActive(ToRuntime(item));
        return await GetAsync(ct);
    }

    public async Task<AiProviderManagementDto> SetEnabledAsync(string id, bool enabled, string actor, CancellationToken ct)
    {
        var (setting, state) = await ReadAsync(ct);
        var item = RequireProvider(state, id);
        if (enabled && string.IsNullOrWhiteSpace(item.Model)) throw new InvalidOperationException("Chọn và lưu model từ Provider trước khi bật cấu hình.");
        if (!enabled && state.ActiveId == id) throw new InvalidOperationException("Không thể tắt cấu hình đang hoạt động. Kích hoạt cấu hình khác trước.");
        var changed = item with { Enabled = enabled, UpdatedAt = clock.UtcNow };
        state.Providers[state.Providers.IndexOf(item)] = changed;
        state.History.Insert(0, History(enabled ? "configuration_enabled" : "configuration_disabled", changed, actor, clock.UtcNow, null));
        await WriteAsync(setting, state, actor, ct);
        return await GetAsync(ct);
    }

    private async Task<(SystemSetting? Setting, AiProviderStoredState State)> ReadAsync(CancellationToken ct)
    {
        var setting = await db.SystemSettings.FirstOrDefaultAsync(x => x.Id == SettingId, ct);
        if (setting is null) return (null, new([], null, []));
        try { return (setting, JsonSerializer.Deserialize<AiProviderStoredState>(setting.Payload, JsonOptions) ?? new([], null, [])); }
        catch (JsonException) { throw new InvalidOperationException("Cấu hình Provider đã lưu không hợp lệ; cấu hình chưa bị thay đổi."); }
    }

    private async Task WriteAsync(SystemSetting? setting, AiProviderStoredState state, string actor, CancellationToken ct)
    {
        var version = ids.NewId("aip");
        if (setting is null) { setting = new SystemSetting { Id = SettingId }; db.SystemSettings.Add(setting); }
        setting.Payload = JsonSerializer.Serialize(state, JsonOptions);
        setting.Version = version;
        setting.UpdatedBy = actor;
        setting.UpdatedAt = clock.UtcNow;
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException) { throw new ConflictException("Cấu hình AI vừa được thay đổi. Tải lại trước khi lưu."); }
        catch (DbUpdateException) { throw new ConflictException("Cấu hình AI vừa được tạo trong một thao tác khác. Tải lại trước khi lưu."); }
    }

    private static void CheckVersion(SystemSetting? setting, string? version)
    {
        if (setting is null && version is not null and not "initial") throw new ConflictException("Cấu hình Provider đã thay đổi; hãy tải lại.");
        if (setting is not null && !string.Equals(setting.Version, version, StringComparison.Ordinal)) throw new ConflictException("Cấu hình Provider đã thay đổi; hãy tải lại.");
    }

    private AiProviderStoredProvider RequireProvider(AiProviderStoredState state, string id) => state.Providers.FirstOrDefault(x => x.Id == id)
        ?? throw new KeyNotFoundException("Không tìm thấy cấu hình Provider.");
    private string Protect(string secret) => protectionProvider.CreateProtector("STUDY_AI.AdminAiProvider.ApiKey.v1").Protect(secret);
    private string Unprotect(string secret) => protectionProvider.CreateProtector("STUDY_AI.AdminAiProvider.ApiKey.v1").Unprotect(secret);
    private AiProviderRuntimeConfiguration ToRuntime(AiProviderStoredProvider x) => new(x.Id, x.Name, x.Provider, x.Model, Unprotect(x.ProtectedApiKey), x.Enabled,
        x.Verified && x.VerifiedModel == x.Model);
    private static AiProviderSummaryDto ToDto(AiProviderStoredProvider x, string? activeId) => new(x.Id, x.Name, ProviderDisplay(x.Provider), x.Model,
        x.Enabled, x.Id == activeId, !string.IsNullOrEmpty(x.ProtectedApiKey), x.CreatedAt, x.UpdatedAt);
    private static AiProviderHistoryDto History(string action, AiProviderStoredProvider x, string actor, DateTimeOffset at, string? note) =>
        new(Guid.NewGuid().ToString("N"), action, ProviderDisplay(x.Provider), x.Model, actor, at, note);
    private static string ProviderDisplay(string provider) => provider switch { "gemini" => "Google Gemini", "openai" => "OpenAI", _ => "OpenRouter" };

    private static HttpRequestMessage CreateModelsRequest(string provider, string key)
    {
        var url = provider switch
        {
            "gemini" => "https://generativelanguage.googleapis.com/v1beta/models",
            "openai" => "https://api.openai.com/v1/models",
            "openrouter" => "https://openrouter.ai/api/v1/models",
            _ => throw new ArgumentOutOfRangeException(nameof(provider))
        };
        var request = new HttpRequestMessage(HttpMethod.Get, url);
        if (provider == "gemini") request.Headers.Add("x-goog-api-key", key);
        else request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", key);
        return request;
    }

    private async Task<IReadOnlyList<AiProviderModelDto>> FetchModelsAsync(string provider, string key, CancellationToken ct)
    {
        var fingerprintInput = Encoding.UTF8.GetBytes($"{provider}\0{key}");
        var fingerprint = Convert.ToHexString(SHA256.HashData(fingerprintInput));
        CryptographicOperations.ZeroMemory(fingerprintInput);
        if (ModelCache.TryGetValue(fingerprint, out var cached) && cached.Expires > clock.UtcNow) return cached.Models;
        var request = ModelRequests.GetOrAdd(fingerprint, _ => new Lazy<Task<IReadOnlyList<AiProviderModelDto>>>(
            () => FetchModelsUncachedAsync(provider, key, CancellationToken.None), LazyThreadSafetyMode.ExecutionAndPublication));
        try
        {
            var result = await request.Value.WaitAsync(ct);
            ModelCache[fingerprint] = (clock.UtcNow.AddMinutes(10), result);
            return result;
        }
        finally
        {
            if (request.IsValueCreated && request.Value.IsCompleted)
                ((ICollection<KeyValuePair<string, Lazy<Task<IReadOnlyList<AiProviderModelDto>>>>>)ModelRequests)
                    .Remove(new KeyValuePair<string, Lazy<Task<IReadOnlyList<AiProviderModelDto>>>>(fingerprint, request));
        }
    }

    private async Task<IReadOnlyList<AiProviderModelDto>> FetchModelsUncachedAsync(string provider, string key, CancellationToken ct)
    {
        using var request = CreateModelsRequest(provider, key);
        using var client = clients.CreateClient("ai-provider");
        using var response = await client.SendAsync(request, ct);
        if (!response.IsSuccessStatusCode) throw await MapProviderErrorAsync(response, ct);
        using var doc = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
        var result = ParseModels(provider, doc.RootElement);
        if (result.Count == 0) throw new InvalidOperationException("Provider không trả model khả dụng.");
        return result.OrderBy(x => x.Id, StringComparer.OrdinalIgnoreCase).ToArray();
    }

    private static List<AiProviderModelDto> ParseModels(string provider, JsonElement root)
    {
        var list = new List<AiProviderModelDto>();
        if (!root.TryGetProperty("data", out var data) && !root.TryGetProperty("models", out data)) return list;
        if (data.ValueKind != JsonValueKind.Array) return list;
        foreach (var item in data.EnumerateArray())
        {
            if (!item.TryGetProperty("id", out var idProp) && !item.TryGetProperty("name", out idProp)) continue;
            var id = idProp.GetString();
            if (string.IsNullOrWhiteSpace(id)) continue;
            id = provider == "gemini" ? id.Replace("models/", "", StringComparison.Ordinal) : id;
            if (provider == "gemini" && (!item.TryGetProperty("supportedGenerationMethods", out var methods) ||
                methods.ValueKind != JsonValueKind.Array || !methods.EnumerateArray().Any(x => x.GetString() == "generateContent"))) continue;
            list.Add(new(id, id));
        }
        return list.DistinctBy(x => x.Id).ToList();
    }

    private static async Task<AiProviderCallException> MapProviderErrorAsync(HttpResponseMessage response, CancellationToken ct)
    {
        var status = response.StatusCode;
        var code = status switch
        {
            HttpStatusCode.Unauthorized => "invalid_api_key",
            HttpStatusCode.Forbidden => "provider_access_denied",
            HttpStatusCode.NotFound => "model_unavailable",
            HttpStatusCode.BadRequest => "provider_rejected_request",
            (HttpStatusCode)429 => await ReadRateLimitCodeAsync(response, ct),
            _ => "provider_unavailable"
        };
        var message = code switch
        {
            "invalid_api_key" => "Provider từ chối API key. Kiểm tra lại thông tin xác thực.",
            "provider_access_denied" => "API key không có quyền truy cập Provider hoặc model này.",
            "model_unavailable" => "Model không tồn tại hoặc không khả dụng trên Provider.",
            "provider_rejected_request" => "Provider từ chối request. Kiểm tra API key và model.",
            "quota_exceeded" => "Provider đã hết quota. Kiểm tra hạn mức và thanh toán của tài khoản Provider.",
            "rate_limited" => "Provider đang giới hạn tần suất request. Thử lại sau.",
            _ => $"Provider tạm thời không khả dụng (HTTP {(int)status})."
        };
        return new(code, message, status);
    }

    internal static Task<AiProviderCallException> CreateGenerationFailureAsync(HttpResponseMessage response, CancellationToken ct) => MapProviderErrorAsync(response, ct);

    private static async Task<string> ReadRateLimitCodeAsync(HttpResponseMessage response, CancellationToken ct)
    {
        try
        {
            var body = await response.Content.ReadAsStringAsync(ct);
            using var doc = JsonDocument.Parse(body);
            var root = doc.RootElement;
            if (root.TryGetProperty("error", out var error) && error.ValueKind == JsonValueKind.Object)
            {
                foreach (var name in new[] { "code", "type" })
                {
                    if (error.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String)
                    {
                        var safeCode = value.GetString()?.ToLowerInvariant() ?? "";
                        if (safeCode.Contains("quota", StringComparison.Ordinal) || safeCode.Contains("insufficient", StringComparison.Ordinal))
                            return "quota_exceeded";
                    }
                }
            }
        }
        catch (JsonException) { }
        return "rate_limited";
    }
}

public sealed class RuntimeLlmProvider(IHttpClientFactory clients, AiProviderRuntimeCatalog catalog,
    ILogger<RuntimeLlmProvider> logger, IApplicationDbContext? settingsDb = null,
    IDataProtectionProvider? protectionProvider = null) : ILlmProvider
{
    public string ProviderName => catalog.Active is { } active ? active.Provider switch { "gemini" => "Gemini", "openrouter" => "OpenRouter", _ => "OpenAI" } : "Unconfigured";
    public string DefaultModel => catalog.Active?.Model ?? "none";
    public string? ReasoningModel => null;
    public string FallbackModel => catalog.Active?.Model ?? "none";
    public bool IsConfigured => catalog.Active is { Enabled: true, ApiKey.Length: > 0 };
    public bool GenerationVerified => catalog.Active is { GenerationVerified: true };

    public async Task<LlmCompletionResponse> GenerateCompletionAsync(LlmCompletionRequest request)
    {
        var snapshot = await ResolveSnapshotAsync(request.CancellationToken);
        if (snapshot is null || !snapshot.Enabled || string.IsNullOrWhiteSpace(snapshot.ApiKey))
            throw new InvalidOperationException("Dịch vụ AI chưa được cấu hình. Vui lòng thử lại sau hoặc liên hệ quản trị viên.");
        catalog.SetActive(snapshot);
        var response = await GenerateForConfigurationAsync(snapshot, request);
        catalog.SetActive(snapshot with { GenerationVerified = true });
        return response;
    }

    private async Task<AiProviderRuntimeConfiguration?> ResolveSnapshotAsync(CancellationToken ct)
    {
        if (settingsDb is null || protectionProvider is null) return catalog.Active;
        var setting = await settingsDb.SystemSettings.AsNoTracking().FirstOrDefaultAsync(x => x.Id == "ai_providers", ct);
        if (setting is null) return catalog.Active;
        AiProviderStoredState state;
        try { state = JsonSerializer.Deserialize<AiProviderStoredState>(setting.Payload, new JsonSerializerOptions(JsonSerializerDefaults.Web)) ?? new(); }
        catch (JsonException) { return null; }
        if (string.IsNullOrWhiteSpace(state.ActiveId)) return catalog.Active;
        var active = state.Providers.FirstOrDefault(x => x.Id == state.ActiveId && x.Enabled);
        if (active is null) return null;
        try
        {
            var key = protectionProvider.CreateProtector("STUDY_AI.AdminAiProvider.ApiKey.v1").Unprotect(active.ProtectedApiKey);
            return string.IsNullOrWhiteSpace(key) ? null : new(active.Id, active.Name, active.Provider, active.Model, key, true,
                active.Verified && active.VerifiedModel == active.Model);
        }
        catch (CryptographicException) { return null; }
    }

    internal async Task<LlmCompletionResponse> GenerateForConfigurationAsync(AiProviderRuntimeConfiguration config, LlmCompletionRequest request)
    {
        var started = System.Diagnostics.Stopwatch.StartNew();
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(request.CancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(45));
        using var message = config.Provider == "gemini" ? BuildGeminiRequest(config, request) : BuildCompatibleRequest(config, request);
        using var client = clients.CreateClient("ai-provider");
        using var response = await client.SendAsync(message, timeout.Token);
        if (!response.IsSuccessStatusCode)
        {
            var status = response.StatusCode;
            logger.LogWarning("AI provider {Provider} returned HTTP {StatusCode} for model {Model}.", config.Provider, (int)status, config.Model);
            throw await AiProviderManagementService.CreateGenerationFailureAsync(response, timeout.Token);
        }
        using var doc = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync(timeout.Token), cancellationToken: timeout.Token);
        var root = doc.RootElement;
        if (config.Provider == "gemini")
        {
            if (!root.TryGetProperty("candidates", out var candidates) || candidates.GetArrayLength() == 0)
                throw new InvalidOperationException("Gemini phản hồi không có candidate để sinh nội dung.");
            var generated = string.Join("", candidates[0].GetProperty("content").GetProperty("parts").EnumerateArray()
                .Where(x => x.TryGetProperty("text", out _)).Select(x => x.GetProperty("text").GetString()));
            if (string.IsNullOrWhiteSpace(generated)) throw new InvalidOperationException("Gemini không trả về nội dung văn bản; kiểm tra model và quyền sinh nội dung.");
            int? promptTokens = null, outputTokens = null;
            if (root.TryGetProperty("usageMetadata", out var usage))
            {
                if (usage.TryGetProperty("promptTokenCount", out var prompt)) promptTokens = prompt.GetInt32();
                if (usage.TryGetProperty("candidatesTokenCount", out var generatedTokens)) outputTokens = generatedTokens.GetInt32();
            }
            return new(generated, promptTokens, outputTokens, ProviderNameFor(config.Provider), config.Model,
                (int)started.ElapsedMilliseconds, false, request.CorrelationId ?? Guid.NewGuid().ToString("N"));
        }
        if (!root.TryGetProperty("choices", out var choices) || choices.GetArrayLength() == 0)
            throw new InvalidOperationException("Provider-compatible API phản hồi không có choices.");
        var body = choices[0].GetProperty("message").GetProperty("content");
        var content = body.ValueKind == JsonValueKind.String ? body.GetString() ?? "" : "";
        if (string.IsNullOrWhiteSpace(content)) throw new InvalidOperationException("Provider không trả về nội dung văn bản; model có thể không hỗ trợ chat completion.");
        int? inputTokens = null, completionTokens = null;
        if (root.TryGetProperty("usage", out var usageData))
        {
            if (usageData.TryGetProperty("prompt_tokens", out var prompt)) inputTokens = prompt.GetInt32();
            if (usageData.TryGetProperty("completion_tokens", out var generatedTokens)) completionTokens = generatedTokens.GetInt32();
        }
        return new(content, inputTokens, completionTokens, ProviderNameFor(config.Provider), config.Model,
            (int)started.ElapsedMilliseconds, false, request.CorrelationId ?? Guid.NewGuid().ToString("N"));
    }

    private static HttpRequestMessage BuildCompatibleRequest(AiProviderRuntimeConfiguration config, LlmCompletionRequest input)
    {
        var baseUrl = config.Provider == "openrouter" ? "https://openrouter.ai/api/v1" : "https://api.openai.com/v1";
        var messages = new List<object>();
        if (!string.IsNullOrWhiteSpace(input.SystemPrompt)) messages.Add(new { role = "system", content = input.SystemPrompt });
        messages.AddRange(input.Messages.Select(x => (object)new { role = x.Role, content = x.Content }));
        var isReasoningModel = config.Provider == "openai" && (config.Model.StartsWith("o1", StringComparison.OrdinalIgnoreCase) ||
            config.Model.StartsWith("o3", StringComparison.OrdinalIgnoreCase) || config.Model.Contains("reasoner", StringComparison.OrdinalIgnoreCase));
        var payloadFields = new Dictionary<string, object> { ["model"] = config.Model, ["messages"] = messages };
        if (isReasoningModel) payloadFields["max_completion_tokens"] = Math.Clamp(input.MaxTokens, 16, 8192);
        else
        {
            payloadFields["max_tokens"] = Math.Clamp(input.MaxTokens, 16, 8192);
            payloadFields["temperature"] = Math.Clamp(input.Temperature, 0, 2);
        }
        var payload = JsonSerializer.Serialize(payloadFields);
        var message = new HttpRequestMessage(HttpMethod.Post, $"{baseUrl}/chat/completions")
        { Content = new StringContent(payload, Encoding.UTF8, "application/json") };
        message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", config.ApiKey);
        return message;
    }

    private static HttpRequestMessage BuildGeminiRequest(AiProviderRuntimeConfiguration config, LlmCompletionRequest input)
    {
        var parts = input.Messages.Select(x => new { role = x.Role == "assistant" ? "model" : "user", parts = new[] { new { text = x.Content } } }).ToArray();
        var payload = JsonSerializer.Serialize(new
        {
            systemInstruction = string.IsNullOrWhiteSpace(input.SystemPrompt) ? null : new { parts = new[] { new { text = input.SystemPrompt } } },
            contents = parts,
            generationConfig = new { temperature = Math.Clamp(input.Temperature, 0, 2), maxOutputTokens = Math.Clamp(input.MaxTokens, 16, 8192) }
        }, new JsonSerializerOptions { DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull });
        var message = new HttpRequestMessage(HttpMethod.Post,
            $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(config.Model)}:generateContent")
        { Content = new StringContent(payload, Encoding.UTF8, "application/json") };
        message.Headers.Add("x-goog-api-key", config.ApiKey);
        return message;
    }

    private static string ProviderNameFor(string provider) => provider switch { "gemini" => "Gemini", "openrouter" => "OpenRouter", _ => "OpenAI" };
}
