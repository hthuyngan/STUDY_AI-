using System.Globalization;
using System.Runtime.Versioning;
using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Text.Json;

namespace StudyAI.Features.Payments;

public interface ISePaySecretProtector
{
    string Protect(string plaintext);
    string Unprotect(string protectedValue);
}

[SupportedOSPlatform("windows")]
public sealed class DpapiCurrentUserSecretProtector : ISePaySecretProtector
{
    private static readonly byte[] Entropy = Encoding.UTF8.GetBytes("StudyAI.SePay.LiveToken.v1");

    public string Protect(string plaintext)
    {
        if (string.IsNullOrWhiteSpace(plaintext))
            throw new ArgumentException("API token cannot be empty.", nameof(plaintext));
        var bytes = Encoding.UTF8.GetBytes(plaintext.Trim());
        var protectedBytes = ProtectedData.Protect(bytes, Entropy, DataProtectionScope.CurrentUser);
        return Convert.ToBase64String(protectedBytes);
    }

    public string Unprotect(string protectedValue)
    {
        if (string.IsNullOrWhiteSpace(protectedValue))
            throw new CryptographicException("Protected API token is empty.");
        var protectedBytes = Convert.FromBase64String(protectedValue.Trim());
        var bytes = ProtectedData.Unprotect(protectedBytes, Entropy, DataProtectionScope.CurrentUser);
        return Encoding.UTF8.GetString(bytes);
    }
}

public sealed record SePayRuntimeSettings(
    bool Enabled,
    string? ApiToken,
    Guid BankAccountId,
    string ExpectedAccountNumber,
    string BankBin,
    string BankName,
    string AccountHolder,
    DateTimeOffset StartFrom,
    bool TokenDecryptionFailed,
    DateTimeOffset? UpdatedAt)
{
    public bool HasToken => !string.IsNullOrWhiteSpace(ApiToken) && !TokenDecryptionFailed;
    public bool IsConnected => HasToken && BankAccountId != Guid.Empty && !string.IsNullOrWhiteSpace(ExpectedAccountNumber);

    public static SePayRuntimeSettings Empty { get; } = new(
        Enabled: false,
        ApiToken: null,
        BankAccountId: Guid.Empty,
        ExpectedAccountNumber: string.Empty,
        BankBin: string.Empty,
        BankName: string.Empty,
        AccountHolder: string.Empty,
        StartFrom: DateTimeOffset.UtcNow,
        TokenDecryptionFailed: false,
        UpdatedAt: null);
}

public sealed class SePayLocalConfigStore
{
    private sealed class PersistedConfig
    {
        public bool Enabled { get; set; }
        public string? EncryptedApiToken { get; set; }
        public Guid BankAccountId { get; set; }
        public string ExpectedAccountNumber { get; set; } = string.Empty;
        public string BankBin { get; set; } = string.Empty;
        public string BankName { get; set; } = string.Empty;
        public string AccountHolder { get; set; } = string.Empty;
        public DateTimeOffset StartFrom { get; set; }
        public DateTimeOffset UpdatedAt { get; set; }
    }

    private readonly string _filePath;
    private readonly ISePaySecretProtector _protector;

    public SePayLocalConfigStore(string? filePath = null, ISePaySecretProtector? protector = null)
    {
        _filePath = string.IsNullOrWhiteSpace(filePath) ? GetDefaultFilePath() : filePath;
        _protector = protector ?? CreateDefaultProtector();
    }

    public string FilePath => _filePath;

    public static string GetDefaultFilePath()
    {
        var baseDir = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        if (string.IsNullOrWhiteSpace(baseDir))
            baseDir = Path.GetTempPath();
        return Path.Combine(baseDir, "StudyAI", "sepay-live-config.json");
    }

    private static ISePaySecretProtector CreateDefaultProtector()
    {
        if (OperatingSystem.IsWindows())
            return new DpapiCurrentUserSecretProtector();
        throw new PlatformNotSupportedException("SePay local DPAPI secret storage requires Windows.");
    }

    public SePayRuntimeSettings Load()
    {
        if (!File.Exists(_filePath))
            return SePayRuntimeSettings.Empty;

        try
        {
            var json = File.ReadAllText(_filePath, Encoding.UTF8);
            var persisted = JsonSerializer.Deserialize<PersistedConfig>(json);
            if (persisted is null)
                return SePayRuntimeSettings.Empty;

            if (string.IsNullOrWhiteSpace(persisted.EncryptedApiToken))
            {
                return new SePayRuntimeSettings(
                    Enabled: false,
                    ApiToken: null,
                    BankAccountId: persisted.BankAccountId,
                    ExpectedAccountNumber: persisted.ExpectedAccountNumber ?? string.Empty,
                    BankBin: persisted.BankBin ?? string.Empty,
                    BankName: persisted.BankName ?? string.Empty,
                    AccountHolder: persisted.AccountHolder ?? string.Empty,
                    StartFrom: persisted.StartFrom == default ? DateTimeOffset.UtcNow : persisted.StartFrom,
                    TokenDecryptionFailed: false,
                    UpdatedAt: persisted.UpdatedAt == default ? null : persisted.UpdatedAt);
            }

            try
            {
                var token = _protector.Unprotect(persisted.EncryptedApiToken);
                return new SePayRuntimeSettings(
                    Enabled: persisted.Enabled,
                    ApiToken: token,
                    BankAccountId: persisted.BankAccountId,
                    ExpectedAccountNumber: persisted.ExpectedAccountNumber ?? string.Empty,
                    BankBin: persisted.BankBin ?? string.Empty,
                    BankName: persisted.BankName ?? string.Empty,
                    AccountHolder: persisted.AccountHolder ?? string.Empty,
                    StartFrom: persisted.StartFrom == default ? DateTimeOffset.UtcNow : persisted.StartFrom,
                    TokenDecryptionFailed: false,
                    UpdatedAt: persisted.UpdatedAt == default ? null : persisted.UpdatedAt);
            }
            catch (Exception ex) when (ex is CryptographicException or FormatException)
            {
                // Fail closed when DPAPI decryption fails; never keep partial/broken state active.
                return new SePayRuntimeSettings(
                    Enabled: false,
                    ApiToken: null,
                    BankAccountId: persisted.BankAccountId,
                    ExpectedAccountNumber: persisted.ExpectedAccountNumber ?? string.Empty,
                    BankBin: persisted.BankBin ?? string.Empty,
                    BankName: persisted.BankName ?? string.Empty,
                    AccountHolder: persisted.AccountHolder ?? string.Empty,
                    StartFrom: persisted.StartFrom == default ? DateTimeOffset.UtcNow : persisted.StartFrom,
                    TokenDecryptionFailed: true,
                    UpdatedAt: persisted.UpdatedAt == default ? null : persisted.UpdatedAt);
            }
        }
        catch (Exception ex) when (ex is JsonException or IOException or UnauthorizedAccessException)
        {
            return SePayRuntimeSettings.Empty with { TokenDecryptionFailed = true };
        }
    }

    public void Save(SePayRuntimeSettings settings)
    {
        var dir = Path.GetDirectoryName(_filePath);
        if (!string.IsNullOrWhiteSpace(dir))
            Directory.CreateDirectory(dir);

        var encrypted = string.IsNullOrWhiteSpace(settings.ApiToken)
            ? null
            : _protector.Protect(settings.ApiToken);

        var payload = new PersistedConfig
        {
            Enabled = settings.Enabled && !string.IsNullOrWhiteSpace(encrypted),
            EncryptedApiToken = encrypted,
            BankAccountId = settings.BankAccountId,
            ExpectedAccountNumber = settings.ExpectedAccountNumber.Trim(),
            BankBin = settings.BankBin.Trim(),
            BankName = settings.BankName.Trim(),
            AccountHolder = settings.AccountHolder.Trim(),
            StartFrom = settings.StartFrom == default ? DateTimeOffset.UtcNow : settings.StartFrom,
            UpdatedAt = DateTimeOffset.UtcNow,
        };

        var json = JsonSerializer.Serialize(payload, new JsonSerializerOptions { WriteIndented = true });
        File.WriteAllText(_filePath, json, Encoding.UTF8);
        RestrictFileAccessToCurrentUser(_filePath);
    }

    public void Delete()
    {
        if (File.Exists(_filePath))
            File.Delete(_filePath);
    }

    private static void RestrictFileAccessToCurrentUser(string path)
    {
        if (!OperatingSystem.IsWindows())
            return;

        try
        {
            var identity = WindowsIdentity.GetCurrent().User;
            if (identity is null)
                return;

            var fileInfo = new FileInfo(path);
            var security = new FileSecurity();
            security.SetAccessRuleProtection(isProtected: true, preserveInheritance: false);
            security.AddAccessRule(new FileSystemAccessRule(
                identity,
                FileSystemRights.FullControl,
                AccessControlType.Allow));
            fileInfo.SetAccessControl(security);
        }
        catch (UnauthorizedAccessException)
        {
            // Best-effort hardening when running under restricted contexts.
        }
        catch (PlatformNotSupportedException)
        {
        }
    }
}

public sealed class SePayRuntimeConfigProvider
{
    private readonly object _sync = new();
    private readonly IConfiguration _config;
    private readonly IHostEnvironment _env;
    private readonly SePayLocalConfigStore? _store;
    private SePayRuntimeSettings _cached;
    private CancellationTokenSource _wakeCts = new();

    public SePayRuntimeConfigProvider(
        IConfiguration config,
        IHostEnvironment env,
        SePayLocalConfigStore? store = null)
    {
        _config = config;
        _env = env;
        _store = store ?? (env.IsEnvironment("Testing") ? null : new SePayLocalConfigStore());
        _cached = LoadInitial();
    }

    private SePayRuntimeSettings LoadInitial()
    {
        if (_store is not null)
        {
            var stored = _store.Load();
            if (stored.IsConnected || stored.TokenDecryptionFailed)
                return stored;
        }

        return LoadFromConfiguration();
    }

    private SePayRuntimeSettings LoadFromConfiguration()
    {
        var section = _config.GetSection("PaymentProviders:SePay:Polling");
        var enabled = section.GetValue<bool>("Enabled");
        var token = section["ApiToken"];
        var expected = _config["PaymentProviders:SePay:ExpectedAccountNumber"] ?? string.Empty;
        _ = Guid.TryParse(section["BankAccountId"], out var accountId);
        var hasStart = DateTimeOffset.TryParse(section["StartFrom"], CultureInfo.InvariantCulture, DateTimeStyles.None, out var start);
        return new SePayRuntimeSettings(
            Enabled: enabled,
            ApiToken: string.IsNullOrWhiteSpace(token) ? null : token.Trim(),
            BankAccountId: accountId,
            ExpectedAccountNumber: expected.Trim(),
            BankBin: string.Empty,
            BankName: string.Empty,
            AccountHolder: string.Empty,
            StartFrom: hasStart ? start : DateTimeOffset.UtcNow,
            TokenDecryptionFailed: false,
            UpdatedAt: null);
    }

    public SePayRuntimeSettings GetCurrent()
    {
        lock (_sync)
        {
            // In Testing, allow configuration overrides used by integration tests when no local store exists.
            if (_env.IsEnvironment("Testing") && _store is null)
                return LoadFromConfiguration();
            return _cached;
        }
    }

    public SePayRuntimeSettings SaveAndActivate(
        string? newApiToken,
        Guid bankAccountId,
        string expectedAccountNumber,
        string bankBin,
        string bankName,
        string accountHolder,
        bool enabled)
    {
        lock (_sync)
        {
            var effectiveToken = !string.IsNullOrWhiteSpace(newApiToken)
                ? newApiToken.Trim()
                : _cached.ApiToken;

            if (string.IsNullOrWhiteSpace(effectiveToken))
                throw new InvalidOperationException("Chưa có API Token SePay.");

            var startFrom = _cached.IsConnected && _cached.BankAccountId == bankAccountId
                ? _cached.StartFrom
                : DateTimeOffset.UtcNow.AddMinutes(-5);

            var next = new SePayRuntimeSettings(
                Enabled: enabled,
                ApiToken: effectiveToken,
                BankAccountId: bankAccountId,
                ExpectedAccountNumber: expectedAccountNumber.Trim(),
                BankBin: bankBin.Trim(),
                BankName: bankName.Trim(),
                AccountHolder: accountHolder.Trim(),
                StartFrom: startFrom,
                TokenDecryptionFailed: false,
                UpdatedAt: DateTimeOffset.UtcNow);

            _store?.Save(next);
            _cached = next;
            TriggerWakeLocked();
            return next;
        }
    }

    public SePayRuntimeSettings SetEnabled(bool enabled)
    {
        lock (_sync)
        {
            if (!_cached.IsConnected)
                throw new InvalidOperationException("Chưa có kết nối SePay hợp lệ để kích hoạt hoặc tạm dừng.");

            var next = _cached with { Enabled = enabled, UpdatedAt = DateTimeOffset.UtcNow };
            _store?.Save(next);
            _cached = next;
            TriggerWakeLocked();
            return next;
        }
    }

    public void Disconnect()
    {
        lock (_sync)
        {
            _store?.Delete();
            _cached = SePayRuntimeSettings.Empty;
            TriggerWakeLocked();
        }
    }

    public CancellationToken GetWakeToken()
    {
        lock (_sync)
            return _wakeCts.Token;
    }

    public void TriggerImmediatePoll()
    {
        lock (_sync)
            TriggerWakeLocked();
    }

    private void TriggerWakeLocked()
    {
        var previous = _wakeCts;
        _wakeCts = new CancellationTokenSource();
        try { previous.Cancel(); }
        catch (ObjectDisposedException) { }
        finally { previous.Dispose(); }
    }
}
