# AITutor V4 — Implementation Plan

## Baseline (2026-12-10)

- Repository: `hthuyngan/STUDY_AI-`, branch `feature/content-manager-v3`, HEAD `a567d915` (matches the requested baseline).
- The working tree already contains user changes in `backend/data/math12/validation_manifest.json`, Content Manager V3 review reports, local test evidence, `.playwright-cli/`, `output/`, and release artifacts. These are preserved and excluded from this change.
- Existing full-system acceptance report records software acceptance as verified, while R02 content approval remains pending. Financial isolated checks and concurrency checks have prior PASS evidence, but no live payment provider was exercised.
- Existing financial foundation includes Wallet, WalletTransaction, PaymentOrder, SubscriptionPurchase, BankAccountConfig, FinancialAuditLog, wallet top-up, subscription checkout, VietQR details and admin review. It currently supports Admin-confirmed transfers and lacks a complete Teacher wallet, paid course enrollment, held tuition, settlement and withdrawal lifecycle.
- `StudyAIDb` is protected. Any new migration must be rehearsed only against a fresh `StudyAIDb_Clean_{GUID}` clone after backup `COPY_ONLY`, `RESTORE VERIFYONLY`, and clone integrity checks. No automated test, seed, or migration may target `StudyAIDb`.

## Dependency order and acceptance gates

| Order | Phase | Work and exit gate | Status |
|---|---|---|---|
| 0 | Baseline and plan | Record branch/HEAD, dirty tree, existing acceptance evidence, dependencies and safety gates. | Complete (source review; no DB access) |
| 1–2 | Global/Admin simplification | Inventory all four roles, classify controls, remove dead/duplicated workflows while preserving real APIs, RBAC and security history. | Partial: Admin finance screens are read-only; remaining role/global controls are not yet reviewed |
| 3 | AI provider acceptance | Audit generation readiness gates, persistence/restart behavior, runtime usage in Student/Teacher/Content, discovery timeout/cache and actual-success status. | Partial: Student status now distinguishes configured from verified activity and allows a real request attempt; runtime/restart and other roles still need acceptance |
| 4–5 | Content/Teacher workflows | Preserve legacy lifecycle reads; simplify publish and assessment creation; enable valid course self-publication; automate exam defaults/results where supported. | Partial: owner-only Teacher self-publish endpoint and UI implemented; unit-covered. Content Manager and exam workflow acceptance remain pending |
| 6 | Wallet foundation | Extend existing schema and ledger for Teacher, holds, settlements and withdrawals without direct balance edits or duplicate wallet systems. | Pending: schema and safe isolated migration rehearsal required |
| 7, 12 | Top-up and provider modes | Separate QR generation, payment confirmation and payout. Implement safe DEMO isolation; LIVE only with verified supported provider/configuration. | Pending |
| 8–11 | VIP, enrollment, settlement, withdrawal | Wallet-only VIP; paid/free enrollment with price snapshot and held funds; owner-only course completion settlement/refund; withdrawal requests with safe payout state machine. | Partial: new VIP purchase UI only offers wallet checkout; no course escrow/settlement/withdrawal implementation yet |
| 13–15 | Admin/role UIs and learning | Read-only finance for Admin; shared Student/Teacher wallet; availability-aware learning/support states. | Partial: Admin UI is now read-only for orders, VietQR, refunds, wallet balance/ledger, reconciliation and audit; shared Teacher wallet and role review remain |
| 16 | Performance | Measure and address duplicate APIs, N+1, inactive-tab fetches, search/pagination and external timeouts without cross-user cache leakage. | Pending |
| 17 | Database/migrations | Back up and rehearse migration on isolated GUID clone; validate constraints, idempotency and rollback before considering production application. | Pending |
| 18–19 | Regression/demo UAT | Financial negative/concurrency matrix and four-role demo workflow on isolated DB only; responsive 1440/768/375. | Pending |
| 20 | Delivery | Complete requested reports and isolated demo startup guidance; commit/push only reviewed project-owned changes; never include secrets, private data or existing user artifacts. | In progress; no commit/push until feature scope and acceptance are complete |

## Implementation constraints

- Preserve `StudyAIDb`, Git user changes, AI keys, historical assessments/snapshots/attempts, payment orders and ledger entries.
- No fabricated success, fake provider in LIVE, direct wallet balance manipulation, identity/ownership bypass, implicit admin approval, or duplicate enrollment charge.
- Do not run tests until the selected connection is verified as an isolated `StudyAIDb_Clean_{GUID}` database. No whole-repository test or browser pass is claimed from existing evidence.
- External payment accounts, credentials and real-money payout remain unavailable until the owner supplies a compatible provider and account setup; DEMO must be database-isolated.
- Keep this plan current at each reviewed checkpoint; do not claim phases complete without implementation and evidence.
