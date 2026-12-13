# Local Final Acceptance Report — Course Unification

Date: 2026-12-14 (Asia/Bangkok)\
Branch: `feature/unified-course-content-management`\
Cloud handoff: `703534b24d3cef0a1db6bfe66eb3a3c6302f810e`

## SePay Local Polling continuation — 2026-12-14

The later Local-only decision supersedes earlier webhook/CLI acceptance notes below. The active implementation now uses one 30-second SePay API Polling worker and the existing PaymentOrder/Wallet/Ledger settlement path. It persists a sweep cursor and in-progress marker, retries incomplete sweeps from the same cursor, spaces calls and honors HTTP 429 `Retry-After`. Checks cover the selected bank account, destination number, incoming direction, SEVQR plus legacy ST references, integer amount, transaction timestamp and payment-order time window. Provider transaction identity is idempotent; mismatched and additional transfers retain reconciliation evidence. Invalid/future-dated events keep the cursor for retry. Webhook route/auth/settlement source and webhook Admin status have been removed; no CLI or proxy remains.

Targeted implementation verification: payment polling/adapter unit tests **11/11 PASS** and isolated SQL polling recovery/financial lifecycle tests **2/2 PASS**. The tests use only the fixture-owned `StudyAIDb_Clean_{GUID}`; `StudyAIDb` was not used. No LIVE token was entered, no SePay LIVE call or real transfer was performed. Consequently source and targeted test acceptance are complete, while operational LIVE readiness remains pending secure local token entry and a successful Admin sync/account match. No real-money transaction should be used as a test.

## Verdict

**PARTIAL ACCEPTANCE — final P00–P14 acceptance is not granted.** M01 targeted SQL/backend regression and M02 frontend/responsive role-rendering checks passed. The exercised M03 financial/security paths passed, but unmodified SePay CLI delivery is blocked by masked authentication. M04 remains unaccepted because the complete cross-role business E2E and PERF01–PERF05 measurements were not demonstrated.

## Environment and safety

- Node `v24.20.0`; .NET SDK `10.0.404`; SQL Server Express available; Chromium available.
- Test/migration database: owned isolated `StudyAIDb_Clean_7026cf8889154f759b0d81387b29b709`, created and tracked by `DisposableDatabaseOrchestrator` with its per-run ownership token.
- `StudyAIDb` was not configured as a test target and was never tested or migrated. No live money movement or paid external service was used.
- Existing untracked files and protected `.playwright-cli/` and `output/` data were preserved; no worktree was created.

## Verification results

### M01 — Backend and SQL Regression: targeted PASS

- Unit tests: 503/503.
- Financial, enrollment, schema, migration and course-assignment SQL integration selection: 26/26.
- Legacy migration rehearsal: 2/2. It confirmed historical Classroom and roster retention, draft Course conversion, and no generated `CourseEnrollment`/paid entitlement.
- Course lifecycle/moderation, admin-payment authorization and Content Manager security selection: 8/8.
- Results: `backend/tests/StudyAI.UnitTests/TestResults/local-m01-unit.trx`; `backend/tests/StudyAI.IntegrationTests/TestResults/local-m01-m03-sql-retest.trx`, `local-historical-migration.trx`, `local-m01-m03-rbac.trx`.
- Scope limit: these are targeted selections, not a fresh full IntegrationTests suite run.

### M02 — Frontend Regression and Browser QA: PASS for tested scope

- Typecheck, ESLint (0 errors; 4 pre-existing warnings), Vite production build and Vitest (56/56) passed.
- Authenticated Admin, Content Manager, Teacher and Student sessions rendered at 1440, 768 and 390px. At 768/390px document scroll width matched viewport width for each role.
- A browser-observed missing favicon was fixed by adding `frontend/public/favicon.svg` and linking it from `frontend/index.html`; a fresh Chromium page then loaded with no console errors. An initial unauthenticated refresh 401 was an expected expired/missing-session request during login bootstrap.
- Twelve QA screenshots remain in `.playwright-cli/` (three viewports per role). No user artifacts were removed.
- Scope limit: this confirms role rendering and responsive layout; it is not the complete P13 cross-role business workflow.

### M03 — Financial Integrity and Security: tested paths PASS; Sandbox BLOCKED

- The 26 SQL cases include internal payment lifecycle, reconciliation/idempotency, enrollment/date/capacity and wallet-entitlement coverage; 8 additional API/RBAC/payment-boundary checks passed.
- `dotnet list ... --vulnerable --include-transitive` found no vulnerable packages for the IntegrationTests project.
- SePay Sandbox is configured; unmodified CLI forwarding sent a masked authorization value and received 401. A modified loopback proxy enabled payload and replay testing, but did not establish direct provider authentication. No production/live payment was attempted.

### M04 — P13–P14: NOT ACCEPTED

- Not demonstrated: full teacher→Content Manager moderation→student enrollment→Course roster/content/schedule/notice→assignment submission/grading→released exam/result→completion/settlement E2E, including UI/API and database/ledger assertions.
- Not demonstrated: representative PERF01–PERF05 load/sample set with recorded P50/P95/maximum latency.
- Final acceptance is therefore withheld pending these gates and SePay Sandbox evidence where credentials are available.

## Remediations included

- Replaced unsafe migration-test database create/drop paths with owned disposable database orchestration and token-validated cleanup.
- Corrected safety-guard checks to inspect the actual fixture connection string when the fixture provisions its own isolated database.
- Added the teacher exam identifier expected by the assignment fixture query.
- Made the pagination test robust when multiple accessible status regions are present.
- Added an SVG favicon to remove the observed browser 404.

## Repository records

Detailed dated evidence and the remaining acceptance gates are recorded in [`PROGRESS.md`](PROGRESS.md). Do not represent this partial result as full P00–P14 completion.

## Follow-up after d37acfa0 — 2026-12-13

**Verdict remains PARTIAL / NOT ACCEPTED.** The full SQL IntegrationTests run produced 304 passed and 24 failed out of 328; individual fixes and targeted retests do not replace a passing final suite. A focused G03 wallet/subscription case now passes using the supported simulated Demo flow; additional resource, question-bank and AI-provider focused retests passed. Answer-order changes are being reverified, including preservation of true/false statement order and results.

SePay Test mode and CLI are configured. Simulated events reached the backend, but the CLI forwarded a masked Authorization value and the backend returned 401; unmodified provider-to-backend authenticated delivery is **BLOCKED**, not passed. The attempted CLI order remained pending with no credit. An independent authenticated negative/duplicate HTTP test on an ownership-verified isolated database produced one simulated ledger credit for its 60,000 VND test order. There was no real payment. The complete cross-role workflow and measured PERF01–PERF05 remain outstanding.

Using an explicitly modified loopback proxy that injected the locally entered test key, the Sandbox-generated 50,000 VND payload returned 200 and settled the test order. Replaying the same SePay event returned 200 without a second credit; SQL showed 110,000 VND and two ledger entries total for the separate 50,000 and 60,000 VND test orders. This is payload/idempotency evidence only; direct unmodified CLI authentication remains blocked.

The user clarified that the requested multiple-choice questions have exactly one correct answer. Single-answer grading now resolves legacy letter keys against canonical options without confusing an option whose text happens to be a letter; shuffled session display order is preserved for resume and results. The focused assessment/scoring unit selection passed 11/11 (`local-assessment-answer-final.trx`), and the SQL practice/assessment selection passed 15/15 (`local-assessment-answer-sql-final.trx`). Full acceptance remains open pending the other gates above.

The continuous API test for one approved paid Course now covers enrollment, material upload and download, assignment submission and grading, completion and settlement, with enrollment and wallet/ledger checks. It passed 1/1 on an owned isolated SQL database (`local-course-material-financial.trx`); exam submission, result release and browser execution are still outstanding. The Math12 package import remains failing because multiple assessments refer to the same lesson despite a unique lesson-assessment constraint; historical content has not been altered on speculation.

## SePay LIVE preparation — 2026-12-13

**Verdict: NOT READY for LIVE.** `SEVQR` VietQR/reference handling and account consistency checks were added. The isolated SQL financial lifecycle retest passed 1/1 for wrong incoming account, wrong order account, wrong amount, valid settlement and sequential duplicate. No live transaction was made. Direct authenticated SePay Sandbox forwarding remains unverified (CLI forwarded masked Authorization and received 401); proxy-injected credentials are not accepted as LIVE evidence.

The public HTTPS hostname, LIVE account configuration, secret provisioning, persistent application storage, SQL backups and operational monitoring are outstanding. Sandbox and LIVE must have separate deployments, credentials, bank accounts and databases; this is not yet verified. Endpoint path is `/api/v1/payments/webhooks/sepay`; no actual public URL exists yet. Do not enable real payments until the direct webhook, deployment and reconciliation checks pass. The existing admin bank-account API is read-only; no main database change was performed. Existing final-regression and performance blockers remain open.

### Updated direction: local API polling

The hosting and mandatory webhook direction above is superseded by the user's local API polling decision. **Verdict remains NOT READY:** the polling worker, durable recovery, cross-channel deduplication and local token provisioning are not implemented or tested. Plan-specific API limits remain unknown. See [SEPAY_LOCAL_POLLING_CHECKPOINT.md](SEPAY_LOCAL_POLLING_CHECKPOINT.md) for the verified API facts and unresolved financial cases. The previous SEVQR test results remain valid; no new LIVE or SQL tests were executed for this investigation.

The subsequent source follow-up added a validated v2 transaction model and an unwired settlement entry point, including on-time transfers processed after expiry. Unit tests passed 8/8. The fixture-owned isolated SQL lifecycle test passed 1/1. This does not implement polling, prove cross-channel transaction identity, or establish LIVE readiness.
