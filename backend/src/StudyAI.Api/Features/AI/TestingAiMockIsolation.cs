using System.Net;
using System.Net.Http.Headers;

namespace StudyAI.Features.AI;

public static class TestingAiMockHandlerFactory
{
    public const string DefaultQaCredential = "qa-mock-studyai-token";
    public const string QaCredentialPrefix = "qa-mock-";

    public static HttpMessageHandler CreatePrimaryHandler(IHostEnvironment environment, IConfiguration configuration)
    {
        if (!environment.IsEnvironment("Testing"))
        {
            return new HttpClientHandler();
        }

        var mockBaseUrl = configuration["AiProviders:MockBaseUrl"];
        if (!TryValidateMockBaseUri(mockBaseUrl, out var mockUri, out var failureReason))
        {
            return new TestingAiFailClosedHandler(failureReason);
        }

        var qaCredential = ResolveQaCredential(configuration["AiProviders:MockCredential"]);
        return new TestingLoopbackRewriteHandler(mockUri, qaCredential);
    }

    public static bool TryValidateMockBaseUri(string? mockBaseUrl, out Uri mockUri, out string failureReason)
    {
        mockUri = null!;
        if (string.IsNullOrWhiteSpace(mockBaseUrl))
        {
            failureReason = "AiProviders:MockBaseUrl is not configured in Testing.";
            return false;
        }

        if (!Uri.TryCreate(mockBaseUrl.Trim(), UriKind.Absolute, out var parsed))
        {
            failureReason = "AiProviders:MockBaseUrl is not a valid absolute URI.";
            return false;
        }

        if (!string.Equals(parsed.Scheme, Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(parsed.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
        {
            failureReason = $"AiProviders:MockBaseUrl scheme '{parsed.Scheme}' is not supported; only HTTP/HTTPS are allowed.";
            return false;
        }

        if (parsed.IsUnc || !parsed.IsLoopback)
        {
            failureReason = "AiProviders:MockBaseUrl must target a loopback address.";
            return false;
        }

        if (!string.IsNullOrEmpty(parsed.UserInfo) || !string.IsNullOrEmpty(parsed.Query) || !string.IsNullOrEmpty(parsed.Fragment))
        {
            failureReason = "AiProviders:MockBaseUrl must not contain userinfo, query, or fragment.";
            return false;
        }

        mockUri = parsed;
        failureReason = string.Empty;
        return true;
    }

    public static string ResolveQaCredential(string? configuredCredential)
    {
        if (!string.IsNullOrWhiteSpace(configuredCredential) &&
            IsQaMockCredential(configuredCredential.Trim()))
        {
            return configuredCredential.Trim();
        }

        return DefaultQaCredential;
    }

    public static bool IsQaMockCredential(string? credential) =>
        !string.IsNullOrWhiteSpace(credential) &&
        credential.Trim().StartsWith(QaCredentialPrefix, StringComparison.Ordinal);
}

public sealed class TestingAiFailClosedHandler(string reason) : HttpMessageHandler
{
    public string Reason { get; } = reason;

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
        throw new InvalidOperationException($"Testing AI mock isolation blocked external AI request: {Reason}");
}

public sealed class TestingLoopbackRewriteHandler : HttpClientHandler
{
    private readonly Uri _mockBaseUri;
    private readonly string _qaCredential;

    public TestingLoopbackRewriteHandler(Uri mockBaseUri, string qaCredential = TestingAiMockHandlerFactory.DefaultQaCredential)
    {
        if (!TestingAiMockHandlerFactory.TryValidateMockBaseUri(mockBaseUri.ToString(), out var validated, out var reason))
        {
            throw new ArgumentException(reason, nameof(mockBaseUri));
        }

        if (!TestingAiMockHandlerFactory.IsQaMockCredential(qaCredential))
        {
            throw new ArgumentException("QA mock credential must use the 'qa-mock-' prefix.", nameof(qaCredential));
        }

        _mockBaseUri = validated;
        _qaCredential = qaCredential;
        AllowAutoRedirect = false;
        UseCookies = false;
        UseProxy = false;
        UseDefaultCredentials = false;
    }

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        if (request.RequestUri is null)
        {
            throw new InvalidOperationException("Testing AI mock blocked request with null URI.");
        }

        if (!string.Equals(request.RequestUri.Scheme, Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(request.RequestUri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException($"Testing AI mock blocked unsupported request scheme '{request.RequestUri.Scheme}'.");
        }

        if (!string.IsNullOrEmpty(request.RequestUri.UserInfo) || !string.IsNullOrEmpty(request.RequestUri.Query) || !string.IsNullOrEmpty(request.RequestUri.Fragment))
        {
            throw new InvalidOperationException("Testing AI mock blocked URI credentials, query, or fragment.");
        }
        EnforceAndSanitizeCredentials(request);

        var rewritten = new UriBuilder(request.RequestUri)
        {
            Scheme = _mockBaseUri.Scheme,
            Host = _mockBaseUri.Host,
            Port = _mockBaseUri.Port
        }.Uri;

        if (!rewritten.IsLoopback ||
            (!string.Equals(rewritten.Scheme, Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase) &&
             !string.Equals(rewritten.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase)) ||
            !string.Equals(rewritten.Host, _mockBaseUri.Host, StringComparison.OrdinalIgnoreCase) ||
            rewritten.Port != _mockBaseUri.Port)
        {
            throw new InvalidOperationException("Testing AI mock blocked request escaping loopback mock.");
        }

        request.RequestUri = rewritten;
        request.Headers.Host = null;

        var response = await base.SendAsync(request, cancellationToken);
        if ((int)response.StatusCode >= 300 && (int)response.StatusCode < 400)
        {
            var statusCode = (int)response.StatusCode;
            response.Dispose();
            throw new HttpRequestException($"Testing AI mock blocked HTTP redirect ({statusCode}) to prevent escaping loopback.");
        }

        return response;
    }

    private void EnforceAndSanitizeCredentials(HttpRequestMessage request)
    {
        string[] allowedHeaders = ["Authorization", "x-goog-api-key"];
        if (request.Headers.Any(header => !allowedHeaders.Contains(header.Key, StringComparer.OrdinalIgnoreCase)) ||
            (request.Content is not null && request.Content.Headers.Any(header => !string.Equals(header.Key, "Content-Type", StringComparison.OrdinalIgnoreCase) && !string.Equals(header.Key, "Content-Length", StringComparison.OrdinalIgnoreCase))))
        {
            throw new InvalidOperationException("Testing AI mock blocked an unexpected request header.");
        }
        var hasAuthorization = request.Headers.Authorization is not null;
        var hasGoogleKey = request.Headers.TryGetValues("x-goog-api-key", out var googleKeyValues);

        if (hasAuthorization)
        {
            var auth = request.Headers.Authorization!;
            if (!string.Equals(auth.Scheme, "Bearer", StringComparison.OrdinalIgnoreCase) ||
                !IsPermittedQaToken(auth.Parameter))
            {
                throw new InvalidOperationException("Testing AI mock rejected non-QA Authorization credential.");
            }
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _qaCredential);
        }

        if (hasGoogleKey)
        {
            var keyList = googleKeyValues?.ToArray() ?? [];
            if (keyList.Length != 1 || !IsPermittedQaToken(keyList[0]))
            {
                throw new InvalidOperationException("Testing AI mock rejected non-QA x-goog-api-key credential.");
            }
            request.Headers.Remove("x-goog-api-key");
            request.Headers.Add("x-goog-api-key", _qaCredential);
        }
    }

    private bool IsPermittedQaToken(string? token) =>
        TestingAiMockHandlerFactory.IsQaMockCredential(token) ||
        string.Equals(token?.Trim(), _qaCredential, StringComparison.Ordinal);
}
