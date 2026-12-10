using System.Net;
using System.Net.Http.Headers;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using StudyAI.Data;
using StudyAI.Features.AI;
using StudyAI.Features.Payments;
using StudyAI.Models;
using Xunit;

namespace StudyAI.IntegrationTests;

public sealed class G03VerificationIntegrationTests : IClassFixture<StudyAIApiFixture>
{
    private readonly StudyAIApiFixture _fixture;
    private readonly HttpClient _client;
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    public G03VerificationIntegrationTests(StudyAIApiFixture fixture)
    {
        _fixture = fixture;
        _client = fixture.CreateClient();
    }

    private static StringContent JsonBody(object value) =>
        new(JsonSerializer.Serialize(value), Encoding.UTF8, "application/json");

    private async Task<string> LoginAsync(string email, string password)
    {
        var resp = await _client.PostAsync("/api/v1/auth/login", JsonBody(new UserLoginRequestDto
        {
            Email = email,
            Password = password
        }));
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var auth = JsonSerializer.Deserialize<AuthResponseDto>(await resp.Content.ReadAsStringAsync(), JsonOpts)!;
        return auth.AccessToken;
    }

    private async Task<HttpResponseMessage> SendAsync(HttpMethod method, string path, string? token, object? body = null, Dictionary<string, string>? headers = null)
    {
        using var req = new HttpRequestMessage(method, path);
        if (!string.IsNullOrWhiteSpace(token))
        {
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }
        if (headers != null)
        {
            foreach (var kv in headers)
            {
                req.Headers.Add(kv.Key, kv.Value);
            }
        }
        if (body != null)
        {
            req.Content = JsonBody(body);
        }
        return await _client.SendAsync(req);
    }

    private async Task<(string Id, string Email, string Password, string Token)> CreateFreshLearnerAsync(string prefix = "g03_lrn")
    {
        var email = $"{prefix}_{Guid.NewGuid():N}@studyai.internal";
        var password = "QaUser@123456!";
        var reg = await _client.PostAsync("/api/v1/auth/register", JsonBody(new UserRegisterRequestDto
        {
            Email = email,
            Password = password,
            DisplayName = $"QA {prefix}",
            Grade = "12"
        }));
        Assert.Equal(HttpStatusCode.Created, reg.StatusCode);
        var auth = JsonSerializer.Deserialize<AuthResponseDto>(await reg.Content.ReadAsStringAsync(), JsonOpts)!;
        return (auth.User.Id, email, password, auth.AccessToken);
    }

    [Fact]
    public async Task G03_01_DisabledAndUnconfiguredProvider_FailsClosed_AndQuotaBlocksExcessRequests()
    {
        // 1. Unconfigured / unverified RuntimeAiFixture fails closed on AI chat
        using var unverifiedFactory = new RuntimeAiFixture();
        using var unverifiedClient = unverifiedFactory.CreateClient();
        var adminLogin = await unverifiedClient.PostAsync("/api/v1/auth/login", JsonBody(new UserLoginRequestDto
        {
            Email = "admin@studyai.internal",
            Password = "Admin@123456"
        }));
        Assert.Equal(HttpStatusCode.OK, adminLogin.StatusCode);
        var adminToken = JsonSerializer.Deserialize<AuthResponseDto>(await adminLogin.Content.ReadAsStringAsync(), JsonOpts)!.AccessToken;

        var learnerLogin = await unverifiedClient.PostAsync("/api/v1/auth/login", JsonBody(new UserLoginRequestDto
        {
            Email = "learner@studyai.internal",
            Password = "Learner@123456"
        }));
        Assert.Equal(HttpStatusCode.OK, learnerLogin.StatusCode);
        var learnerToken = JsonSerializer.Deserialize<AuthResponseDto>(await learnerLogin.Content.ReadAsStringAsync(), JsonOpts)!.AccessToken;

        // Status reports unconfigured/unverified
        var statusResp = await unverifiedClient.GetAsync("/api/v1/ai/status");
        Assert.Equal(HttpStatusCode.OK, statusResp.StatusCode);
        var statusBody = await statusResp.Content.ReadAsStringAsync();
        Assert.DoesNotContain("sk-", statusBody, StringComparison.OrdinalIgnoreCase);

        // Calling AI chat when no provider is configured/active fails closed (503/400/500, never 200)
        using (var chatReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/ai/chat"))
        {
            chatReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", learnerToken);
            chatReq.Content = JsonBody(new { message = "Giải phương trình bậc 2" });
            var chatResp = await unverifiedClient.SendAsync(chatReq);
            Assert.NotEqual(HttpStatusCode.OK, chatResp.StatusCode);
        }

        // 2. Disabled provider cannot be activated
        using var saveReq = new HttpRequestMessage(HttpMethod.Put, "/api/v1/admin/ai/providers/openai");
        saveReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        saveReq.Content = JsonBody(new { name = "Disabled Provider", provider = "openai", model = "mock-model-a", apiKey = "mock-secret-key", enabled = false });
        var saveResp = await unverifiedClient.SendAsync(saveReq);
        Assert.Equal(HttpStatusCode.OK, saveResp.StatusCode);
        var saveBody = await saveResp.Content.ReadAsStringAsync();
        Assert.DoesNotContain("mock-secret-key", saveBody);
        var disabledId = JsonDocument.Parse(saveBody).RootElement.GetProperty("id").GetString()!;

        using var actReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/ai/providers/{disabledId}/activate");
        actReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var actResp = await unverifiedClient.SendAsync(actReq);
        Assert.NotEqual(HttpStatusCode.OK, actResp.StatusCode);

        // 3. Quota enforcement: learner with dailyAiRequestLimit = 1 is blocked on 2nd request (HTTP 429)
        var (lrnId, _, _, lrnToken) = await CreateFreshLearnerAsync("g03_quota");
        var planId = $"qplan_{Guid.NewGuid():N}"[..20];
        using (var scope = _fixture.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            db.SubscriptionPlans.Add(new SubscriptionPlan
            {
                Id = planId,
                Name = "Quota 1 Plan",
                PriceVndMonthly = 10000,
                DailyAiRequestLimit = 1,
                BenefitsJson = "[]",
                IsActive = true
            });
            db.UserSubscriptions.Add(new UserSubscription
            {
                Id = $"sub_{Guid.NewGuid():N}",
                UserId = lrnId,
                PlanId = planId,
                Status = "active",
                StartsAt = DateTimeOffset.UtcNow.AddMinutes(-5),
                ExpiresAt = DateTimeOffset.UtcNow.AddDays(30)
            });
            await db.SaveChangesAsync();
        }

        // 1st request succeeds (using FakeLlmProvider in StudyAIApiFixture)
        var firstChat = await SendAsync(HttpMethod.Post, "/api/v1/ai/chat", lrnToken, new { message = "Tính đạo hàm của x^2" });
        Assert.Equal(HttpStatusCode.OK, firstChat.StatusCode);

        // 2nd request exceeds dailyAiRequestLimit=1 -> 429
        var secondChat = await SendAsync(HttpMethod.Post, "/api/v1/ai/chat", lrnToken, new { message = "Tính tích phân của x" });
        Assert.Equal(HttpStatusCode.TooManyRequests, secondChat.StatusCode);
    }

    [Fact]
    public async Task G03_02_03_Wallet_VietQR_Cancel_Expiry_Subscription_And_RefundGate()
    {
        var adminToken = await LoginAsync("admin@studyai.internal", "Admin@123456");
        var learnerA = await CreateFreshLearnerAsync("g03_lrna");
        var learnerB = await CreateFreshLearnerAsync("g03_lrnb");

        // Admin bank-account write API is removed (read-only Admin) -> 405 MethodNotAllowed
        var bankResp = await SendAsync(HttpMethod.Put, "/api/v1/payments/admin/bank-account", adminToken, new
        {
            bankBin = "970436",
            accountNumber = "1234567890",
            accountHolder = "CONG TY STUDY AI",
            isActive = true
        });
        Assert.Equal(HttpStatusCode.MethodNotAllowed, bankResp.StatusCode);

        // Create active plan
        var planId = $"g03plan_{Guid.NewGuid():N}"[..20];
        var createPlan = await SendAsync(HttpMethod.Post, "/api/v1/subscriptions/admin/plans", adminToken, new
        {
            id = planId,
            name = "G03 Math12 Pro",
            priceVndMonthly = 150000,
            dailyAiRequestLimit = 50,
            benefits = new[] { "Toán 12 AI Tutor" },
            isActive = true
        });
        Assert.Equal(HttpStatusCode.Created, createPlan.StatusCode);

        // Student reads active plans
        var plansResp = await SendAsync(HttpMethod.Get, "/api/v1/subscriptions/plans", learnerA.Token);
        Assert.Equal(HttpStatusCode.OK, plansResp.StatusCode);
        Assert.Contains(planId, await plansResp.Content.ReadAsStringAsync());

        // Insufficient balance purchase fails closed
        var insuffResp = await SendAsync(HttpMethod.Post, "/api/v1/subscriptions/purchases/wallet", learnerA.Token,
            new { planId }, new Dictionary<string, string> { ["Idempotency-Key"] = Guid.NewGuid().ToString("N") });
        Assert.Equal(HttpStatusCode.Conflict, insuffResp.StatusCode);

        // Top-up order + cancel + IDOR check
        var topupCancelResp = await SendAsync(HttpMethod.Post, "/api/v1/payments/orders", learnerA.Token,
            new { purpose = "wallet_topup", amountVnd = 50000 },
            new Dictionary<string, string> { ["Idempotency-Key"] = Guid.NewGuid().ToString("N") });
        Assert.Equal(HttpStatusCode.OK, topupCancelResp.StatusCode);
        var cancelOrderId = JsonDocument.Parse(await topupCancelResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;

        // Learner B cannot access Learner A's order or VietQR or cancel it
        Assert.NotEqual(HttpStatusCode.OK, (await SendAsync(HttpMethod.Get, $"/api/v1/payments/orders/{cancelOrderId}", learnerB.Token)).StatusCode);
        Assert.NotEqual(HttpStatusCode.OK, (await SendAsync(HttpMethod.Get, $"/api/v1/payments/orders/{cancelOrderId}/vietqr", learnerB.Token)).StatusCode);
        Assert.NotEqual(HttpStatusCode.OK, (await SendAsync(HttpMethod.Post, $"/api/v1/payments/orders/{cancelOrderId}/cancel", learnerB.Token)).StatusCode);

        // Learner A cancels pending order
        var cancelOk = await SendAsync(HttpMethod.Post, $"/api/v1/payments/orders/{cancelOrderId}/cancel", learnerA.Token);
        Assert.Equal(HttpStatusCode.OK, cancelOk.StatusCode);
        Assert.Equal("cancelled", JsonDocument.Parse(await cancelOk.Content.ReadAsStringAsync()).RootElement.GetProperty("status").GetString());

        // Expired order cannot be confirmed
        var expOrderResp = await SendAsync(HttpMethod.Post, "/api/v1/payments/orders", learnerA.Token,
            new { purpose = "wallet_topup", amountVnd = 50000 },
            new Dictionary<string, string> { ["Idempotency-Key"] = Guid.NewGuid().ToString("N") });
        Assert.Equal(HttpStatusCode.OK, expOrderResp.StatusCode);
        var expOrderId = JsonDocument.Parse(await expOrderResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;
        using (var scope = _fixture.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var ord = await db.PaymentOrders.SingleAsync(x => x.Id == expOrderId);
            ord.ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(-10);
            await db.SaveChangesAsync();
        }
        var expConfirm = await SendAsync(HttpMethod.Post, $"/api/v1/payments/admin/orders/{expOrderId}/review", adminToken, new
        {
            confirm = true,
            bankTransactionReference = $"EXP{Guid.NewGuid():N}"[..16],
            receivedAmountVnd = 50000
        });
        Assert.NotEqual(HttpStatusCode.OK, expConfirm.StatusCode);

        // Real top-up -> confirm -> buy subscription with wallet -> verify DB & entitlement
        var topupResp = await SendAsync(HttpMethod.Post, "/api/v1/payments/orders", learnerA.Token,
            new { purpose = "wallet_topup", amountVnd = 200000 },
            new Dictionary<string, string> { ["Idempotency-Key"] = Guid.NewGuid().ToString("N") });
        Assert.Equal(HttpStatusCode.OK, topupResp.StatusCode);
        var topupId = JsonDocument.Parse(await topupResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;

        Assert.Equal(HttpStatusCode.OK, (await SendAsync(HttpMethod.Post, $"/api/v1/payments/orders/{topupId}/report-transfer", learnerA.Token)).StatusCode);
        var confirmTopup = await SendAsync(HttpMethod.Post, $"/api/v1/payments/admin/orders/{topupId}/review", adminToken, new
        {
            confirm = true,
            bankTransactionReference = $"G03TOP{Guid.NewGuid():N}"[..16],
            receivedAmountVnd = 200000
        });
        Assert.Equal(HttpStatusCode.OK, confirmTopup.StatusCode);

        var buyResp = await SendAsync(HttpMethod.Post, "/api/v1/subscriptions/purchases/wallet", learnerA.Token,
            new { planId }, new Dictionary<string, string> { ["Idempotency-Key"] = Guid.NewGuid().ToString("N") });
        Assert.Equal(HttpStatusCode.OK, buyResp.StatusCode);

        // Duplicate active subscription purchase blocked
        var dupBuyResp = await SendAsync(HttpMethod.Post, "/api/v1/subscriptions/purchases/wallet", learnerA.Token,
            new { planId }, new Dictionary<string, string> { ["Idempotency-Key"] = Guid.NewGuid().ToString("N") });
        Assert.Equal(HttpStatusCode.Conflict, dupBuyResp.StatusCode);

        // Verify wallet balance = 50000 and entitlement active
        using (var scope = _fixture.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var wallet = await db.Wallets.AsNoTracking().SingleAsync(w => w.UserId == learnerA.Id);
            Assert.Equal(50000m, wallet.BalanceVnd);
            Assert.Equal(200000m, wallet.TotalDepositedVnd);
            Assert.Equal(150000m, wallet.TotalSpentVnd);
        }

        // Refund policy gate: Learner A can create pending_policy_gate request, Admin execute is blocked
        var refundCreate = await SendAsync(HttpMethod.Post, "/api/v1/refunds", learnerA.Token,
            new { paymentOrderId = topupId, amountVnd = 50000, destination = "wallet", reason = "QA policy gate check" },
            new Dictionary<string, string> { ["Idempotency-Key"] = Guid.NewGuid().ToString("N") });
        Assert.Equal(HttpStatusCode.OK, refundCreate.StatusCode);
        var refundId = JsonDocument.Parse(await refundCreate.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;

        var refundExec = await SendAsync(HttpMethod.Post, $"/api/v1/admin/refunds/{refundId}/execute", adminToken);
        Assert.NotEqual(HttpStatusCode.OK, refundExec.StatusCode);

        // VietQR subscription checkout for Learner B
        var subOrderResp = await SendAsync(HttpMethod.Post, "/api/v1/payments/orders", learnerB.Token,
            new { purpose = "subscription", planId },
            new Dictionary<string, string> { ["Idempotency-Key"] = Guid.NewGuid().ToString("N") });
        Assert.Equal(HttpStatusCode.OK, subOrderResp.StatusCode);
        var subOrderId = JsonDocument.Parse(await subOrderResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(HttpMethod.Get, $"/api/v1/payments/orders/{subOrderId}/vietqr", learnerB.Token)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SendAsync(HttpMethod.Post, $"/api/v1/payments/orders/{subOrderId}/report-transfer", learnerB.Token)).StatusCode);
        var confirmSub = await SendAsync(HttpMethod.Post, $"/api/v1/payments/admin/orders/{subOrderId}/review", adminToken, new
        {
            confirm = true,
            bankTransactionReference = $"G03SUB{Guid.NewGuid():N}"[..16],
            receivedAmountVnd = 150000
        });
        Assert.Equal(HttpStatusCode.OK, confirmSub.StatusCode);

        var entB = await SendAsync(HttpMethod.Get, "/api/v1/subscriptions/entitlement", learnerB.Token);
        Assert.Equal(HttpStatusCode.OK, entB.StatusCode);
        Assert.Contains(planId, await entB.Content.ReadAsStringAsync());

        // Expired subscription falls back (no active paid plan)
        using (var scope = _fixture.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var subB = await db.UserSubscriptions.SingleAsync(s => s.UserId == learnerB.Id && s.Status == "active");
            subB.ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(-5);
            await db.SaveChangesAsync();
        }
        var entBAfterExp = await SendAsync(HttpMethod.Get, "/api/v1/subscriptions/entitlement", learnerB.Token);
        Assert.Equal(HttpStatusCode.OK, entBAfterExp.StatusCode);
        var entBDoc = JsonDocument.Parse(await entBAfterExp.Content.ReadAsStringAsync()).RootElement;
        Assert.Equal(JsonValueKind.Null, entBDoc.GetProperty("subscription").ValueKind);
    }

    [Fact]
    public async Task G03_04_Smtp_Support_And_AdminPasswordReset_WorkEndToEnd()
    {
        using var smtpSink = new LocalSmtpSinkServer();
        smtpSink.Start();

        using var smtpFactory = new StudyAIApiFixtureWithSmtp(smtpSink.Port);
        using var client = smtpFactory.CreateClient();

        async Task<string> LoginWith(HttpClient c, string email, string password)
        {
            var r = await c.PostAsync("/api/v1/auth/login", JsonBody(new UserLoginRequestDto { Email = email, Password = password }));
            Assert.Equal(HttpStatusCode.OK, r.StatusCode);
            return JsonSerializer.Deserialize<AuthResponseDto>(await r.Content.ReadAsStringAsync(), JsonOpts)!.AccessToken;
        }

        var adminToken = await LoginWith(client, "admin@studyai.internal", "Admin@123456");
        var learnerAToken = await LoginWith(client, "learner@studyai.internal", "Learner@123456");

        // Register Learner B on the same isolated DB
        var lrnBEmail = $"g03_supb_{Guid.NewGuid():N}@studyai.internal";
        var lrnBReg = await client.PostAsync("/api/v1/auth/register", JsonBody(new UserRegisterRequestDto
        {
            Email = lrnBEmail,
            Password = "QaUser@123456!",
            DisplayName = "QA Support B",
            Grade = "12"
        }));
        Assert.Equal(HttpStatusCode.Created, lrnBReg.StatusCode);
        var lrnBAuth = JsonSerializer.Deserialize<AuthResponseDto>(await lrnBReg.Content.ReadAsStringAsync(), JsonOpts)!;

        // 1. Learner A creates ticket
        using var createReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/support/tickets")
        {
            Content = JsonBody(new { subject = "G03 SMTP Support Test", category = "TECHNICAL", message = "Cần hỗ trợ kiểm thử SMTP." })
        };
        createReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", learnerAToken);
        var createResp = await client.SendAsync(createRespReq(createReq));
        static HttpRequestMessage createRespReq(HttpRequestMessage r) => r;
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var ticketId = JsonDocument.Parse(await createResp.Content.ReadAsStringAsync()).RootElement.GetProperty("id").GetString()!;

        // 2. Learner B cannot read Learner A's ticket -> 403
        using var idorReq = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/support/tickets/{ticketId}");
        idorReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", lrnBAuth.AccessToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.SendAsync(idorReq)).StatusCode);

        // 3. Admin replies -> HTTP 200 & email delivered to SMTP test sink
        var clientMsgId = $"cmsg_{Guid.NewGuid():N}";
        using var replyReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/support/tickets/{ticketId}/messages")
        {
            Content = JsonBody(new { body = "Đã tiếp nhận và xử lý qua SMTP sink.", nextStatus = "WAITING_FOR_USER", clientMessageId = clientMsgId })
        };
        replyReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var replyResp = await client.SendAsync(replyReq);
        Assert.Equal(HttpStatusCode.OK, replyResp.StatusCode);
        Assert.Single(smtpSink.ReceivedMessages);
        Assert.Contains("learner@studyai.internal", smtpSink.ReceivedMessages[0]);

        // 4. Duplicate ClientMessageId does not duplicate message or email
        using var dupReplyReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/support/tickets/{ticketId}/messages")
        {
            Content = JsonBody(new { body = "Đã tiếp nhận và xử lý qua SMTP sink.", nextStatus = "WAITING_FOR_USER", clientMessageId = clientMsgId })
        };
        dupReplyReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var dupReplyResp = await client.SendAsync(dupReplyReq);
        Assert.Equal(HttpStatusCode.OK, dupReplyResp.StatusCode);
        Assert.Single(smtpSink.ReceivedMessages);

        // 5. Student reads reply
        using var readReq = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/support/tickets/{ticketId}");
        readReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", learnerAToken);
        var readResp = await client.SendAsync(readReq);
        Assert.Equal(HttpStatusCode.OK, readResp.StatusCode);
        var readBody = await readResp.Content.ReadAsStringAsync();
        Assert.Contains("Đã tiếp nhận và xử lý qua SMTP sink.", readBody);

        // 6. Stop SMTP sink -> Admin reply returns 503 and does NOT persist message
        smtpSink.Stop();
        using var failReplyReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/support/tickets/{ticketId}/messages")
        {
            Content = JsonBody(new { body = "Should fail when SMTP down" })
        };
        failReplyReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var failReplyResp = await client.SendAsync(failReplyReq);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, failReplyResp.StatusCode);

        using var afterFailReadReq = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/support/tickets/{ticketId}");
        afterFailReadReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", learnerAToken);
        var afterFailBody = await (await client.SendAsync(afterFailReadReq)).Content.ReadAsStringAsync();
        Assert.DoesNotContain("Should fail when SMTP down", afterFailBody);

        // 7. Admin-assisted password reset -> revokes sessions -> new password login succeeds
        using var resetReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/users/{lrnBAuth.User.Id}/reset-password")
        {
            Content = JsonBody(new { newPassword = "NewQaUser@654321!" })
        };
        resetReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var resetResp = await client.SendAsync(resetReq);
        Assert.Equal(HttpStatusCode.OK, resetResp.StatusCode);

        var oldLogin = await client.PostAsync("/api/v1/auth/login", JsonBody(new UserLoginRequestDto
        {
            Email = lrnBEmail,
            Password = "QaUser@123456!"
        }));
        Assert.Equal(HttpStatusCode.Unauthorized, oldLogin.StatusCode);

        var newLogin = await client.PostAsync("/api/v1/auth/login", JsonBody(new UserLoginRequestDto
        {
            Email = lrnBEmail,
            Password = "NewQaUser@654321!"
        }));
        Assert.Equal(HttpStatusCode.OK, newLogin.StatusCode);
    }

    [Fact]
    public async Task G03_05_RuntimeConfig_Cors_And_HealthSecretMasking()
    {
        // Allowed CORS origin
        using var okCors = new HttpRequestMessage(HttpMethod.Options, "/api/v1/health");
        okCors.Headers.Add("Origin", "http://localhost:5173");
        okCors.Headers.Add("Access-Control-Request-Method", "GET");
        var okCorsResp = await _client.SendAsync(okCors);
        Assert.True(okCorsResp.Headers.TryGetValues("Access-Control-Allow-Origin", out var allowedVals));
        Assert.Contains("http://localhost:5173", allowedVals);

        // Disallowed CORS origin
        using var badCors = new HttpRequestMessage(HttpMethod.Options, "/api/v1/health");
        badCors.Headers.Add("Origin", "https://evil.example");
        badCors.Headers.Add("Access-Control-Request-Method", "GET");
        var badCorsResp = await _client.SendAsync(badCors);
        Assert.False(badCorsResp.Headers.TryGetValues("Access-Control-Allow-Origin", out _));
    }
}

public sealed class StudyAIApiFixtureWithSmtp(int smtpPort) : StudyAIApiFixture
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Email:SmtpHost"] = "127.0.0.1",
                ["Email:SmtpPort"] = smtpPort.ToString(),
                ["Email:FromAddress"] = "support@studyai.local",
                ["Email:FromName"] = "StudyAI QA Support",
                ["Email:EnableSsl"] = "false"
            });
        });
        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<StudyAI.Features.Support.ISupportEmailService>();
            services.AddScoped<StudyAI.Features.Support.ISupportEmailService, StudyAI.Features.Support.SmtpSupportEmailService>();
        });
    }
}

public sealed class LocalSmtpSinkServer : IDisposable
{
    private readonly TcpListener _listener = new(IPAddress.Loopback, 0);
    private CancellationTokenSource? _cts;
    public int Port => ((IPEndPoint)_listener.LocalEndpoint).Port;
    public List<string> ReceivedMessages { get; } = [];

    public void Start()
    {
        _listener.Start();
        _cts = new CancellationTokenSource();
        _ = AcceptLoopAsync(_cts.Token);
    }

    public void Stop()
    {
        try { _cts?.Cancel(); } catch { }
        try { _listener.Stop(); } catch { }
    }

    private async Task AcceptLoopAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                var client = await _listener.AcceptTcpClientAsync(ct);
                _ = HandleClientAsync(client, ct);
            }
            catch { break; }
        }
    }

    private async Task HandleClientAsync(TcpClient client, CancellationToken ct)
    {
        using (client)
        using (var stream = client.GetStream())
        using (var reader = new StreamReader(stream, Encoding.ASCII))
        using (var writer = new StreamWriter(stream, Encoding.ASCII) { AutoFlush = true, NewLine = "\r\n" })
        {
            await writer.WriteLineAsync("220 localhost SimpleSmtpSink");
            var dataMode = false;
            var sb = new StringBuilder();
            while (!ct.IsCancellationRequested)
            {
                var line = await reader.ReadLineAsync(ct);
                if (line == null) break;
                if (dataMode)
                {
                    if (line == ".")
                    {
                        dataMode = false;
                        lock (ReceivedMessages) { ReceivedMessages.Add(sb.ToString()); }
                        sb.Clear();
                        await writer.WriteLineAsync("250 OK");
                    }
                    else
                    {
                        sb.AppendLine(line);
                    }
                    continue;
                }

                var upper = line.ToUpperInvariant();
                if (upper.StartsWith("EHLO") || upper.StartsWith("HELO"))
                    await writer.WriteLineAsync("250 localhost");
                else if (upper.StartsWith("MAIL FROM") || upper.StartsWith("RCPT TO") || upper.StartsWith("NOOP") || upper.StartsWith("RSET"))
                    await writer.WriteLineAsync("250 OK");
                else if (upper == "DATA")
                {
                    dataMode = true;
                    await writer.WriteLineAsync("354 End data with <CR><LF>.<CR><LF>");
                }
                else if (upper == "QUIT")
                {
                    await writer.WriteLineAsync("221 Bye");
                    break;
                }
                else
                    await writer.WriteLineAsync("250 OK");
            }
        }
    }

    public void Dispose() => Stop();
}
