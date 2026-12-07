# API CONTRACT — ADMIN V2

## 1. BE01 — User Management (`AdminUsersController`, `[Authorize(Policy = "AdminOnly")]`)
- `GET /api/v1/admin/users?role=&status=&search=&page=1&pageSize=20&includeDeleted=false`
- `GET /api/v1/admin/users/{userId}?includeDeleted=false`
- `POST /api/v1/admin/users`
- `PATCH /api/v1/admin/users/{userId}`
- `PATCH /api/v1/admin/users/{userId}/role`
- `PATCH /api/v1/admin/users/{userId}/status`
- `POST /api/v1/admin/users/{userId}/revoke-sessions`
- `POST /api/v1/admin/users/{userId}/reset-password`
- `DELETE /api/v1/admin/users/{userId}`
- `GET /api/v1/admin/users/{userId}/wallet?page=1&pageSize=20` *(Mới)*
  - **200 OK:** `{ userId, hasWallet, walletId?, balanceVnd, totalDepositedVnd, totalSpentVnd, updatedAt?, transactions: { items: [{ id, type, amountVnd, balanceAfterVnd, reference, description, createdAt }], totalCount, page, pageSize } }`
  - **404 Not Found:** Khi `userId` không tồn tại.
- `GET /api/v1/admin/users/{userId}/subscriptions?page=1&pageSize=20` *(Mới)*
  - **200 OK:** `{ userId, activeSubscription: { id, planId, status, startsAt, expiresAt, purchaseId, benefitsSnapshotJson } | null, history: { items: [{ id, planId, paymentOrderId, paymentMethod, amountVnd, durationDays, benefitsJson, subscriptionId, purchasedAt }], totalCount, page, pageSize } }`
  - **404 Not Found:** Khi `userId` không tồn tại.

## 2. BE03 — Subscription Management (`SubscriptionsController`, `[Authorize(Roles = "admin")]`)
- `GET /api/v1/subscriptions/admin`
- `PUT /api/v1/subscriptions/admin/plans/{id}`
- `POST /api/v1/subscriptions/admin/requests/{id}/review`
- `POST /api/v1/subscriptions/admin/users/{userId}/subscription`

## 3. BE04 — Finance Management (`PaymentsController`, `[Authorize(Roles = "admin")]`)
- `GET /api/v1/payments/admin/orders`
- `GET /api/v1/payments/admin/late-transfers`
- `POST /api/v1/payments/admin/orders/{id}/late-transfer`
- `POST /api/v1/payments/admin/orders/{id}/late-transfer/resolve`
- `POST /api/v1/payments/admin/orders/{id}/review`
- `GET /api/v1/payments/admin/audit`
- `GET /api/v1/payments/admin/bank-account`
- `PUT /api/v1/payments/admin/bank-account`
- `GET /api/v1/payments/admin/reconciliation`

## 4. BE06 — AI Providers (`AdminAiProvidersController`, `[Authorize(Policy = "AdminOnly")]`)
- `GET /api/v1/admin/ai/providers`
- `PUT /api/v1/admin/ai/providers/{id}`
- `POST /api/v1/admin/ai/providers/{id}/models`
- `POST /api/v1/admin/ai/providers/{id}/test`
- `POST /api/v1/admin/ai/providers/{id}/activate`
- `PATCH /api/v1/admin/ai/providers/{id}/enabled`

## 5. Teacher course approval (verified from current backend source)
- `GET /api/v1/admin/courses?status=&page=1&pageSize=20` — AdminOnly; returns `{ items, totalCount, page, pageSize }`.
- `GET /api/v1/admin/courses/{id}` — AdminOnly; returns `{ course, teacher }`.
- `POST /api/v1/admin/courses/{id}/approve` — AdminOnly; only a pending course can be approved.
- `POST /api/v1/admin/courses/{id}/reject` — AdminOnly; JSON `{ reason }`, required, max 1000 characters.
- Teacher integration: `GET|POST /api/v1/teacher/courses`, `PUT /api/v1/teacher/courses/{id}`, `POST /api/v1/teacher/courses/{id}/submit`; Teacher role.
- Learner integration: `GET /api/v1/student/courses`; Learner role; returns approved course metadata only. There is no course enrollment/purchase API in the verified controller.

## Verified contract gaps
- The user wallet/subscription detail endpoints exist in source. The admin user list DTO does not contain a current plan field; plan display is available only from the detail subscription endpoint.
- Account status update accepts `{ status }` only; it has no reason field. The frontend cannot persist a reason unless backend adds a contract-supported field.
- Finance source has no admin refunds list/review endpoint and no global wallet listing API. Refund UI and whole-system wallet listing cannot be wired to a real endpoint.
- Subscription plan DTO has `PriceVndMonthly` and AI quota/benefits, but no separate duration field or subscription-count aggregate endpoint. The subscription admin overview returns only the most recent 500 subscriptions and 50 histories.
- AI provider save supports name/provider/model/apiKey/enabled/version. Base URL, timeout, and routing are not configurable through the current backend contract, so the frontend does not expose unsupported controls.
