# AITutor execution status

Canonical ordered work queue: [GitHub Issue #43](https://github.com/hthuyngan/STUDY_AI-/issues/43)

Branch: `feature/aitutor-payment-wallet-vietqr`  
Checkpoint: `a03d570f56ddd6dae5aa85172556c46234e3aa72` (pushed to `origin/feature/aitutor-payment-wallet-vietqr`; Draft PR [#44](https://github.com/hthuyngan/STUDY_AI-/pull/44))  
Last updated: 2026-12-05 (UTC+7)

## Completed

| Task | Result | Commit(s) | Verification |
|---|---|---|---|
| REC00 | Recovered PAY03.1 implementation and preserved checkpoint | `8e293bc`, `9fe41a31768d9f86e91584177c72258595ffa34` | Backend build passed; targeted tests 8/8; full suite baseline 390 passed, 6 existing failures; migration SQL generated. |
| PAY03.2 | Expiry worker, atomic/idempotent reconciliation, late-transfer evidence/resolution and concurrency test prepared | `3bc499328e04e35df14db61113963577a020bb74` | Backend build passed; 10 financial unit tests passed; SQL Server integration test prepared but not run because SQL Server image layers are blocked by proxy. |
| PAY04 | Learner wallet balance, ledger, VietQR top-up, transfer reference copy, report/cancel, server status and refresh/poll behavior | `7ff725edb69d82853e0ba32e6366af0dea004420`, `911e999` | `npm run build` passed (TypeScript and Vite); no browser/API E2E yet. |
| PAY05 | Learner plan prices/benefits, wallet and direct VietQR checkout, current entitlement/quota/expiry, purchase history, pending order status | `153b8153864a59c2ca23a58a56d9e6644e7c18fc` | `npm run build` passed. Direct orders remain pending until server admin verification; active subscription renewal/switch stays blocked per policy. |
| PAY06 | N/A: inspected teacher workspace and payment domain; classes, assignments, grading and profile contain no paid enrollment, earning, commission, or payout model. No teacher finance behavior added. | current branch | Code/model audit: `ClassroomEntities.cs`, `TeacherProfile.cs`, `Features/Teacher/*`; no payment/earnings endpoints. |
| PAY07 | Admin financial operations UI: paged/searchable orders, explicit amount/reference review, late-transfer evidence/resolution, bank destination, audit and reconciliation; package management remains in admin subscriptions. | `ef9f44f`, `d3f3386` | `npm run build` passed. Role protections remain enforced by existing admin-only API routes. Browser/API acceptance is pending PAY09–11/QA02. |
| PAY08 | GATED: no refund authorization/eligibility policy, refund persistence/ledger API, or teacher earnings/withdrawal model exists. UI does not claim manual refunds complete; exceptional late-transfer action remains `manual_refund_required`. | current branch | Audited repository via `rg -n -i 'refund|withdraw|payout|disbursement|chargeback' backend/src/StudyAI.Api frontend/src docs/payment`; found only late transfer manual handling. No policy invented and no real transfer made. |
| PAY09–11 | Partial: added controller ownership and admin-role metadata tests; wallet/package/admin finance UIs are implemented. | pending commit | `npm run build` passed. C# unit test could not run because `dotnet` is absent in this execution environment; SQL Server fixture and browser E2E remain unavailable. |
| AUDIT01 | Partial: reviewed role/API/inventory documents, payment and teacher models, and six baseline failures; corrected the provider readiness contract and its stale test. Full rerun and broad role/data inventory remain blocked. | `fa69306` | Evidence: `docs/audit/AITUTOR_FULL_SYSTEM_AUDIT.md`. `dotnet` is unavailable; route count and six failures not freshly reproduced. |
| AI01 | Partial: provider management already supports encrypted write-only keys, provider model discovery, live generation check, timeout/rate-limit mapping and honest runtime-provider readiness. Legacy static OpenAI readiness now requires verification; C# tests and live credential smoke tests remain pending. | `fa69306` | See `docs/operations/AI_PROVIDER_MANAGEMENT.md`; no provider credential used in this run. |
| AI02–08 | Partial source audit: tutor hints/steps/KaTeX, conversations, lexical knowledge retrieval, learning analytics, authoring/review, and AI admin telemetry found; no image/OCR implementation found. Model quality and sensitive runtime behavior remain unverified. | pending commit | `docs/audit/AI_VALIDATION_REPORT.md`; no model output was fabricated or generated. |
| DATA01 | Partial: source dataset structure and references audited; stale manifest counts corrected. Found 519 questions marked published while validation says human review required, repeated prompt groups and missing per-question verification metadata. SQL/data preservation and independent solution review remain open. | pending commit | `scripts/audit_math12_dataset.py`; `docs/audit/DATA_VALIDATION_REPORT.md`; zero structural errors, no database touched. |
| ROLE01 | Partial: role shells, API/controller surfaces, role policies and existing ownership tests inventoried. Fixed direct question publish so it requires prior approval; regression tests added. Browser and API role matrix remain unrun. | pending commit | `docs/audit/ROLE_COVERAGE_REPORT.md`; `dotnet` unavailable. |
| UI01 | Partial static review: payment/admin flows include status, loading/error/empty, form labels, announcements, QR alt text and small-screen table scrolling. Frontend build passes; browser/responsive/accessibility walkthrough is pending. | pending commit | `docs/audit/UI_ACCESSIBILITY_REPORT.md`. |
| SEC01 | Partial source review: found and fixed direct question publication bypass; reviewed JWT secrets, refresh cookie, KaTeX rendering, uploads, EF query use and financial controls. Runtime penetration/integration review and global rate limiting remain open. | pending commit | `docs/audit/SECURITY_REVIEW_REPORT.md`; no raw SQL matches; tests unrun due missing .NET. |
| SQL01/PAY12 | Prepared: real SQL Server schema and concurrency integration cases now cover concurrent debit, duplicate confirmation, subscription activation, reference reuse and rollback; local migration/preservation guide updated. Execution blocked because SQL image layers are denied by proxy and `dotnet` is absent. | `8028a9d` | `docs/payment/LOCAL_SQL_VERIFICATION_GUIDE.md`; no production DB touched. |
| QA01 | Partial: reran available frontend production build successfully; documented each baseline failure and its limits. Full backend suite cannot start because `dotnet` is absent. Existing DNS-dependent video tests fail in this environment before their mocked HTTP requests; route inventory, teacher DbContext architecture, and system health expectation need a .NET-enabled run and targeted fixes. | `8028a9d` | `npm run build` passed; Vite reports existing >500 kB bundle warning. See `docs/payment/BASELINE_FAILURES.md`. |
| QA02 | Blocked: no runnable browser/API environment for role, payment, responsive, accessibility or screenshot evidence. No real transaction or fake confirmation used. | pending | Complete in a browser-enabled environment. |
| FINAL01/PAY13 | Blocked verdict recorded; traceability and operational handoff written, but backend/SQL/browser gates and independent review remain. | pending | `docs/payment/PAYMENT_FINAL_ACCEPTANCE.md`; verdict BLOCKED. |

## Blockers and known findings

- SQL Server container image retrieval is blocked by the Cloud proxy. Real migration, concurrency, rollback, and representative existing TEST database verification remain pending. Do not use production `StudyAIDb`.
- Six pre-existing full-suite failures are recorded in `docs/payment/BASELINE_FAILURES.md`; they were not all reproducible here. No tests were removed or weakened.
- Frontend build reports the existing large bundle warning (>500 kB); build succeeds.
- GitHub CLI token returned HTTP 401 during PAY06 checkpoint update. PAY06 and later local commits are not pushed, and Issue #43 / draft PR #44 could not be updated after that point. Earlier commits through `a208f81` were pushed; retry GitHub operations after credentials are restored.
- `dotnet test backend/tests/StudyAI.UnitTests/StudyAI.UnitTests.csproj --no-restore --filter FullyQualifiedName~PaymentsControllerTests` could not start: `dotnet: command not found`. New tests are unverified until run in a .NET 10 environment.
- PAY04/PAY05 need browser E2E and responsive/accessibility review in PAY09–11 and QA02.
- A draft PR has not yet been created; create/update it during the next checkpoint.

## Next task

Next: retry QA02 and FINAL01/PAY13 in a browser-enabled .NET/SQL Server environment; current verdict remains BLOCKED.

## Remaining queue

PAY09–11, AUDIT01, AI01–08, DATA01, ROLE01, UI01, SEC01 and SQL01/PAY12 have implementation/audit work recorded above; several remain partial or blocked pending runtime verification. QA02 and FINAL01/PAY13 remain blocked. Current GitHub credentials work; continue pushing checkpoints and updating Issue #43/draft PR #44.
