# Implementation plan

Implementation owner: Codex Cloud (single writer), per the user's explicit handoff from Codex Local. Continue from this plan and existing `PROGRESS.md`; do not restart planning or hand off implementation to Antigravity. The prior PRE00 pause was superseded by the complete execution order committed as `5abaf37e5066736f9d90da1647dde14bdfbfac59`; PRE00 failures remain in the regression backlog but do not block independent product work. All database-safety, security, quality and release gates remain in force.

1. Complete and maintain the audit in `00_CURRENT_STATE_AUDIT.md`, identify current repository state and dirty/untracked user data. Preserve prior changes; do not reset or clean them. Work on the already checked out branch `feature/unified-course-content-management`; do not create a branch or worktree.
2. Freeze state/role/access/payment rules and source-to-target mapping. Identify authorization owners and every route/UI affected. Resolve open decisions in writing before destructive schema/API changes.
3. Design backward-compatible course membership/content references and migration. Define dedupe, orphan and conflict handling plus measurable pre/post counts and rollback boundary.
4. Implement one end-to-end vertical slice at a time: schema/model/API authorization, service rules, FE learner/teacher/content-manager flows, then dependent teaching and reporting functions. Keep old read compatibility only for the planned migration window.
5. Implement real incoming payment adapter/webhook separately from course restructuring, retaining ledger/idempotency guarantees. The current provider comparison favors SePay for a bank-transfer MVP: official material states personal bank accounts are supported, a free plan includes 50 monthly incoming transactions and webhook/API, and an isolated Test Mode simulates payments without live balance effects. Confirm account plan availability, applicable overage cost and legal/account terms before production configuration. Keep provider integrations behind an adapter so an alternative can be selected without replacing Wallet/PaymentOrder/Ledger. Compare against payOS, VietQR, MoMo and VNPay using official sources as documented in `00_CURRENT_STATE_AUDIT.md`.
6. Migrate existing data with an idempotent, observable, reversible rollout. No production switch or live charge. Keep production credentials in secret configuration, never source/logs.
7. Verify only on isolated `StudyAIDb_Clean_{GUID}` databases. Exercise relevant unit/integration/browser flows only after confirming the DB connection target; fail closed if configuration is ambiguous.
8. Perform focused security/accessibility/performance and regression review; update API contracts and operator/runbook instructions; capture evidence; commit verified task-owned changes in phase-sized commits and push the task branch. Do not merge to main or force-push.

## Phase sequence

Execute the user's exact sequence: P00 audit/plan; P01 unified course domain; P02 SQL migration; P03 course lifecycle; P04 Content Manager teacher management and approval; P05 enrollment and wallet integrity; P06 Course-scoped assignments, exams, schedule, announcements and grading; P07 Content Manager frontend; P08 Admin frontend; P09 Teacher frontend; P10 Student frontend; P11 retire legacy Classroom business flows; P12 real payment integration; P13 full regression/browser QA; P14 final acceptance. Each phase includes implementation, focused tests, fixes, a truthful progress update and a phase-scoped commit of verified task files. Push the branch after validation. Do not claim a phase or check passed without evidence.

Required coverage across the phases: backend and append-only SQL migration; RBAC at API/service and UI; all four roles; unit and isolated-database integration tests; real browser QA; free and paid cross-role E2E; performance regression against PERF01–PERF05; DatabaseSafetyGuard; Git delivery and final acceptance. Do not migrate the main database. Never infer refund, teacher revenue share or settlement policy.

The phase plan must include all four role experiences, unit/integration/browser/cross-role checks, PERF01–PERF05 regression, DatabaseSafetyGuard verification, Git delivery and final acceptance. Financial rules not explicitly approved (refunds, commission/revenue share, held-funds settlement policy) must remain unchanged and be surfaced as acceptance questions rather than inferred.

## Exit gates

## Test execution strategy — approved Targeted Testing / Milestone Regression

For each implementation batch, run only the targeted tests covering changed source, its affected business behavior and dependent consumers. Reuse valid build/test evidence while the relevant source and environment remain unchanged; do not repeat unrelated audits or builds. Do not rerun the full suites after each small change. Group related changes as complete vertical slices and use only owned, isolated `StudyAIDb_Clean_{GUID}` databases for SQL-backed tests, reusing them only when the fixture's ownership, isolation and reset contract is verified. Never weaken/skip tests or claim unverified checks passed.

- M01 (P00–P06): full backend, SQL integration, migration, RBAC and course lifecycle regression.
- M02 (P07–P11): frontend typecheck, lint, build, Vitest and four-role browser QA.
- M03 (P12): financial integrity, payment security, SePay, wallet, enrollment and subscription regression.
- M04 (P13–P14): full-stack regression, performance, security, cross-role E2E and final acceptance.

High-risk finance, authorization, migration and concurrency changes require targeted SQL integration in the same feature batch, not deferred to a milestone. If a safe isolated target is unavailable, continue independent work and record the exact blocker.

- Course lifecycle and manager-only moderation enforced in API and UI; learner enrollment and entitlement correct for free and paid courses.
- All teaching capabilities and historical records remain reachable after migration; no active enrollments are lost or duplicated.
- Payment event authenticity, idempotency, concurrency, amount/reference validation, reconciliation and failure/retry behavior demonstrated with provider's approved test mechanism.
- Isolated-database validation complete; no `StudyAIDb` mutation; rollback and deployment instructions reviewed.
- Production payment and live payout remain disabled until explicit operational/legal readiness gates are satisfied.
