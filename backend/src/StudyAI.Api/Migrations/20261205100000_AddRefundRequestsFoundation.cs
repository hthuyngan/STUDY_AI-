using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using StudyAI.Data;

namespace StudyAI.Migrations;

[DbContext(typeof(StudyAIDbContext))]
[Migration("20261205100000_AddRefundRequestsFoundation")]
public sealed class AddRefundRequestsFoundation : Migration
{
    protected override void Up(MigrationBuilder m)
    {
        m.CreateTable(
            name: "refund_requests",
            columns: table => new
            {
                Id = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                UserId = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                PaymentOrderId = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                AmountVnd = table.Column<long>(type: "bigint", nullable: false),
                Destination = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                Reason = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                Status = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                IdempotencyKey = table.Column<string>(type: "nvarchar(128)", maxLength: 128, nullable: false),
                ReviewerId = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: true),
                ReviewNote = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                BankRefundEvidenceRef = table.Column<string>(type: "nvarchar(128)", maxLength: 128, nullable: true),
                CreatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                UpdatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_refund_requests", x => x.Id);
                table.ForeignKey(
                    name: "FK_refund_requests_payment_orders_PaymentOrderId",
                    column: x => x.PaymentOrderId,
                    principalTable: "payment_orders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        m.CreateIndex(
            name: "IX_refund_requests_UserId_IdempotencyKey",
            table: "refund_requests",
            columns: new[] { "UserId", "IdempotencyKey" },
            unique: true);

        m.CreateIndex(
            name: "IX_refund_requests_PaymentOrderId",
            table: "refund_requests",
            column: "PaymentOrderId");
    }

    protected override void Down(MigrationBuilder m)
    {
        m.DropTable(name: "refund_requests");
    }
}
