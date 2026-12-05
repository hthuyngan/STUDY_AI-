# SQL Server Verification Report (LOCAL04)

Date: 2026-12-05 (UTC+7)
Branch: `feature/aitutor-payment-wallet-vietqr`
Instance: `localhost\SQLEXPRESS` (Microsoft SQL Server 2025 Express Edition)

## 1. Clean Isolated Database Migration Verification

- **Database**: `StudyAIDb_Clean_9ebe8026a17f4d9cae05a9c971c30cc5` (created fresh, verified, and dropped after test).
- **Production `StudyAIDb`**: Untouched.
- **Command**:
  ```powershell
  $env:ASPNETCORE_ENVIRONMENT = "Testing"
  dotnet ef database update --project src/StudyAI.Api --startup-project src/StudyAI.Api --no-build
  ```
- **Result**: **29 / 29 migrations** applied cleanly, ending with `20261204110000_AddSubscriptionCheckoutAndReconciliation`.

## 2. Schema & Financial Integrity Verification

- **Command**:
  ```powershell
  dotnet test tests/StudyAI.IntegrationTests/StudyAI.IntegrationTests.csproj --no-build --filter "FullyQualifiedName~FinancialSchemaIntegrationTests" --verbosity minimal
  ```
- **Result**: **1 Passed, 0 Failed** (`FinancialSchemaIntegrationTests.DisposableSqlDatabaseHasFinancialConstraintsAndIndexes`).
- **Verified Objects**:
  - `wallets`: `RowVersion` concurrency token, `decimal(19,0)` balance precision, check constraints.
  - `payment_orders`: `IX_payment_orders_UserId_IdempotencyKey`, unique `BankReference` / `TransferReference` / `LateTransferReference` filtered indexes, bank snapshot columns.
  - `wallet_transactions`: immutable ledger entries with restrictive `ON DELETE NO ACTION` foreign keys.
  - `subscription_purchases`: unique `IX_subscription_purchases_PaymentOrderId` filtered index, `ON DELETE NO ACTION` FKs to `users` and `subscription_plans`.
- **Generated Migration Script**: [payment-migration.sql](file:///d:/TN/docs/verification/payment-migration.sql) (from `20261130100000_AddSubscriptions` to `20261204110000_AddSubscriptionCheckoutAndReconciliation`).

## 3. Sanitized Representative Existing Database

- **Status**: **NOT EXECUTED** — No owner-approved sanitized non-production backup was available in this environment. Production `StudyAIDb` was strictly not cloned or modified.

## 4. Safe Production Deployment & Recovery Procedure

1. Take a full verified backup of `StudyAIDb` before maintenance window.
2. Review [payment-migration.sql](file:///d:/TN/docs/verification/payment-migration.sql) with DBA.
3. Apply migrations using `dotnet ef database update` during maintenance window.
4. If rollback is required, restore from the pre-migration backup (do not run ad-hoc `DROP` on financial tables).
