using StudyAI.Features.Payments;
using StudyAI.Data;
using StudyAI.Models;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace StudyAI.UnitTests;

public sealed class PaymentProviderAdapterTests
{
    [Fact]
    public void SePayReadinessRequiresMatchingActiveReceivingAccount()
    {
        var bank = new BankAccountConfig { AccountNumber = "0123456789", IsActive = true };
        Assert.True(SePayConfigurationReadiness.MatchesReceivingAccount(bank, "0123456789"));
        Assert.False(SePayConfigurationReadiness.MatchesReceivingAccount(bank, "9999999999"));
        bank.IsActive = false;
        Assert.False(SePayConfigurationReadiness.MatchesReceivingAccount(bank, "0123456789"));
    }

    [Fact]
    public async Task SePaySettlementFailsClosedWithoutExpectedAccountAndRejectsOtherAccounts()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase($"sepay-account-{Guid.NewGuid():N}")
            .Options;
        await using var db = new StudyAIDbContext(options);
        var service = new FinancialService(db);
        var bankAccountId = Guid.NewGuid();
        var payload = new SePayV2Transaction(Guid.NewGuid(), "2026-12-13T10:00:00Z", "9999999999", "in", 50_000,
            "transfer", "FT21", "STABC123456789", "VietinBank", bankAccountId);
        var (outcome, orderId) = await service.ProcessSePayV2Async(payload, bankAccountId, "0123456789", CancellationToken.None);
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
    public void SePayPollingExtractsTransferReference()
    {
        Assert.Equal("SEVQRSTABC123456789", SePayTransferReference.Extract("desc", "STABC123456789"));
        Assert.Equal("SEVQRST99887766554433", SePayTransferReference.Extract("Thanh toan ST99887766554433", null));
        Assert.Equal("SEVQRST1234567890ABCDEF", SePayTransferReference.Extract("SEVQRST1234567890ABCDEF", "ST1234567890ABCDEF"));
        Assert.Null(SePayTransferReference.Extract("XSEVQRST1234567890ABCDEFX", "irrelevant"));
    }

    [Fact]
    public void LiveQrPreservesTheCompletePrefixedReference()
    {
        var order = DemoOrder();
        order.PaymentSnapshot = null;
        order.TransferReference = "SEVQRST1234567890ABCDEF";
        var result = new VietQrPaymentProviderAdapter().CreateInstructions(order);
        Assert.StartsWith("SEVQR", result.TransferReference);
        Assert.Contains("addInfo=SEVQRST1234567890ABCDEF", result.QrImageUrl);
        order.TransferReference = "ST1234567890ABCDEF";
        var legacy = new VietQrPaymentProviderAdapter().CreateInstructions(order);
        Assert.Equal("SEVQR ST1234567890ABCDEF", legacy.TransferReference);
        Assert.Contains("addInfo=SEVQR%20ST1234567890ABCDEF", legacy.QrImageUrl);
    }
}
