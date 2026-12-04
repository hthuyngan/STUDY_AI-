using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using StudyAI.Data;

namespace StudyAI.Migrations;

[DbContext(typeof(StudyAIDbContext))]
[Migration("20261204110000_AddSubscriptionCheckoutAndReconciliation")]
public sealed class AddSubscriptionCheckoutAndReconciliation : Migration
{
    protected override void Up(MigrationBuilder m)
    {
        m.AddColumn<string>("PlanIdSnapshot", "payment_orders", type: "nvarchar(32)", maxLength: 32, nullable: true);
        m.AddColumn<int>("DurationDaysSnapshot", "payment_orders", type: "int", nullable: true);
        m.AddColumn<string>("BenefitsJsonSnapshot", "payment_orders", type: "nvarchar(max)", nullable: true);
        m.AddColumn<string>("PaymentSnapshot", "payment_orders", type: "nvarchar(max)", nullable: true);
        m.AddColumn<string>("LateTransferReference", "payment_orders", type: "nvarchar(128)", maxLength: 128, nullable: true);
        m.AddColumn<decimal>("LateTransferAmountVnd", "payment_orders", type: "decimal(19,0)", nullable: true);
        m.AddColumn<string>("LateTransferEvidence", "payment_orders", type: "nvarchar(1000)", maxLength: 1000, nullable: true);
        m.AddColumn<string>("LateTransferResolution", "payment_orders", type: "nvarchar(40)", maxLength: 40, nullable: true);
        m.AddColumn<string>("LateTransferResolvedBy", "payment_orders", type: "nvarchar(64)", maxLength: 64, nullable: true);
        m.AddColumn<DateTimeOffset>("LateTransferRecordedAt", "payment_orders", type: "datetimeoffset", nullable: true);
        m.AddColumn<DateTimeOffset>("LateTransferResolvedAt", "payment_orders", type: "datetimeoffset", nullable: true);
        m.AddColumn<string>("PurchaseId", "user_subscriptions", type: "nvarchar(64)", maxLength: 64, nullable: true);
        m.AddColumn<string>("BenefitsSnapshotJson", "user_subscriptions", type: "nvarchar(max)", nullable: true);
        m.CreateTable("subscription_purchases", t => new
        {
            Id = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: false),
            UserId = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: false),
            PlanId = t.Column<string>("nvarchar(32)", maxLength: 32, nullable: false),
            PaymentOrderId = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: false),
            PaymentMethod = t.Column<string>("nvarchar(24)", maxLength: 24, nullable: false),
            AmountVnd = t.Column<decimal>("decimal(19,0)", nullable: false),
            DurationDays = t.Column<int>("int", nullable: false),
            BenefitsJson = t.Column<string>("nvarchar(max)", nullable: false),
            SubscriptionId = t.Column<string>("nvarchar(64)", maxLength: 64, nullable: false),
            PurchasedAt = t.Column<DateTimeOffset>("datetimeoffset", nullable: false)
        }, constraints: t =>
        {
            t.PrimaryKey("PK_subscription_purchases", x => x.Id);
            t.ForeignKey("FK_subscription_purchases_users_UserId", x => x.UserId, "users", "Id", onDelete: ReferentialAction.Restrict);
            t.ForeignKey("FK_subscription_purchases_subscription_plans_PlanId", x => x.PlanId, "subscription_plans", "Id", onDelete: ReferentialAction.Restrict);
        });
        m.CreateIndex("IX_payment_orders_LateTransferReference", "payment_orders", "LateTransferReference", unique: true, filter: "[LateTransferReference] IS NOT NULL");
        m.CreateIndex("IX_subscription_purchases_PaymentOrderId", "subscription_purchases", "PaymentOrderId", unique: true);
        m.CreateIndex("IX_subscription_purchases_UserId_PurchasedAt", "subscription_purchases", new[] { "UserId", "PurchasedAt" });
        m.CreateIndex("IX_subscription_purchases_PlanId", "subscription_purchases", "PlanId");
    }

    protected override void Down(MigrationBuilder m)
    {
        m.DropTable("subscription_purchases");
        m.DropIndex("IX_payment_orders_LateTransferReference", "payment_orders");
        m.DropColumn("PlanIdSnapshot", "payment_orders");
        m.DropColumn("DurationDaysSnapshot", "payment_orders");
        m.DropColumn("BenefitsJsonSnapshot", "payment_orders");
        m.DropColumn("PaymentSnapshot", "payment_orders");
        m.DropColumn("LateTransferReference", "payment_orders");
        m.DropColumn("LateTransferAmountVnd", "payment_orders");
        m.DropColumn("LateTransferEvidence", "payment_orders");
        m.DropColumn("LateTransferResolution", "payment_orders");
        m.DropColumn("LateTransferResolvedBy", "payment_orders");
        m.DropColumn("LateTransferRecordedAt", "payment_orders");
        m.DropColumn("LateTransferResolvedAt", "payment_orders");
        m.DropColumn("PurchaseId", "user_subscriptions");
        m.DropColumn("BenefitsSnapshotJson", "user_subscriptions");
    }
}
