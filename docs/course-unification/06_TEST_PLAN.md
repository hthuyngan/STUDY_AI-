# Test plan

## Execution cadence (approved)

Use targeted tests after each source change, including impacted dependent behavior. Group related changes into complete feature batches; reuse valid build/test evidence and safe owned isolated databases without repetitive provisioning or migration. Avoid full-suite runs after small edits. Never skip tests, weaken assertions, or report unverified checks as passing. At milestone boundaries run:

- **M01 (P00–P06):** Full Backend, SQL Integration, Migration, RBAC, Course Lifecycle.
- **M02 (P07–P11):** Frontend Typecheck, Lint, Build, Vitest, Browser QA for all four roles.
- **M03 (P12):** Financial Integrity, Payment Security, SePay, Wallet, Enrollment, Subscription regression.
- **M04 (P13–P14):** Full-stack regression, Performance, Security, Cross-role E2E, Final Acceptance.

Finance, RBAC, migration and concurrency changes also require targeted SQL Server integration in their implementation batch. Use only verified, owned `StudyAIDb_Clean_{GUID}` test databases; reuse only with documented ownership and isolation. `StudyAIDb` and unknown databases remain prohibited.

Verification status is recorded per implementation batch in `PROGRESS.md`. Run affected unit/UI tests immediately; SQL-backed checks must use a verified owned `StudyAIDb_Clean_{GUID}` target. Never run tests or browser automation against `StudyAIDb`.

## Course and access

- Teacher create/edit/submit, validation, ownership, concurrent edits, review rejection/resubmission and approval/publication.
- Content Manager can review; teacher, learner and Admin cannot invoke review APIs unless a separately approved policy grants it.
- Free enrollment grants access once; paid enrollment remains inaccessible until verified paid state; duplicate/retry requests do not duplicate enrollment/charges.
- Cross-user and cross-course authorization for materials, assignments, submissions, grades, exams and analytics.
- Existing roster/content migration: counts, relationship integrity, dedupe/orphan report, and rollback rehearsal on synthetic/approved isolated data.

## Payments

- Valid signature and invalid signature; replay; duplicate event; reordered events; unknown reference; amount/currency/user/order mismatch; expired/cancelled order; concurrent duplicate delivery; provider timeout/retry; reconciliation discrepancy.
- Verify ledger/order status changes are atomic and idempotent. Browser return, screenshot, QR display and polling cannot settle an order.
- Demo endpoints remain isolated; production has no simulated confirmation. Do not send live payments as a test. Use official sandbox/test credentials or provider-approved non-money test path; payOS's published test guidance describes production transfers rather than a separate sandbox, so do not use it for automated test execution.

## DB and security

- Log selected database identity before test startup and abort unless it matches the unique Clean GUID database; verify fail-closed configuration.
- Check webhook secret handling, replay window, rate limiting, PII minimization, redacted logs, authorization and audit trails.
- Run only focused functional/security/performance checks affected by changes; capture commands, environment/database identity and results without secrets or student PII.
