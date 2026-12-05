# Payment & Wallet Integration Report (LOCAL05)

Date: 2026-12-05 (UTC+7)
Branch: `feature/aitutor-payment-wallet-vietqr`
Instance: `localhost\SQLEXPRESS` (Isolated DB `StudyAIDb_Clean_5170591bac79482c97bc181e4885f902`)

## 1. Real SQL Server Integration & Concurrency Verification

Command:
```powershell
$env:ASPNETCORE_ENVIRONMENT = "Testing"
dotnet test tests/StudyAI.IntegrationTests/StudyAI.IntegrationTests.csproj --no-build --filter "FullyQualifiedName~FinancialConcurrencyIntegrationTests" --verbosity minimal
```
Result: **5 Passed, 0 Failed, 0 Skipped** (Duration: `15 s`).

## 2. Verified Scenarios

| Scenario | Verification | Result |
|---|---|---|
| Concurrent wallet debits (`ConcurrentWalletDebitsCannotSpendTheSameBalanceTwice`) | Two 80 VND debits against 100 VND balance; only one succeeds, balance = 20 VND | **PASS** |
| Concurrent top-up confirmation (`ConcurrentTopUpConfirmationCreditsWalletExactlyOnce`) | Two concurrent Admin confirmations on one VietQR top-up; wallet credited once | **PASS** |
| Concurrent subscription activation (`ConcurrentSubscriptionConfirmationActivatesOnePurchase`) | Two concurrent confirmations on one direct VietQR subscription order; one purchase/entitlement | **PASS** |
| Duplicate bank reference prevention (`ConcurrentOrdersCannotConfirmWithSameBankReference`) | Two different orders racing with same `BankReference`; only one commits | **PASS** |
| Atomic rollback (`FailedSubscriptionConfirmationRollsBackOrderAndAuditChanges`) | Failure during entitlement activation rolls back order, wallet, ledger, and audit | **PASS** |
| Unit-level payment & controller ownership (`StudyAI.UnitTests`) | `PaymentsControllerTests` and financial unit tests included in 400+ passing unit tests | **PASS** |

## 3. Notes

- No real money or real bank transfers were executed.
- Production `StudyAIDb` was not accessed or modified.
