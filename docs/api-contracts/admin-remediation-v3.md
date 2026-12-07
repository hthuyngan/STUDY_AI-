# Admin remediation V3 API contract

## Global wallets

`GET /api/v1/admin/wallets` (admin role) returns `{ items, page, pageSize, total, totalPages }`. Query parameters: `search` (user ID, email, or display name), `page` (default 1), `pageSize` (default 20, capped at 100), `status` (`active`, `suspended`, or `disabled` account status), `sortBy` (`balance` or `updatedAt`), and `sortOrder` (`asc` or `desc`). Wallets whose account is deleted are omitted. Invalid status returns 400. Each item includes wallet ID, user ID, display name, email, role, account status, balance, and update time.

## Subscription purchase history

`GET /api/v1/admin/users/{userId}/subscriptions?page=1&pageSize=20` returns the active subscription and `history: { items, totalCount, page, pageSize, totalPages }`. Page is at least 1 and page size is clamped to 1–100. Purchase ordering is newest first.

`GET /api/v1/subscriptions/purchases?page=1&pageSize=20` now returns `{ items, page, pageSize, total, totalPages }`; consumers that expected a bare array must adapt. `GET /api/v1/subscriptions/me` accepts the same paging parameters and returns separately paged `requests` and `history` objects.

`GET /api/v1/subscriptions/admin?page=1&pageSize=20` applies the same page window to subscription, pending request, and subscription-history collections; each collection has its own total and totalPages fields. Plans and summary counters remain unpaged.

Refund requests remain review-only. No refund execution policy or execution path was enabled by this work.
