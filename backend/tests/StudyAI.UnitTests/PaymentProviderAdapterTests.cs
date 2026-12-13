using StudyAI.Features.Payments;
using StudyAI.Data;
using StudyAI.Models;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace StudyAI.UnitTests;

public sealed class PaymentProviderAdapterTests
{
    [Fact]
    public void SePayReadinessRequiresEnabledKeyAndExpectedDestinationAccount()
    {
        Assert.False(SePayConfigurationReadiness.IsReady(true, "configured-key", null));
        Assert.False(SePayConfigurationReadiness.IsReady(true, "configured-key", "  "));
        Assert.False(SePayConfigurationReadiness.IsReady(false, "configured-key", "0123456789"));
        Assert.False(SePayConfigurationReadiness.IsReady(true, "", "0123456789"));
        Assert.True(SePayConfigurationReadiness.IsReady(true, "configured-key", "0123456789"));
    }

    [Fact]
    public async Task SePaySettlementFailsClosedWithoutExpectedAccountAndRejectsOtherAccounts()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase($"sepay-account-{Guid.NewGuid():N}")
            .Options;
        await using var db = new StudyAIDbContext(options);
        var service = new FinancialService(db);
        var payload = new SePayWebhookPayload(21, "VCB", "2026-12-13", "9999999999", null, "STABC123456789", "transfer", "in", 50_000, 50_000, "FT21", null);

        await Assert.ThrowsAsync<InvalidOperationException>(() => service.ProcessSePayWebhookAsync(payload, "  ", CancellationToken.None));
        var (outcome, orderId) = await service.ProcessSePayWebhookAsync(payload, "0123456789", CancellationToken.None);
        Assert.Equal("account_mismatch", outcome);
        Assert.Null(orderId);
        Assert.Empty(await db.PaymentOrders.ToListAsync());
    }

    private static PaymentOrder DemoOrder() => new()
    {
        Id = "pay_demo_1", Purpose = "wallet_topup", AmountVnd = 50_000,
        TransferReference = "DM123456789012345", ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(30),
        PaymentSnapshot = "{\"mode\":\"demo\"}", BankBinSnapshot = "DEMO",
        AccountNumberSnapshot = "00000000", AccountHolderSnapshot = "AITUTOR DEMO"
    };

    [Fact]
    public void DemoAdapterNeverProducesExternalBankInstructions()
    {
        var instructions = new DemoPaymentProviderAdapter().CreateInstructions(DemoOrder());

        Assert.Equal("demo", instructions.Mode);
        Assert.True(instructions.Simulated);
        Assert.Null(instructions.QrImageUrl);
        Assert.Null(instructions.BankBin);
        Assert.Contains("Không chuyển tiền thật", instructions.Instructions);
    }

    [Fact]
    public void LiveAdapterRejectsDemoOrders()
    {
        Assert.Throws<InvalidOperationException>(() =>
            new VietQrPaymentProviderAdapter().CreateInstructions(DemoOrder()));
    }

    [Fact]
    public void SePayWebhookSecurity_ValidatesApiKeyAndExtractsReference()
    {
        Assert.True(SePayWebhookSecurity.VerifyApiKey("Apikey secret-test-key", "secret-test-key"));
        Assert.False(SePayWebhookSecurity.VerifyApiKey("Bearer secret-test-key", "secret-test-key"));
        Assert.False(SePayWebhookSecurity.VerifyApiKey("Apikey wrong", "secret-test-key"));
        Assert.False(SePayWebhookSecurity.VerifyApiKey(null, "secret-test-key"));

        var withCode = new SePayWebhookPayload(1, "VCB", "2026-12-13", "0123", null, "STABC123456789", "desc", "in", 100000, 100000, "FT1", null);
        Assert.Equal("STABC123456789", SePayWebhookSecurity.ExtractTransferReference(withCode));

        var withContent = new SePayWebhookPayload(2, "VCB", "2026-12-13", "0123", null, null, "Thanh toan ST99887766554433", "in", 100000, 100000, "FT2", null);
        Assert.Equal("ST99887766554433", SePayWebhookSecurity.ExtractTransferReference(withContent));
    }
}
