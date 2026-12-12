# Course unification and payment integration progress

Updated: 2026-12-13 (Asia/Bangkok).
Branch: `feature/unified-course-content-management` (existing branch; no new worktree).
Owner: Codex Local per the user's ownership change. Antigravity is not participating.
Latest Codex checkpoint: `7246caae` (pushed to the existing branch; this records safe migration and audit/test corrections, not completion of P00–P14).

## Completed in this Codex run

- Updated repository `AGENTS.md` to make Codex responsible for audit, planning, implementation, review, tests, remediation and acceptance; retained the security, DatabaseSafetyGuard, database, Git and quality rules.
- Preserved the existing branch, workspace changes and untracked evidence/artifacts.
- Updated the implementation plan for P00–P14, all four roles, RBAC, migration, payment, test coverage, PERF01–PERF05, Database Safety, Git delivery and acceptance.
- Researched official payment-provider onboarding, test methods and pricing evidence. SePay remains a provisional bank-transfer choice; provider account terms and exact production price must be verified before enablement.
- Reviewed the inherited course migration and removed fabricated zero-tuition `CourseEnrollment` rows and arbitrary first-Course mapping. Legacy rosters remain in their source table; historical content maps only when exactly one Course matches. Converted legacy Classroom rows are draft Courses pending Content Manager review.
- Updated unit test expectations for Course independence from legacy Classroom lifecycle and added the new routes to the route contract test.

## Verification

- Backend `dotnet build backend/src/StudyAI.Api/StudyAI.Api.csproj --no-restore`: PASS, 0 errors; the clean rebuild surfaced 50 pre-existing nullable warnings across legacy services (including `TeacherWorkspaceService` and `StudentPracticeService`). The earlier incremental build had reported 0 warnings.
- Backend unit tests: PASS, 469 passed / 0 failed.
- Frontend `npm run build`: PASS. Vite reports a >500 KB chunk-size warning; no lazy loading was introduced. Frontend Vitest: PASS, 23/23 tests.
- Integration tests and browser QA: NOT RUN. `ConnectionStrings:DefaultConnection` is not configured in this shell. No database was queried or changed; in particular, no operation was performed on `StudyAIDb`.
- Generated the migration SQL script from `20261211022212_SeparateLessonAssessmentsAndExamTemplates` through `20261212173657_UnifyCourseAggregate`: PASS. Static inspection confirmed no zero-tuition roster insert and no `TOP 1` selection. The migration remains unapplied and has not yet been rehearsed on `StudyAIDb_Clean_{GUID}`; script generation is not a database execution test.

## Phase status

- **P00 — Audit and plan:** IN PROGRESS. Ownership and phase plan are updated. The complete route/FK/index, PERF01–PERF05 and frontend consumer inventory remains open. Historical DB counts in prior workspace notes are unverified.
- **P01 — Unified Course Domain:** PARTIAL. Existing model, service, controller and UI changes compile; unit suite passes. RBAC and cross-role integration/browser behavior still need isolated validation.
- **P02 — SQL Migration:** PARTIAL. Unsafe roster-finance fabrication and ambiguous auto-mapping were removed. SQL Server rehearsal, migration diff verification and before/after history counts are still required.
- **P03–P14:** NOT ACCEPTED. Workspace contains changes touching these areas, but they have not passed phase-level review/verification or been committed by Codex.

## Payment status

- **IMPLEMENTED:** SePay API-key webhook validation, provider transfer/reference/account/amount checks, duplicate handling, existing wallet/ledger credit and late/mismatch reconciliation paths are present in the workspace.
- **SANDBOX VERIFIED:** NOT VERIFIED in this run.
- **PRODUCTION CONFIGURATION REQUIRED:** Yes. No provider API key or account configuration is available in this shell.
- **PRODUCTION VERIFIED:** NO. No live payment was initiated or authorized.
- Live payout remains disabled. Do not infer refund, commission or teacher revenue-share policy.

## Remaining work and release gates

Complete and verify P00–P14 in order, run isolated SQL integration and cross-role browser E2E only with a confirmed `StudyAIDb_Clean_{GUID}` target, review PERF01–PERF05 and Math 12 self-study regression, update progress after each phase, and commit only scoped verified work. Do not apply migrations to `StudyAIDb`, commit secrets, merge main or claim checks not performed. The supplied request attachments are truncated at their final sentences; missing acceptance details have not been invented.

## PRE00 pause checkpoint — 2026-12-13

Course/payment implementation is paused while the database lifecycle and agent ownership PRE00 work is completed. The latest course checkpoint remains the existing P00/P01/P02 partial state above; P03–P14 remain unaccepted. PRE00 full-suite integration verification currently fails 24/313 on two consecutive runs; see `../environment-audit/DATABASE_REGRESSION_REPORT.md`. Do not advance course phases until PRE00 is committed and the failures are triaged.
