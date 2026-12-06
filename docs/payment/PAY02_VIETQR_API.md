# PAY02 VietQR API

Manual transfer verification is used. No bank webhook or automatic confirmation exists. Bank destination must be configured by an admin before orders can be created. Each order snapshots BIN, account number and account holder at creation, amount, unique transfer reference and expiry.

Learner endpoints, all requiring learner authentication:

- `POST /api/v1/payments/orders` with `{ "purpose": "wallet_topup", "amountVnd": 50000 }` and an `Idempotency-Key` header.
- `GET /api/v1/payments/orders`
- `GET /api/v1/payments/orders/{id}`
- `GET /api/v1/payments/orders/{id}/vietqr`
- `POST /api/v1/payments/orders/{id}/report-transfer`
- `POST /api/v1/payments/orders/{id}/cancel`

The VietQR response includes a QR image URL assembled using the order's bank snapshot and exact amount. QR image delivery depends on VietQR's image host and remains to be browser verified. The order stores no secret.

Admin-only endpoints:

- `GET /api/v1/payments/admin/orders?status=awaiting_verification&q=...&page=1&pageSize=50`
- `POST /api/v1/payments/admin/orders/{id}/review` with `{ "confirm": true, "bankTransactionReference": "...", "note": "..." }`
- `GET /api/v1/payments/admin/audit?entityId=...`
- `GET /api/v1/payments/admin/bank-account`
- `PUT /api/v1/payments/admin/bank-account`
- `GET /api/v1/payments/admin/reconciliation`

State path: pending_payment → awaiting_verification → confirmed or rejected. Pending orders may be cancelled. Confirmation requires a bank transaction reference and creates exactly one wallet credit and ledger entry in a serializable database transaction. Duplicate bank references are rejected by the unique filtered index. Late or expired transfers require a future explicit admin reconciliation workflow and must not be credited through this standard order review endpoint.
