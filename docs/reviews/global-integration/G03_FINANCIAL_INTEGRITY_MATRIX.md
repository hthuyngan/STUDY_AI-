# G03 Financial Integrity Matrix

| # | Financial Invariant / Workflow | Verification Method | Isolated DB Result | Evidence |
|---|---|---|---|---|
| 1 | Admin bank account configuration (`PUT /api/v1/payments/admin/bank-account`) | Integration test | **PASS** | `AdminPaymentsIntegrationTests` (`g03_financial_existing.trx`) |
| 2 | Student top-up order + VietQR payload & transfer reference | Integration test | **PASS** | `AdminPaymentsIntegrationTests`, `G03VerificationIntegrationTests` |
| 3 | Student `report-transfer` + Admin confirm (`review`) | Integration test | **PASS** | `AdminPaymentsIntegrationTests`, `G03VerificationIntegrationTests` |
| 4 | Wallet balance (`BalanceVnd`, `TotalDepositedVnd`, `TotalSpentVnd`) & ledger (`WalletTransactions`) | DB assertion (`AsNoTracking`) | **PASS** | `StudentWalletEntitlementIntegrationTests`, `G03VerificationIntegrationTests` |
| 5 | `Idempotency-Key` replay safety (top-up, wallet purchase, refund request) | Integration test | **PASS** | `StudentWalletEntitlementIntegrationTests`, `G03VerificationIntegrationTests` |
| 6 | Duplicate `bankTransactionReference` rejection | Integration + Concurrency test | **PASS** | `AdminPaymentsIntegrationTests`, `FinancialConcurrencyIntegrationTests` |
| 7 | Concurrent wallet debits / concurrent top-up / concurrent sub confirm | Parallel DB concurrency test | **PASS** | `FinancialConcurrencyIntegrationTests` (5/5) |
| 8 | Order cancellation (`POST /api/v1/payments/orders/{id}/cancel`) | Integration test | **PASS** | `G03VerificationIntegrationTests` |
| 9 | Expired order (`ExpiresAt < now`) cannot be confirmed | Integration test | **PASS** | `G03VerificationIntegrationTests` |
| 10 | Two-learner IDOR protection (`Learner B` denied on `Learner A` orders/VietQR/cancel) | Integration test | **PASS** | `G03VerificationIntegrationTests` |
| 11 | Subscription plan CRUD & active plan listing | Integration test | **PASS** | `AdminSubscriptionsIntegrationTests`, `G03VerificationIntegrationTests` |
| 12 | Insufficient wallet balance purchase blocked (`409 Conflict`) | Integration test | **PASS** | `G03VerificationIntegrationTests` |
| 13 | Duplicate active subscription purchase blocked (`409 Conflict`) | Integration test | **PASS** | `G03VerificationIntegrationTests` |
| 14 | VietQR subscription checkout (`purpose="subscription"`) + Admin confirm | Integration test | **PASS** | `G03VerificationIntegrationTests` |
| 15 | Expired subscription (`ExpiresAt < now`) loses active entitlement | Integration test | **PASS** | `G03VerificationIntegrationTests` |
| 16 | AI quota entitlement (`DailyAiRequestLimit` + failed calls excluded + `429`) | Integration test | **PASS** | `StudentWalletEntitlementIntegrationTests`, `G03VerificationIntegrationTests` |
| 17 | Refund policy gate (`pending_policy_gate` created; `execute` fails closed) | Integration test | **PASS** | `G03VerificationIntegrationTests` |
| 18 | Live bank transfer / real money settlement | N/A (prohibited in G03) | **NOT VERIFIED** | Requires production bank reconciliation |
