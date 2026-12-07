using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StudyAI.Migrations
{
    /// <inheritdoc />
    public partial class RM00_RefundTableConstraints : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "IX_refund_requests_PaymentOrderId_Status",
                table: "refund_requests",
                columns: new[] { "PaymentOrderId", "Status" });

            migrationBuilder.AddCheckConstraint(
                name: "CK_refund_requests_AmountVnd_Positive",
                table: "refund_requests",
                sql: "[AmountVnd] > 0");

            migrationBuilder.AddCheckConstraint(
                name: "CK_refund_requests_Status_Allowed",
                table: "refund_requests",
                sql: "[Status] IN ('pending_policy_gate', 'rejected', 'completed')");

        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_refund_requests_PaymentOrderId_Status",
                table: "refund_requests");

            migrationBuilder.DropCheckConstraint(
                name: "CK_refund_requests_AmountVnd_Positive",
                table: "refund_requests");

            migrationBuilder.DropCheckConstraint(
                name: "CK_refund_requests_Status_Allowed",
                table: "refund_requests");

        }
    }
}
