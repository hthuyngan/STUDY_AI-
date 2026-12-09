using System.Net;
using System.Net.Http.Headers;
using System.Net.Sockets;
using System.Text;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using StudyAI.Features.AI;
using Xunit;

namespace StudyAI.UnitTests;

public sealed class TestingAiMockIsolationTests
{
    private sealed class TestHostEnvironment(string environmentName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = environmentName;
        public string ApplicationName { get; set; } = "StudyAI.UnitTests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private static IConfiguration BuildConfig(string? mockBaseUrl, string? mockCredential = null)
    {
        var dict = new Dictionary<string, string?>();
        if (mockBaseUrl is not null) dict["AiProviders:MockBaseUrl"] = mockBaseUrl;
        if (mockCredential is not null) dict["AiProviders:MockCredential"] = mockCredential;
        return new ConfigurationBuilder().AddInMemoryCollection(dict).Build();
    }

    [Theory]
    [InlineData("Development")]
    [InlineData("Production")]
    [InlineData("Staging")]
    public void NonTestingEnvironment_DoesNotRewriteOrFailClosed(string envName)
    {
        using var handler = TestingAiMockHandlerFactory.CreatePrimaryHandler(
            new TestHostEnvironment(envName),
            BuildConfig("http://127.0.0.1:8011"));

        Assert.IsType<HttpClientHandler>(handler);
        Assert.IsNotType<TestingLoopbackRewriteHandler>(handler);
        Assert.IsNotType<TestingAiFailClosedHandler>(handler);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("not-a-valid-uri")]
    [InlineData("https://api.openai.com/v1")]
    [InlineData("http://192.168.1.50:8011")]
    [InlineData("ftp://127.0.0.1:8011")]
    [InlineData("file:///C:/mock")]
    [InlineData("http://user:pass@127.0.0.1:8011")]
    [InlineData("http://127.0.0.1:8011/?key=secret")]
    public async Task TestingEnvironment_MissingOrInvalidMockConfig_FailsClosed(string? mockBaseUrl)
    {
        using var handler = TestingAiMockHandlerFactory.CreatePrimaryHandler(
            new TestHostEnvironment("Testing"),
            BuildConfig(mockBaseUrl));

        var failClosed = Assert.IsType<TestingAiFailClosedHandler>(handler);
        using var client = new HttpClient(failClosed);
        using var request = new HttpRequestMessage(HttpMethod.Get, "https://api.openai.com/v1/models");

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() => client.SendAsync(request));
        Assert.Contains("blocked external AI request", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Theory]
    [InlineData("http://127.0.0.1:8011")]
    [InlineData("http://localhost:8011")]
    [InlineData("https://127.0.0.1:8443")]
    public void TestingEnvironment_ValidLoopbackHttpOrHttps_CreatesRewriteHandlerWithRedirectsDisabled(string mockBaseUrl)
    {
        using var handler = TestingAiMockHandlerFactory.CreatePrimaryHandler(
            new TestHostEnvironment("Testing"),
            BuildConfig(mockBaseUrl));

        var rewriteHandler = Assert.IsType<TestingLoopbackRewriteHandler>(handler);
        Assert.False(rewriteHandler.AllowAutoRedirect);
        Assert.False(rewriteHandler.UseCookies);
        Assert.False(rewriteHandler.UseProxy);
        Assert.False(rewriteHandler.UseDefaultCredentials);
    }

    [Theory]
    [InlineData("https://api.openai.com/v1/models?key=secret", false)]
    [InlineData("https://user:secret@api.openai.com/v1/models", false)]
    [InlineData("https://api.openai.com/v1/models", true)]
    public async Task TestingEnvironment_UnexpectedCredentialChannels_AreRejected(string url, bool customHeader)
    {
        using var handler = TestingAiMockHandlerFactory.CreatePrimaryHandler(new TestHostEnvironment("Testing"), BuildConfig("http://127.0.0.1:1"));
        using var client = new HttpClient(handler);
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        if (customHeader) request.Headers.Add("x-api-key", "secret");
        await Assert.ThrowsAsync<InvalidOperationException>(() => client.SendAsync(request));
    }

    [Fact]
    public async Task TestingEnvironment_ValidLoopback_RewritesUriAndEnforcesQaCredential()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;

        string? capturedRequest = null;
        var serverTask = Task.Run(async () =>
        {
            using var socket = await listener.AcceptTcpClientAsync();
            await using var stream = socket.GetStream();
            var buffer = new byte[4096];
            var read = await stream.ReadAsync(buffer);
            capturedRequest = Encoding.UTF8.GetString(buffer, 0, read);
            var body = "{\"data\":[{\"id\":\"mock-model\"}]}";
            var response = $"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {Encoding.UTF8.GetByteCount(body)}\r\nConnection: close\r\n\r\n{body}";
            await stream.WriteAsync(Encoding.UTF8.GetBytes(response));
        });

        using var handler = TestingAiMockHandlerFactory.CreatePrimaryHandler(
            new TestHostEnvironment("Testing"),
            BuildConfig($"http://127.0.0.1:{port}", "qa-mock-g05-fixed"));
        using var client = new HttpClient(handler);
        using var request = new HttpRequestMessage(HttpMethod.Get, "https://api.openai.com/v1/models");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", "qa-mock-caller-token");

        using var resp = await client.SendAsync(request);
        await serverTask;

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        Assert.NotNull(capturedRequest);
        Assert.Contains("GET /v1/models HTTP/1.1", capturedRequest, StringComparison.Ordinal);
        Assert.Contains("Authorization: Bearer qa-mock-g05-fixed", capturedRequest, StringComparison.Ordinal);
        Assert.DoesNotContain("qa-mock-caller-token", capturedRequest, StringComparison.Ordinal);
        Assert.DoesNotContain("api.openai.com", capturedRequest, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task TestingEnvironment_RealProxySinkReceivesNoRequests()
    {
        using var mock = new TcpListener(IPAddress.Loopback, 0);
        using var proxy = new TcpListener(IPAddress.Loopback, 0);
        mock.Start(); proxy.Start();
        var mockPort = ((IPEndPoint)mock.LocalEndpoint).Port;
        var proxyPort = ((IPEndPoint)proxy.LocalEndpoint).Port;
        var previous = HttpClient.DefaultProxy;
        try
        {
            HttpClient.DefaultProxy = new WebProxy($"http://127.0.0.1:{proxyPort}") { BypassProxyOnLocal = false };
            var sink = Task.Run(async () => {
                using var socket = await mock.AcceptTcpClientAsync();
                await using var stream = socket.GetStream();
                var buffer = new byte[4096];
                var read = await stream.ReadAsync(buffer);
                await stream.WriteAsync(Encoding.UTF8.GetBytes("HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{}"));
                return Encoding.UTF8.GetString(buffer, 0, read);
            });
            using var handler = TestingAiMockHandlerFactory.CreatePrimaryHandler(new TestHostEnvironment("Testing"), BuildConfig($"http://127.0.0.1:{mockPort}", "qa-mock-proxy-test"));
            using var client = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(5) };
            using var request = new HttpRequestMessage(HttpMethod.Get, "https://example.invalid/v1/models");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", "qa-mock-caller");
            using var response = await client.SendAsync(request);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Contains("GET /v1/models", await sink);
            Assert.False(proxy.Pending());
        }
        finally { HttpClient.DefaultProxy = previous; }
    }

    [Theory]
    [InlineData("Bearer", "sk-live-not-allowed-key")]
    [InlineData("Bearer", "real-production-secret")]
    [InlineData("x-goog-api-key", "AIzaSyDummyRealPattern123")]
    public async Task TestingEnvironment_NonQaCredential_IsRejectedBeforeNetworkCall(string scheme, string secret)
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        var sinkHit = false;
        _ = Task.Run(async () =>
        {
            try
            {
                using var socket = await listener.AcceptTcpClientAsync();
                sinkHit = true;
            }
            catch { }
        });

        using var handler = TestingAiMockHandlerFactory.CreatePrimaryHandler(
            new TestHostEnvironment("Testing"),
            BuildConfig($"http://127.0.0.1:{port}"));
        using var client = new HttpClient(handler);
        using var request = new HttpRequestMessage(HttpMethod.Get, "https://api.openai.com/v1/models");
        if (scheme == "Bearer")
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", secret);
        }
        else
        {
            request.Headers.Add("x-goog-api-key", secret);
        }

        await Assert.ThrowsAsync<InvalidOperationException>(() => client.SendAsync(request));
        Assert.False(sinkHit);
    }

    [Theory]
    [InlineData(302)]
    [InlineData(307)]
    public async Task TestingEnvironment_RedirectResponse_IsBlockedAndNotFollowed(int statusCode)
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;

        var serverTask = Task.Run(async () =>
        {
            using var socket = await listener.AcceptTcpClientAsync();
            await using var stream = socket.GetStream();
            var buffer = new byte[4096];
            _ = await stream.ReadAsync(buffer);
            var response = $"HTTP/1.1 {statusCode} Redirect\r\nLocation: https://external.invalid/escape\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
            await stream.WriteAsync(Encoding.UTF8.GetBytes(response));
        });

        using var handler = TestingAiMockHandlerFactory.CreatePrimaryHandler(
            new TestHostEnvironment("Testing"),
            BuildConfig($"http://127.0.0.1:{port}"));
        using var client = new HttpClient(handler);
        using var request = new HttpRequestMessage(HttpMethod.Get, "https://api.openai.com/v1/models");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", "qa-mock-redirect-test");

        var ex = await Assert.ThrowsAsync<HttpRequestException>(() => client.SendAsync(request));
        await serverTask;
        Assert.Contains($"HTTP redirect ({statusCode})", ex.Message, StringComparison.Ordinal);
    }
}
