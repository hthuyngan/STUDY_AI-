# Payment API handoff

Authentication uses the existing bearer JWT. All financial actions are learner or admin role restricted.

| Method and route | Role | Contract and behavior |
|---|---|---|
| GET /api/v1/subscriptions/plans | authenticated | Active package list, server prices, daily quota and benefits |
| GET /api/v1/subscriptions/plans/{id} | learner | Active package detail; 404 if unavailable |
| GET /api/v1/subscriptions/me | learner | Existing entitlement, daily used/remaining quota and legacy request/history |
| GET /api/v1/subscriptions/entitlement | learner | Current plan, subscription, used quota and remaining AI requests |
| GET /api/v1/subscriptions/purchases | learner | Own purchase history |
| POST /api/v1/subscriptions/purchases/wallet | learner | Header Idempotency-Key; body {planId}. Server charges active plan price. 404 unavailable package, 409 active plan/insufficient funds/policy conflict |
| GET /api/v1/wallet | learner | Own wallet; initializes zero balance when absent |
| GET /api/v1/wallet/transactions?page=1&pageSize=20 | learner | Own ledger, page size 1–100 |
| POST /api/v1/payments/orders | learner | Header Idempotency-Key; wallet top-up body {purpose:"wallet_topup",amountVnd}. Subscription body {purpose:"subscription",planId}. Subscription price is server sourced |
| GET /api/v1/payments/orders | learner | Own orders; also evaluates unpaid expiry |
| GET /api/v1/payments/orders/{id} | learner | Own order only |
| GET /api/v1/payments/orders/{id}/vietqr | learner | Own order's bank snapshot, exact amount, reference, expiry and QR image URL |
| POST /api/v1/payments/orders/{id}/report-transfer | learner | Moves eligible unexpired pending order to awaiting_verification; no balance change |
| POST /api/v1/payments/orders/{id}/cancel | learner | Cancels unpaid pending order |
| GET /api/v1/payments/admin/orders?status=&q=&page=&pageSize= | admin | Paged payment queue; evaluates expiration |
| POST /api/v1/payments/admin/orders/{id}/review | admin | {confirm,bankTransactionReference,note}; confirmation requires reference, rejection records note |
| GET /api/v1/payments/admin/late-transfers | admin | Expired/cancelled orders for review |
| POST /api/v1/payments/admin/orders/{id}/late-transfer | admin | {bankTransactionReference,amountVnd,evidence}; records evidence and enters reconciliation_required |
| POST /api/v1/payments/admin/orders/{id}/late-transfer/resolve | admin | {resolution,note}; resolution is activate_subscription, credit_wallet, manual_refund_required, or reject |
| GET /api/v1/payments/admin/audit?entityId= | admin | Financial audit history |
| GET/PUT /api/v1/payments/admin/bank-account | admin | Read or configure the singleton VietQR destination |
| GET /api/v1/payments/admin/reconciliation | admin | Wallet and ledger discrepancy list |

Errors use existing ASP.NET problem responses or a {detail} object. Learner routes filter by authenticated user ID. Admin routes require role=admin.

Expiry is also run by a backend worker in batches. Normal admin confirmation requires actual receivedAmountVnd equal to the order amount. Late subscription resolution supports activate_subscription only for an exact-amount verified transfer when the learner has no active subscription.
