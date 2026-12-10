using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StudyAI.Migrations
{
    /// <inheritdoc />
    public partial class AddFinancialHardeningConstraints : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "IX_wallet_withdrawals_ProviderReference",
                table: "wallet_withdrawals",
                column: "ProviderReference",
                unique: true,
                filter: "[ProviderReference] IS NOT NULL AND [ProviderReference] <> ''");

            migrationBuilder.AddCheckConstraint(
                name: "CK_wallet_transactions_Type_Allowed",
                table: "wallet_transactions",
                sql: "[Type] IN ('credit','debit')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_wallet_withdrawals_ProviderReference",
                table: "wallet_withdrawals");

            migrationBuilder.DropCheckConstraint(
                name: "CK_wallet_transactions_Type_Allowed",
                table: "wallet_transactions");
        }
    }
}
