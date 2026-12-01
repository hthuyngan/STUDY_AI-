# P05C Subscription — Local handoff (implementation incomplete)

Branch: `feature/student-role-vibe-redesign`
Base: `cdbb2bcd02f7595ac1314088a20eb30c09430f37`

## Implemented in this checkpoint

- Added `SubscriptionPlan`, `UserSubscription`, `SubscriptionRequest`, and `SubscriptionHistory` entities and EF mappings.
- Added migration `20261130100000_AddSubscriptions`, with additive tables and idempotent default-plan inserts (Free: 10/day, Plus: 50/day, Premium: 200/day).
- Added `/api/v1/subscriptions` endpoints for plan listing, current Student plan/usage/history, upgrade requests, Admin listing, plan edits, and request review.
- Added a Student-only quota reservation method to the existing AI usage service and connected it to AI Tutor message generation. Other AI entry points are not yet integrated.

## Not complete

- No Admin or Student subscription UI; existing proposal UI remains.
- Admin direct grant, renewal, cancellation, expiration processing/history and robust idempotent lifecycle are incomplete.
- Entitlement is not enforced for AI hints or error analysis. AI Tutor reservation concurrency relies partly on the existing per-process lock; cross-instance guarantees need review.
- Subscription APIs and migration have not been built or run. No runtime/authorization/quota tests have been performed.
- No database migration has been applied. This handoff does not authorize applying it to a database.

## Local verification steps

1. Review the diff and confirm the target connection string/database name before any migration. Do not reset the database. Apply only the additive `20261130100000_AddSubscriptions` migration through the approved Local deployment process after reviewing its SQL.
2. Build the backend and frontend, then run targeted checks for Student/Admin authorization, default Free entitlement, concurrent AI reservations, reservation release on provider failure, expiration fallback, and request review idempotency.
3. Verify `/api/v1/subscriptions/plans`, `/me`, `/requests`, `/admin`, `/admin/plans/{id}`, and `/admin/requests/{id}/review` using Student and Admin accounts.
4. Complete UI and remaining AI entry-point integration before considering P05C acceptance.

Status: **P05C — Implementation Incomplete.** No build or tests are reported as passing.
