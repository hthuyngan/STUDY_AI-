using StudyAI.Features.Payments;
using StudyAI.Models;
using Xunit;

namespace StudyAI.UnitTests;

public sealed class PaymentProviderAdapterTests
{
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
