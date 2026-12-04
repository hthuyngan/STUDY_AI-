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
| Browser/UI checkout | PAY04–PAY07 | n/a | frontend handoff contract | Not in scope |
