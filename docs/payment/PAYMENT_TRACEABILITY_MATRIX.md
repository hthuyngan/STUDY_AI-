# Payment traceability matrix

| Requirement | API/service | Persistence | Tests/evidence | Status |
|---|---|---|---|---|
| Learner wallet | GET /api/v1/wallet | wallets | backend build | Implemented; SQL pending |
| Wallet ledger | GET /api/v1/wallet/transactions | wallet_transactions | build | Implemented; SQL pending |
| Top-up order | POST /api/v1/payments/orders | payment_orders | validation and package unit tests | Implemented; SQL pending |
| Transfer report/manual verify | payment report and admin review APIs | payment_orders, wallets, ledger, audit | build | Implemented; SQL pending |
| Wallet subscription checkout | POST /api/v1/subscriptions/purchases/wallet | purchases, subscription, ledger, audit | idempotency and balance tests | Implemented |
| VietQR subscription checkout | create payment order with purpose subscription; admin review | order snapshots, purchase, entitlement | package snapshot test | Implemented; SQL pending |
| Entitlement/quota display | GET /api/v1/subscriptions/entitlement | existing subscription and AiUsageLogs | build | Implemented |
| Expiration | order APIs and ExpirePendingOrdersAsync | payment_orders | idempotent unit test | Implemented with 30-second hosted worker and guarded batches |
| Late transfer | admin late-transfer endpoints | payment_orders, audit, ledger, subscription purchase | late transfer unit tests | Implemented; SQL pending |
| SQL concurrency and migration | SQL integration suite and local guide | SQL Server constraints/indexes | cloud SQL inaccessible | PENDING LOCAL VERIFICATION |
| Learner wallet and VietQR UI | PAY04 | `StudentWalletPage.tsx`, learner wallet/payment APIs | `npm run build`; no browser E2E yet | Implemented; runtime acceptance pending |
| Learner package checkout | PAY05 | `StudentSubscriptionPage.tsx`, subscription/payment APIs | `npm run build`; no browser E2E yet | Implemented; runtime acceptance pending |
| Teacher earnings/payout | PAY06 | No paid teacher enrollment, earnings, commission or payout model found | Teacher model/API audit | N/A; no policy invented |
| Admin finance UI | PAY07 | `PaymentsManagement.tsx`, admin payment APIs | `npm run build`; no browser E2E yet | Implemented; runtime acceptance pending |
| Refund/withdrawal | PAY08 | No refund API/authorization model or teacher earnings ledger | Repository audit | Gated pending explicit policy; manual bank refund not represented as complete |
| Payment order ownership and admin-route roles | PAY09–11 | `PaymentsController` user-scoped lookup and admin role attributes | `PaymentsControllerTests.cs` added; .NET test execution blocked (`dotnet` absent) | Test pending execution |
