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
}
