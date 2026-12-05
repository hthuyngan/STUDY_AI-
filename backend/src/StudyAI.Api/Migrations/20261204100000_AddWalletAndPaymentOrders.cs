using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using StudyAI.Data;

namespace StudyAI.Migrations;

[DbContext(typeof(StudyAIDbContext))]
[Migration("20261204100000_AddWalletAndPaymentOrders")]
public sealed class AddWalletAndPaymentOrders : Migration
{
    protected override void Up(MigrationBuilder m)
    {
        m.CreateTable("wallets", t => new
        {
            Id = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: false),
            UserId = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: false),
            BalanceVnd = t.Column<decimal>("decimal(19,0)", nullable: false),
            TotalDepositedVnd = t.Column<decimal>("decimal(19,0)", nullable: false),
            TotalSpentVnd = t.Column<decimal>("decimal(19,0)", nullable: false),
            RowVersion = t.Column<byte[]>("rowversion", rowVersion: true, nullable: false),
            CreatedAt = t.Column<DateTimeOffset>("datetimeoffset", nullable: false),
            UpdatedAt = t.Column<DateTimeOffset>("datetimeoffset", nullable: false)
        }, constraints: t =>
        {
            t.PrimaryKey("PK_wallets", x => x.Id);
            t.CheckConstraint("CK_wallets_BalanceVnd_NonNegative", "[BalanceVnd] >= 0");
            t.ForeignKey("FK_wallets_users_UserId", x => x.UserId, "users", "Id", onDelete: ReferentialAction.Restrict);
        });
        m.CreateTable("payment_orders", t => new
        {
            Id = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: false),
            UserId = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: false),
            Purpose = t.Column<string>("nvarchar(32)", maxLength: 32, nullable: false),
            IdempotencyKey = t.Column<string>("nvarchar(128)", maxLength: 128, nullable: false),
            AmountVnd = t.Column<decimal>("decimal(19,0)", nullable: false),
            BankBinSnapshot = t.Column<string>("nvarchar(16)", maxLength: 16, nullable: false),
            AccountNumberSnapshot = t.Column<string>("nvarchar(32)", maxLength: 32, nullable: false),
            AccountHolderSnapshot = t.Column<string>("nvarchar(128)", maxLength: 128, nullable: false),
            TransferReference = t.Column<string>("nvarchar(32)", maxLength: 32, nullable: false),
            Status = t.Column<string>("nvarchar(32)", maxLength: 32, nullable: false),
            BankTransactionReference = t.Column<string>("nvarchar(128)", maxLength: 128, nullable: true),
            ReviewNote = t.Column<string>("nvarchar(500)", maxLength: 500, nullable: true),
            ReviewedBy = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: true),
            ExpiresAt = t.Column<DateTimeOffset>("datetimeoffset", nullable: false),
            CreatedAt = t.Column<DateTimeOffset>("datetimeoffset", nullable: false),
            ReviewedAt = t.Column<DateTimeOffset>("datetimeoffset", nullable: true),
            RowVersion = t.Column<byte[]>("rowversion", rowVersion: true, nullable: false)
        }, constraints: t =>
        {
            t.PrimaryKey("PK_payment_orders", x => x.Id);
            t.CheckConstraint("CK_payment_orders_AmountVnd_Positive", "[AmountVnd] > 0");
            t.ForeignKey("FK_payment_orders_users_UserId", x => x.UserId, "users", "Id", onDelete: ReferentialAction.Restrict);
        });
        m.CreateTable("wallet_transactions", t => new
        {
            Id = t.Column<long>("bigint", nullable: false).Annotation("SqlServer:Identity", "1, 1"),
            WalletId = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: false),
            UserId = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: false),
            Type = t.Column<string>("nvarchar(24)", maxLength: 24, nullable: false),
            AmountVnd = t.Column<decimal>("decimal(19,0)", nullable: false),
            BalanceAfterVnd = t.Column<decimal>("decimal(19,0)", nullable: false),
            Reference = t.Column<string>("nvarchar(96)", maxLength: 96, nullable: false),
            Description = t.Column<string>("nvarchar(500)", maxLength: 500, nullable: true),
            CreatedAt = t.Column<DateTimeOffset>("datetimeoffset", nullable: false)
        }, constraints: t =>
        {
            t.PrimaryKey("PK_wallet_transactions", x => x.Id);
            t.CheckConstraint("CK_wallet_transactions_AmountVnd_Positive", "[AmountVnd] > 0");
            t.ForeignKey("FK_wallet_transactions_wallets_WalletId", x => x.WalletId, "wallets", "Id", onDelete: ReferentialAction.Restrict);
            t.ForeignKey("FK_wallet_transactions_users_UserId", x => x.UserId, "users", "Id", onDelete: ReferentialAction.Restrict);
        });
        m.CreateTable("bank_account_configs", t => new
        {
            Id = t.Column<int>("int", nullable: false),
            BankBin = t.Column<string>("nvarchar(16)", maxLength: 16, nullable: false),
            AccountNumber = t.Column<string>("nvarchar(32)", maxLength: 32, nullable: false),
            AccountHolder = t.Column<string>("nvarchar(128)", maxLength: 128, nullable: false),
            IsActive = t.Column<bool>("bit", nullable: false),
            UpdatedAt = t.Column<DateTimeOffset>("datetimeoffset", nullable: false)
        }, constraints: t =>
        {
            t.PrimaryKey("PK_bank_account_configs", x => x.Id);
            t.CheckConstraint("CK_bank_account_configs_Singleton", "[Id] = 1");
        });
        m.CreateTable("financial_audit_logs", t => new
        {
            Id = t.Column<long>("bigint", nullable: false).Annotation("SqlServer:Identity", "1, 1"),
            ActorId = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: false),
            Action = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: false),
            EntityId = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: false),
            Detail = t.Column<string>("nvarchar(1000)", maxLength: 1000, nullable: true),
            CreatedAt = t.Column<DateTimeOffset>("datetimeoffset", nullable: false)
        }, constraints: t => t.PrimaryKey("PK_financial_audit_logs", x => x.Id));
        m.CreateIndex("IX_wallets_UserId", "wallets", "UserId", unique: true);
        m.CreateIndex("IX_payment_orders_TransferReference", "payment_orders", "TransferReference", unique: true);
        m.CreateIndex("IX_payment_orders_UserId_IdempotencyKey", "payment_orders", new[] { "UserId", "IdempotencyKey" }, unique: true);
        m.CreateIndex("IX_payment_orders_BankTransactionReference", "payment_orders", "BankTransactionReference", unique: true, filter: "[BankTransactionReference] IS NOT NULL");
        m.CreateIndex("IX_payment_orders_UserId_CreatedAt", "payment_orders", new[] { "UserId", "CreatedAt" });
        m.CreateIndex("IX_wallet_transactions_Reference", "wallet_transactions", "Reference", unique: true);
        m.CreateIndex("IX_wallet_transactions_UserId_CreatedAt", "wallet_transactions", new[] { "UserId", "CreatedAt" });
        m.CreateIndex("IX_financial_audit_logs_EntityId_CreatedAt", "financial_audit_logs", new[] { "EntityId", "CreatedAt" });
    }

    protected override void Down(MigrationBuilder m)
    {
        m.DropTable("financial_audit_logs");
        m.DropTable("wallet_transactions");
        m.DropTable("payment_orders");
        m.DropTable("bank_account_configs");
        m.DropTable("wallets");
    }
}
