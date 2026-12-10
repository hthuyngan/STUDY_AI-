# API contracts

Existing route contracts are summarized from `PaymentsController`, `TeacherCoursesController`, `StudentCoursesController`, and current callers. Confirm exact DTO serialization from source before implementation.

| Method / route | Role | Contract / behavior | Status and tests |
|---|---|---|---|
| `POST /api/v1/payments/orders` | learner, teacher | `{purpose, amountVnd, planId?}` + `Idempotency-Key`; wallet_topup creates order. Demo creates simulated order only on safe Demo DB. Subscription order retained only where LIVE provider path is configured. | Existing; never treat QR/report as paid. 400 invalid, 409 conflict, 404 missing. Test duplicate/mismatch key. |
| `GET /api/v1/payments/orders`, `GET /api/v1/payments/orders/{id}` | learner, teacher | Current user orders/details. | Existing; cross-user order must return 404. |
| `GET /api/v1/payments/orders/{id}/vietqr` | learner, teacher | Returns `PaymentInstructions`: orderId, amount, transferReference, expiry, mode, simulated, bank/account/QR fields. | Existing; QR payload is instruction only. |
| `POST /api/v1/payments/orders/{id}/report-transfer` | learner, teacher | Owner reports transfer; may change informational status only; must not credit wallet. | Existing; test zero wallet effect. |
| `POST /api/v1/payments/orders/{id}/demo-confirm` | learner, teacher | Demo simulation callback for owned Demo order. | Existing; only `ASPNETCORE_ENVIRONMENT=Demo` and verified allowed isolated DB. In production return 404. Idempotent, one credit. |
| `GET /api/v1/payments/mode` | learner, teacher | `{mode, withdrawalsEnabled, livePayoutEnabled, liveTopUpConfirmation}`. | Existing; values derive from effective safe provider/database config, fail closed. |
| `POST /api/v1/payments/subscriptions/wallet` | learner, teacher | `{planId}` + `Idempotency-Key`; response purchase/subscription. | Existing; atomic wallet debit and entitlement; 409 insufficient; retry same key returns same result. |
| `GET /api/v1/wallet`, `GET /api/v1/wallet/transactions` | learner, teacher | Current user summary and paged ledger. | Existing; never accept arbitrary userId; authorization test. |
| `GET /api/v1/payments/withdrawals`, `POST /api/v1/payments/withdrawals` | learner, teacher | List own; request `{amountVnd, bankName, accountNumber, accountHolder}` + idempotency key; returns status/provider ref. | Existing Demo only. PII not visible to other users. insufficient 409, invalid 400, LIVE 503. |
| `POST /api/v1/payments/withdrawals/{id}/demo-outcome` | learner, teacher | `{outcome:succeeded|failed|unknown}` simulation. | Existing Demo only and own record; only test UX on isolated DB. In LIVE always unavailable. Need safe gating so ordinary public Demo cannot forge payout if demonstration semantics require test-only control. |
| `GET /api/v1/teacher/courses/{id}/enrollments` | teacher | `{items:[CourseEnrollment...]}` only for owned course. | Existing. Minimize student PII; test 403. |
| `POST /api/v1/teacher/courses/{id}/complete`, `/cancel` | teacher owner | Terminal course action; response status. | Existing; transaction across all active enrollment resolutions; duplicate request idempotent. |
| `POST /api/v1/student/courses/{id}/enroll` | learner | No body; current learner is enrolled using wallet; response enrollment. | Existing; 201 preferred if API consistency allows without breaking caller; 409 insufficient/repeat refunded; 404 unpublished. |
| `GET /api/v1/payments/admin/orders`, `/late-transfers`, `/audit`, `/bank-account`, `/reconciliation` | admin | Paged/query/read-only financial status and config reads. | Existing read-only. No PUT to admin bank account. |
| Candidate provider event endpoint | provider-authenticated service identity only | Narrow provider event DTO with provider ref, order ref, amount, currency, terminal status, timestamp, signature metadata. | **Not specified/implemented** until provider selected. Do not invent an unauthenticated public callback; design contract and signature verification in F02. |

Status mapping target: 400 validation, 401 unauthenticated, 403 forbidden owner operation, 404 unknown/non-owned sensitive record, 409 business/state/idempotency conflict, 503 provider unavailable. Ensure FE routes match casing and current route prefix.
