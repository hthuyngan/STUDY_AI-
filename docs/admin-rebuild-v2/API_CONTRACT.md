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
- `GET /api/v1/admin/ai-providers`
- `PUT /api/v1/admin/ai-providers/{id}`
- `POST /api/v1/admin/ai-providers/{id}/models`
- `POST /api/v1/admin/ai-providers/{id}/test`
- `POST /api/v1/admin/ai-providers/{id}/activate`
- `PATCH /api/v1/admin/ai-providers/{id}/enabled`
