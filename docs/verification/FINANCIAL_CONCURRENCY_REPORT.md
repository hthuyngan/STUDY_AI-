# Financial Concurrency & Security Report (LOCAL06)

Date: 2026-12-05 (UTC+7)
Branch: `feature/aitutor-payment-wallet-vietqr`
Instance: `localhost\SQLEXPRESS` (Isolated `StudyAIDb_Clean_<GUID>`)

## 1. Real SQL Server Concurrency Verification

Command:
```powershell
$env:ASPNETCORE_ENVIRONMENT = "Testing"
dotnet test backend/tests/StudyAI.IntegrationTests/StudyAI.IntegrationTests.csproj --no-build --filter "FullyQualifiedName~FinancialConcurrencyIntegrationTests" --verbosity minimal
```
Result: **5 Passed, 0 Failed, 0 Skipped** (`15 s`).

| Scenario | SQL Server Behavior Verified | Result |
|---|---|---|
| Concurrent wallet debits (`ConcurrentWalletDebitsCannotSpendTheSameBalanceTwice`) | `RowVersion` / atomic SQL guard prevents double-spend; 1 succeeds, 1 rejected, balance = 20 VND | **PASS** |
| Concurrent top-up confirmation (`ConcurrentTopUpConfirmationCreditsWalletExactlyOnce`) | Only 1 Admin confirmation credits wallet; duplicate confirmation is idempotent/rejected | **PASS** |
| Concurrent subscription activation (`ConcurrentSubscriptionConfirmationActivatesOnePurchase`) | Only 1 `subscription_purchases` record & entitlement created | **PASS** |
| Duplicate bank reference (`ConcurrentOrdersCannotConfirmWithSameBankReference`) | Unique filtered index `IX_payment_orders_BankReference` blocks cross-order reuse | **PASS** |
| Transaction rollback (`FailedSubscriptionConfirmationRollsBackOrderAndAuditChanges`) | Failure during entitlement activation rolls back order, wallet, ledger, and audit | **PASS** |

## 2. Authorization & Ownership Controls

- `PaymentsControllerTests` (in `StudyAI.UnitTests`): verifies learner ownership on payment orders/wallet and `[Authorize(Roles = "admin")]` on Admin finance endpoints.
- Production `StudyAIDb` was never touched.
