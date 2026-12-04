# Payment traceability matrix

| Requirement | Frontend | API | Service | Database | Test/evidence | Status |
|---|---|---|---|---|---|---|
| Learner wallet and totals | PAY04 pending | GET /api/v1/wallet | WalletController | wallets + wallet_transactions | compile; SQL pending | PARTIAL |
| Learner ledger paging | PAY04 pending | GET /api/v1/wallet/transactions | WalletController | wallet_transactions | compile | IMPLEMENTED, SQL pending |
| VND amount guards | PAY04 pending | POST /api/v1/payments/orders | FinancialService | payment_orders check | 2 unit cases pass | PARTIAL |
| Idempotent top-up order | PAY04 pending | POST /api/v1/payments/orders + Idempotency-Key | FinancialService | unique user/key | SQL pending | PARTIAL |
| Bank destination snapshot | PAY04 pending | GET order VietQR | FinancialService | payment_orders snapshot fields | compile | PARTIAL |
| Transfer reporting | PAY04 pending | POST order/report-transfer | FinancialService | payment_orders status | compile | PARTIAL |
| Manual admin confirmation | PAY07 pending | POST admin/orders/{id}/review | FinancialService | wallet + ledger + audit + order | SQL pending | PARTIAL |
| Admin bank configuration | PAY07 pending | GET/PUT admin/bank-account | PaymentsController | bank_account_configs | SQL pending | PARTIAL |
| Reconciliation | PAY07 pending | GET admin/reconciliation | FinancialService | wallets + ledger | simple unit test pass | PARTIAL |
| Subscription checkout | existing subscription UI | not implemented | existing entitlement reused by future phase | existing subscriptions | not implemented | NOT IMPLEMENTED |
| Concurrency, rollback, SQL constraints | n/a | payment APIs | FinancialService serializable transactions | SQL Server rowversion/indexes | SQL unavailable | PENDING LOCAL VERIFICATION |
