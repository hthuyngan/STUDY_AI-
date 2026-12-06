# PAY00 Project audit

Audit baseline: branch `feature/aitutor-payment-wallet-vietqr`, commit `7dab9b56c576e64297f6d124e8f3dcebc1015eba` (repository main). Scope inspected: repository guidance, API models/controllers/data context/migrations, authorization, AI quota services, frontend student/admin workspaces and package scripts.

## Roles and accounts

- IMPLEMENTED: `learner`, `teacher`, `content`, and `admin` account roles. Account persistence is in `Users`, with password hashing and role claims enforced by API authorization.
- IMPLEMENTED: admin, teacher, content, and learner workspaces and permission checks.
- NOT APPLICABLE: creating additional staff roles. Existing roles cover the requested workflows.

## Existing commercial and quota capabilities

- IMPLEMENTED: subscription plans, user subscriptions, subscription requests, and subscription history with a SQL Server migration.
- IMPLEMENTED: admins configure monthly VND price, daily AI request limit, benefits, and active status. The free plan has a zero-price invariant.
- IMPLEMENTED: backend subscription entitlement and AI quota reservation checks.
- PARTIAL: subscription request review activates entitlements administratively for 30 days. It is not linked to payment, has no purchase price/benefit snapshot, and does not expose paid self-service checkout.
- IMPLEMENTED: admin subscription management UI and learner subscription/account UI.
- NOT IMPLEMENTED: wallet, payment order, VietQR, payment transaction, bank configuration, refund, withdrawal, teacher earnings, or financial reconciliation.
- NOT IMPLEMENTED: bank API integration or webhook. Any initial transfer verification must be manual and admin-authorized.

## Security and database architecture

- IMPLEMENTED: ASP.NET Core authorization attributes and roles, authenticated learner endpoints, admin-only subscription administration, SQL Server EF Core, migrations, and a database safety guard.
- IMPLEMENTED: subscription updates use serializable transactions and optimistic row-version checks.
- NOT IMPLEMENTED: financial ledger invariants, payment idempotency, bank reference uniqueness, or financial audit records.
- REQUIRED: all new money operations use SQL transactions, decimal VND amounts, immutable ledger entries, database uniqueness/concurrency controls, and learner ownership checks. The production database `StudyAIDb` must not be used by automated checks.

## Acceptance baseline and environment

- Frontend: React, TypeScript, Vite, Bun; frontend package scripts include `typecheck` and `build`, and the observed `package.json` has no `lint` or `test` script. Existing Bun tests are run directly by Bun.
- Backend: .NET 10, EF Core SQL Server, xUnit. SQL integration tests require SQL Server and disposable `StudyAIDb_Clean_<GUID>` databases.
- In this Cloud environment, frontend install, 4 existing frontend tests, frontend build, API build, and API health/OpenAPI smoke checks passed. The existing unit suite reported 382 passed and 6 failed. Two video verification checks failed because external DNS resolution is unavailable. Other existing failures cover the route baseline, architecture, system health, and AI provider status.
- SQL Server image layer downloads were denied by the Cloud network proxy at `centralus.data.mcr.microsoft.com`. SQL integration and migration application therefore remain unverified. No migration was applied to `StudyAIDb`.
- Production bank account details, bank BIN, fee rules, refund rules, and commercial offer prices are not present in the repository audit. Do not invent them. The VietQR order flow must fail closed until bank account configuration exists.

## Phase classification at audit

| Phase | Status | Evidence or dependency |
|---|---|---|
| PAY00 | IMPLEMENTED | This audit |
| PAY01 | NOT IMPLEMENTED | No wallet or financial ledger entities |
| PAY02 | NOT IMPLEMENTED | No payment order or VietQR flow |
| PAY03 | NOT IMPLEMENTED | No payment idempotency or reconciliation |
| PAY04 | NOT IMPLEMENTED | No learner wallet UI |
| PAY05 | PARTIAL | Existing plans and entitlement/quota, no paid checkout |
| PAY06 | IMPLEMENTED BUT NOT VERIFIED | Teacher role and teaching workspace exist, but audit found no paid-classroom commerce or earnings |
| PAY07 | NOT IMPLEMENTED | Subscription admin UI exists, financial admin absent |
| PAY08 | NOT IMPLEMENTED | No refund or withdrawal flow |
| PAY09 | PARTIAL | Existing role authorization is present; financial controls absent |
| PAY10 | PARTIAL | Existing suites exist; targeted payment tests not yet present |
| PAY11 | BLOCKED | Payment app flow and SQL service are unavailable in this environment |
| PAY12 | BLOCKED | SQL Server image host denied by environment proxy |
| PAY13 | BLOCKED | Depends on the preceding mandatory checks |

The implementation must not claim complete acceptance until the pending SQL, integration, and browser checks are run against disposable test infrastructure.
