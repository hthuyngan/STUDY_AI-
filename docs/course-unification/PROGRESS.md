# Course unification and payment integration progress

Updated: 2026-12-14 (Asia/Bangkok).
Branch: `feature/unified-course-content-management` (existing branch; no new worktree).
Owner: Codex as the single writer per repository `AGENTS.md`.

## SePay Local Polling — 2026-12-14

- Replaced the active SePay webhook settlement path with one Local API Polling worker. It checks every 30 seconds, does a one-time initial connectivity check, idles when no eligible unpaid/reconciliation orders exist, spaces API calls, honors HTTP 429 `Retry-After`, and uses a durable `SystemSettings` cursor/in-progress checkpoint so interrupted sweeps replay safely.
- Polling uses the existing `PaymentOrder`/Wallet/Ledger transaction settlement path. It checks bank account UUID/number, incoming direction, SEVQR/legacy ST payment reference, amount, timestamp and order window. Duplicate provider transaction IDs do not create a second wallet entry; amount mismatch and additional transfers are retained for reconciliation. Invalid/future-dated transactions hold the cursor for retry.
- Removed the SePay webhook API route, webhook-specific settlement/authentication code and webhook status UI. No SePay CLI/proxy is part of the application; historical financial records are unchanged.
- Targeted verification: payment adapter/transaction unit selection **11/11 PASS**; polling recovery plus financial lifecycle SQL selection **2/2 PASS** on the fixture-owned isolated `StudyAIDb_Clean_{GUID}`. The SQL test exercised interrupted page replay without a duplicate ledger credit and on-time/duplicate/mismatch/late settlement. `StudyAIDb` was not used.
- LIVE operation is **not yet operationally verified**: no LIVE API token was entered by the user in this run, no request was sent to SePay LIVE, and no real transfer occurred. The app must show a successful sync and the receiving account must match before accepting a transfer. See [`SEPAY_LOCAL_POLLING_CHECKPOINT.md`](SEPAY_LOCAL_POLLING_CHECKPOINT.md) for local token entry.

## Local final acceptance — 2026-12-13

- Synced the branch by fast-forward from the prior local tip to handoff commit `703534b24d3cef0a1db6bfe66eb3a3c6302f810e`; the branch is still `feature/unified-course-content-management`. Existing user data, test evidence and protected `.playwright-cli/`/`output/` artifacts were preserved. No worktree was created.
- Environment: Node `v24.20.0`, .NET SDK `10.0.404`, SQL Server Express reachable, Chromium available. The active test database was the owned isolated `StudyAIDb_Clean_7026cf8889154f759b0d81387b29b709`; migrations and integration tests never targeted `StudyAIDb`. Historical migration rehearsal confirmed Classroom and roster preservation, conversion to a draft Course, and no synthetic enrollment/paid entitlement.
- Fixes: migration tests now create/drop only via `DisposableDatabaseOrchestrator` ownership token; fixture safety checks inspect the actual isolated connection; assignment SQL fixture now supplies its teacher exam ID; pagination test disambiguates multiple status regions; added `favicon.svg` link/asset after browser console showed a missing `/favicon.ico`.
- M01: PASS for targeted backend/unit/SQL/migration/RBAC scope. Unit tests `503/503`; finance/enrollment/schema/migration SQL regression `26/26`; historical migration rehearsal `2/2`; Course approval/moderation, payment admin boundary and Content Manager access regression `8/8`. Evidence: `backend/tests/StudyAI.UnitTests/TestResults/local-m01-unit.trx`, `backend/tests/StudyAI.IntegrationTests/TestResults/local-m01-m03-sql-retest.trx`, `local-historical-migration.trx`, `local-m01-m03-rbac.trx`. These are milestone targeted tests, not a fresh full integration-suite run.
- M02: PASS for frontend regression and responsive authenticated render QA. Typecheck, lint (0 errors; 4 existing warnings), production build and Vitest `56/56` passed. Admin, Content Manager, Teacher and Student sessions were inspected at 1440/768/390px; 768/390 viewport scroll widths matched viewport widths. Fresh Chromium page loaded after favicon fix without console errors. Twelve retained screenshots are in `.playwright-cli/` with timestamps spanning `14-08`–`14-15` Bangkok time. This browser pass covers authenticated role rendering/responsive shell; it does not claim the full business-flow E2E in P13.
- M03: targeted finance/integrity/security regression passed in the 26 SQL tests, including internal webhook lifecycle/idempotency/concurrency checks, plus 8 RBAC/payment-boundary tests; `dotnet list ... --vulnerable --include-transitive` reported no vulnerable packages. SePay Sandbox credentials/configuration are absent, so provider-delivery tests are BLOCKED. No live transaction or cost was incurred.
- M04 / P13–P14: NOT ACCEPTED. Current evidence does not include the complete teacher→moderation→student enrollment→content/assignment/exam/result/settlement UI/API E2E with database/ledger assertions, nor a representative PERF01–PERF05 sample set with P50/P95/max. Those are outstanding acceptance gates; no performance result is inferred from build or screenshots.
- Final verdict: **PARTIAL ACCEPTANCE**. M01 and M02 targeted gates pass; the tested portion of M03 passes; full M03 provider Sandbox and M04 P13–P14 remain blocked/unverified. Do not release/claim complete P00–P14 acceptance on this evidence. No `StudyAIDb` access/mutation was performed.

## P00–P06/P12 source completion — 2026-12-13

- Continued from the current branch tip and focused only on P00–P06 and P12. Selective source checks covered the Course migration, enrollment constraints, ownership contracts and SePay readiness/webhook settlement. No application-source gap was found that warrants expanding scope or changing already completed behavior.
- **P00–P06: SOURCE COMPLETE — LOCAL VERIFICATION PENDING.** The current migration preserves legacy rosters, creates draft Courses for unlinked Classrooms, maps legacy content only for a unique Course match, and avoids manufacturing enrollment/financial entitlements. Course lifecycle, RBAC, enrollment/finance, schedules, materials, notices, assignments, exams, grading and results are present in source.
- **P12: SOURCE COMPLETE — LOCAL SEPAY SANDBOX PENDING.** LIVE readiness requires SePay enabled, API key and expected destination account. Webhook source validates authorization, account, reference and amount; it handles duplicates and late/mismatched transfers and settles through the financial transaction path. Provider Sandbox behavior remains unverified.
- Existing recorded evidence remains scoped: backend unit suite 503/503 (EF InMemory only), SePay adapter/security tests 3/3, and an earlier isolated financial lifecycle/concurrency SQL integration run 6/6. These are historical checkpoint results, not reruns for this documentation-only update. `dotnet` and SQL Server are unavailable in this Cloud shell; no database was accessed.
- Updated [`CLOUD_FINAL_HANDOFF.md`](CLOUD_FINAL_HANDOFF.md) with the source status and Local verification steps for migration, .NET, Chromium and SePay. Source status is not full acceptance; no Local-only test is reported as passed.

## Student Course exam results — continuation

- Course workspace results now resolve each attempt by its persisted teacher exam ID and matching source assessment. Shared exam templates no longer cause duplicate-key failures or turn self-study attempts into Course results; released closed exams remain visible.
- Targeted `StudentCourseWorkspaceRequiresEnrollmentAndFiltersCourseContent` PASS (1/1, EF InMemory unit test). SQL verification remains open.
- Learner Course page now refreshes the active tab, clears stale errors on tab change, and surfaces Course end date and schedule before enrollment. Teacher analytics retry reloads the selected Course analytics.
- Frontend typecheck PASS and targeted pagination Vitest PASS (8/8).

## P10 Course material experience — continuation

- Course workspace now returns validated HTTPS external links to enrolled learners while keeping uploaded files behind the Course-scoped download endpoint. Invalid legacy links remain unavailable. The learner dialog distinguishes link opening and file downloads, and no longer shows a balance or enrollment-closed warning for an existing enrollment.
- Verification: Course workspace unit test PASS (1/1, EF InMemory); frontend typecheck PASS and targeted pagination/component Vitest PASS (8/8). SQL integration and authenticated Browser QA remain unrun.
- Next: continue P09 teacher analytics and P10 Course learning flows. A direct Course-to-curriculum lesson association has not been established; do not present unrelated catalog lessons as Course content.

## P09 analytics to grading — continuation

- Teacher analytics now links its pending-submission count to the assessment workspace, carrying the exact Course and pending status into the grading filters. The destination uses the existing server-side filters.
- Verification: frontend typecheck PASS, targeted Vitest PASS (9/9), and ESLint on changed teacher/student components and the test PASS. SQL and authenticated browser verification remain open.
- The teacher analytics page visualizes the actual Course counts for active assignments with submissions and graded versus pending submissions, with accessible progress elements. Typecheck, changed-file ESLint and targeted Vitest PASS (12/12).
- Next: continue P09 analytics depth and P10 Course learning flows; Course-to-curriculum association requires an explicit product/data contract before exposing curriculum lessons as Course-owned content.

## P09/P10 Course announcements — continuation

- Teachers can now open an approved Course's announcement panel, see its existing notices, publish and pin a notice, and receive inline loading/error/success states. Published notices use the existing Course endpoint consumed by the enrolled learner workspace.
- Verification: frontend typecheck PASS, targeted Vitest PASS (10/10) including Course-scoped publication, and changed-file ESLint PASS. No DB was accessed; authenticated browser and SQL verification remain open.
- Learner discovery now checks actual enrollment before opening a Course; existing learners enter the workspace without seeing a second enrollment/payment action. Failed enrollment lookup is surfaced and does not assume the learner is unenrolled. Typecheck, changed-file ESLint and targeted Vitest PASS (11/11).
- A successful enrollment now offers a direct action to enter its Course workspace; the success state remains visible if reloading the workspace fails. Typecheck, changed-file ESLint and targeted Vitest PASS (12/12).
- The learner Course workspace now has keyboard-accessible shortcuts to its notices, materials, assignments and exams, and displays Vietnamese submission states. Typecheck, changed-file ESLint and targeted Vitest PASS (12/12).
- Course exam result projection now ignores legacy attempt data that is not a JSON object or lacks a valid exam ID instead of failing the workspace. Targeted Course workspace unit test PASS (1/1, EF InMemory).
Starting checkpoint for this continuation: `53c342e` (pushed; SePay readiness and advisory fix recorded, not completion of P00–P14).

## Continue — retire remaining Classroom assignment writes — 2026-12-13

- Classroom-scoped assignments are now historical read-only across update, delete, learner submission and teacher grading service methods. Controllers return `410 course_scope_required`; reads/history remain available.
- Classroom-scoped exam status, material, upload and announcement write requests now use the same 410 `course_scope_required` response via the shared exception middleware.
- Course assignment update/delete ownership is checked through persisted Course owner, not stale creator/Classroom fields. Update response now projects Course title and active/settled enrollment count.
- Retired remaining legacy Classroom intervention/alert writes in both controller and service layers. Alert GET no longer synthesizes or persists alerts as a read side effect; it returns stored historical rows only.
- Verification: targeted Course/classroom-scope group PASS (54/54); full backend unit suite PASS (502/502; EF InMemory unit tests only). One stale Classroom fixture was migrated to a Course enrollment after the test correctly surfaced the new policy. No SQL Server or database was accessed.
- Continue P00–P14 implementation and milestone regression; SQL Integration/migration, SePay Sandbox and authenticated four-role Browser QA remain open.

## Course-scoped API consumers — 2026-12-13

- Teacher assignment and exam list APIs now accept explicit `courseId`, reject requests that mix `courseId` and legacy `classroomId`, and retain the old query alias for compatibility. Teacher assignment workspace now sends Course scope explicitly.
- Controller regression verifies mixed scope returns `single_scope_required` for both list APIs.
- Materials and announcement list APIs enforce the same single-scope rule.
- Verification: backend unit suite PASS (502/502; EF InMemory only); frontend typecheck PASS, Vitest PASS (30/30), lint PASS with 5 existing warnings, production build PASS with existing large-chunk warning. No SQL Server/database access.
- Teacher exam status authorization now checks the persisted `TeacherCourse.TeacherId` owner instead of trusting the copied `TeacherExam.TeacherId`; a stale-owner cross-teacher regression passes.
- Assignment and teacher Course exam/material/announcement lists now derive Course access from persisted Course ownership. Material revocation and revoked-file owner access do the same; legacy Classroom records retain their historical owner field. Added regression with stale copied owner IDs across these consumers.
- Added the consolidated [teacher Course workspace API contract](../api-contracts/teacher-course-workspace.md) covering Course filters, legacy compatibility alias, 410 behavior and authorization source.
- Verification after this authorization group: `AssessmentTemplateSeparationTests` PASS (4/4); backend unit suite PASS (503/503; EF InMemory only). No database/SQL Server access.
- NuGet vulnerability audit: API, UnitTests and IntegrationTests report no vulnerable packages, including transitive dependencies.
- `StudyAI.IntegrationTests` project build PASS (0 errors; existing nullable warnings); this was compile-only and did not connect to or mutate any database.

## Course workflows, Content Manager, and payment hardening — 2026-12-13

- Synchronized `origin/feature/unified-course-content-management` and confirmed remote tip `85188d3` is included in the local history. Current implementation continues from the merged branch tip without replacing workspace artifacts.
- Added the Content Manager teacher workspace: Course-based teaching titles/enrollment counts, professional-profile editing, account state visible but Admin-controlled, search/status/subject filters, accessible profile editor and focused API authorization tests. Course review routes remain hidden and rejected for non-Content roles.
- Moved Course summary/analytics and Content course review list data access behind services; feature controllers no longer inject the DB context for these queries. Updated the exam-template workflow regression to create/publish Course-scoped exams and authorize the learner through CourseEnrollment. Updated the retired Classroom activity test to assert 410.
- Added a video address resolver seam so URL-verification unit tests can block DNS deterministically while production continues using system DNS and SSRF checks.
- SePay LIVE readiness and the Admin provider status now require `Enabled`, API key, and configured expected destination account. Webhook controller and financial service both fail closed when the account is missing; account mismatch is rejected before payment settlement. Added readiness and settlement regression coverage.
- Course workspace exam navigation now carries the selected exam/course IDs, exam rows identify their owning Course, and the destination highlights/focuses the selected exam. The Course detail dialog now has Escape handling, focus cycling/restoration, and a scrollable wide layout for small viewports.
- Course exam list responses include the Course title/ID, with a regression proving an old Classroom roster does not grant Course exam access.
- Fixed learner Course details rendering from the enrolled-course tab (previously hidden inside the discovery tab branch). Added a regression for opening the exact Course exam, passing its exam/course IDs, Escape dismissal, and returning keyboard focus.
- Content Manager teacher directory now has stable server-side filtering/counting/pagination; KPI counts use database aggregates instead of loading every teacher row. The Admin teachers endpoint keeps its array contract.
- Verification: backend unit suite PASS (499/499; EF InMemory only; no SQL Server/database access); frontend typecheck PASS, Vitest PASS (30/30), ESLint PASS with 5 existing warnings, production build PASS with the existing large-chunk warning. Targeted directory/authorization backend group PASS (3/3), Course exam projection PASS (1/1), and targeted Content Manager UI suite PASS (3/3); `git diff --check` PASS.
- Still open: remaining P00–P14 requirements and review evidence, real SQL Integration/migration execution, SePay Sandbox, and authenticated Browser QA across four roles. These environment-dependent checks are not represented as Cloud PASS. Continue implementation and milestone regressions before final acceptance.

## Course-only consumers, schedule and role workbench continuation — 2026-12-13

- Teacher dashboard and schedule now use owned Course summaries rather than the legacy classroom catalog. Added an owner-scoped summary endpoint and Course analytics endpoint; dashboard metrics and analytics are based on actual enrollment, assignment, submission, grade and published-exam rows. The old classroom-only at-risk/recommendation screen was replaced with honest Course-scoped metrics; no placeholder risk data is shown.
- Replaced the teacher free-form schedule input for new/edited data with structured recurring weekly sessions (weekday, start/end, delivery mode, location). Server validation rejects invalid weekday/time/delivery and caps slots; existing free-form schedule values remain readable and are wrapped/preserved when edited. Teacher calendar expands authored sessions through a 90-day window in `Asia/Ho_Chi_Minh`; student catalog/enrolled views render the schedule in Vietnamese.
- Learner exam list/session routes are now named Course exams and expose exams tied to a current Course enrollment. Closed Course exams remain visible in the result-release check, so published results remain accessible after the exam is closed. Legacy Classroom membership no longer grants access to this Course exam list.
- Teacher course workbench no longer links to the standalone Classroom management page; the old `/teacher/classrooms` URL resolves to Course management. Assignment filters, schedule/dashboard labels and materials use Course scope. Historical Classroom data can still be read through compatibility projections where needed.
- Content Manager course list now projects the teacher display name without exposing email/teacher IDs in the table; course detail returns display name only. Content Manager review remains role-restricted by the API, separate from Admin.
- Retired standalone Classroom writes with explicit 410 Course-scope responses for Classroom creation/edit/delete, roster edits/transfers, assignment creation, exam creation/status changes, material/announcement scope and AI assistant context. Historical Classroom reads remain available for compatibility; the unused standalone Classroom teacher page was removed.
- Course-only learner practice now rejects legacy Classroom exams and requires an active/settled Course enrollment and approved/completed Course. Route discovery expectations were updated for the Course exam/session API and new teacher summary/analytics routes.
- Verification in the first implementation group: frontend typecheck PASS, full Vitest PASS (26/26), full ESLint PASS with 5 existing warnings, production build PASS with large-chunk warning, and `git diff --check` PASS. Backend checks were run later after installing SDK 10.0.100; results are in the Course material access security section below. No DB was accessed.
- Source completion remains open: perform a phase-by-phase P00–P12 gap audit, verify all four role frontends and Admin/Content Manager RBAC, finish any remaining Course roster/material/notice/assignment/submission/grade/exam consumers, and review SePay implementation. SQL Integration, actual migration execution, and provider Sandbox are explicitly deferred by the user to Local. Continue Cloud implementation before any handoff.

## Course material access security — 2026-12-13

- Student Course workspace now returns a scoped learner download endpoint instead of the material's stored path/URL. The endpoint requires an active/settled enrollment for the requested Course, checks the material belongs to that Course and is not revoked, and serves only the server-side file selected from stored metadata.
- Learner UI downloads with its authenticated fetch and browser blob handling; it does not navigate directly to internal storage paths. Added the route to controller route discovery coverage.
- Verification: installed .NET SDK 10.0.100 under `/tmp` after the default installer channel returned 403; solution build PASS (42 existing warnings, 0 errors); Course/route/teacher-course targeted unit group PASS (24/24) after adding the live Course workspace, grade, assignment and material routes to the route contract; SePay adapter targeted tests PASS (3/3); NuGet vulnerability audit PASS (no vulnerable packages in API, UnitTests or IntegrationTests); frontend typecheck/Vitest PASS (26/26), full ESLint PASS (5 existing warnings), and production build PASS (large-chunk warning). No database or SQL Server was accessed.
- Added targeted regression assertions that learner Course material links use the scoped endpoint, a non-enrolled learner is denied, and an enrolled learner cannot request a material belonging to a different Course; focused test PASS (1/1).
- Added a controller regression covering seven retired Classroom write actions (create/update/delete, student enroll/remove/transfer, and assignment create); all return 410 without invoking legacy services, PASS (1/1).

## Content Manager course review UX — 2026-12-13

- Course detail now includes the actual active/settled enrollment count alongside the existing course/teacher fields. Content Manager review shows goals, capacity, teaching dates/schedule, tuition, enrollment count, publication and moderation dates, description, and rejection feedback without exposing teacher/student email or internal user identifiers in the UI.
- Added accessible Escape handling and focus restoration for the course review dialog. Approval confirmation now explains that the course becomes visible in the learner catalog and states the tuition.
- Verification: Content Manager targeted component suite PASS (15/15), changed-file ESLint PASS, frontend typecheck PASS; API build PASS (41 existing warnings, 0 errors). No DB or SQL Server was accessed.

## Cloud continuation — payments readiness, advisory fix, Local migration artifact (2026-12-13)

- Fixed the transitive `Microsoft.Bcl.Cryptography` vulnerability with a direct API dependency at 10.0.16. Full-solution NuGet audit reports no vulnerable packages in API, UnitTests or IntegrationTests.
- LIVE wallet top-up and subscription order creation now fail closed until SePay webhook enablement and API-key configuration are present. The payment-mode contract has a `topUpsEnabled` flag; learner wallet now presents top-up for supported modes, reports when LIVE is unavailable, and limits withdrawal controls to Demo.
- Generated `LOCAL_MIGRATION_SCRIPT.sql` from current EF migration source for Local review/application on a verified isolated `StudyAIDb_Clean_{GUID}` only. It has not been applied to any DB.
- Verification: solution build PASS (0 errors, 41 existing warnings); targeted unit tests PASS 38/38; NuGet vulnerability scan PASS; frontend typecheck PASS, targeted wallet ESLint PASS, full lint PASS (5 unrelated existing warnings), production build PASS (large-chunk warning), Vitest PASS (25/25).
- SQL Integration remains unrun because the Cloud SQL Server image is Forbidden; no retry, database connection, migration, or write occurred. SePay provider sandbox remains unverified because no provider credentials/account are available.
- This is not completion of all P00–P12 requirements. See `CLOUD_FINAL_HANDOFF.md` for the exact Local SQL migration/integration, Browser QA, E2E and SePay verification checklist; P00–P14 requirement review and final acceptance remain open.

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
- Integration tests and browser QA: On resume, `AdminCoursesIntegrationTests` passed 1/1 using the existing fixture's fresh `StudyAIDb_Clean_{GUID}` database, ownership manifest/token and automatic cleanup. No run targeted `StudyAIDb`; the pre-existing external `ZHONGWENHUB_TEST_SQLSERVER_CS` setting points to `ZhongWenHub_Test` and was not used. Full integration suite and browser QA remain unrun in this verification cycle.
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

## Superseded PRE00 pause checkpoint — 2026-12-13

This was the prior pause instruction and is superseded by `CODEX_FULLSTACK_EXECUTION_ORDER.md` at commit `5abaf37e5066736f9d90da1647dde14bdfbfac59`. Its historical integration failures remain open and must be triaged; they do not block independent course implementation.

## Resume checkpoint — 2026-12-13

- Fetched `origin/feature/unified-course-content-management` and fast-forwarded from `91a5e263` to `5abaf37e5066736f9d90da1647dde14bdfbfac59`. No tracked local diff existed; all pre-existing untracked artifacts remain untouched.
- Read the complete execution order and current course plan/audit/migration/API/RBAC/test documents. Implement P00–P14 in dependency order, update this file after verified groups, commit scoped verified files and push the existing branch. No new worktree/branch; no Anti handoff.
- User reports 152 identified orphan databases were removed and 44 unknown databases remain. Preserve all remaining unknown databases; do not reuse or delete them. No database operation was performed in this resume step.
- PRE00 integration report records 289/313 pass and 24 failures on two runs; this is historical and not a current verification. Isolated test DB configuration/ownership must be established before any DB-backed tests. `StudyAIDb` remains strictly off-limits.
- Payment remains code-reported implemented; no provider account credentials are available/verified here. No live transfer, production activation or payout will be initiated.
- Current implementation status remains P00/P01/P02 partial and P03–P14 unaccepted pending fresh source review and phase evidence. Next: finish P00 route/entity/frontend/performance inventory and test-failure triage, then implement the smallest verified P01/P03/P04 vertical slice.
- API slice verified in this resume: removed the ineffective teacher self-publish route and duplicate content-role `/api/v1/admin/courses` controller; moderation uses the canonical `/api/v1/content/courses` surface and records `content_approve_course` / `content_reject_course`. Updated route discovery and integration expectations. Focused unit tests passed (2 teacher workflow + 4 route discovery); integration project compiles (0 errors) but was not executed because no isolated DB target is configured. No DB access occurred.
- Build surfaced existing package advisory `NU1903` for `Microsoft.Bcl.Cryptography 10.0.2` and pre-existing nullable warnings. This API slice is ready for scoped commit; P00 inventory and later phases remain open.
- Integration verification completed after the previous checkpoint: `dotnet test ... --filter FullyQualifiedName~AdminCoursesIntegrationTests` PASS (1/1, 24 s). The existing disposable fixture provisioned and cleaned its own isolated database. The 44 unknown historical databases were neither enumerated nor touched.
- The supplied autonomous delegation confirms authority to continue without routine approval and to provision properly owned isolated test databases. It does not change the safety gates for protected/unknown databases, live payment, cost, or production migration. Next: identify the exact 24 historical integration failures from the cited run artifacts, then continue P00/P01/P03+ vertical implementation.
- P00 failure triage found a provenance mismatch: the PRE00 report's 289/313 (24 failed) TRX is not present in the preserved files. The available later full-remediation TRX is 305/312 with 7 failures, all standalone financial/wallet tests blocked by missing explicit test connection and stale `StudyAIDb_E2E` naming; its separate financial-isolated TRX is 7/7. Other isolated older failures are a retired-content wording assertion and Math12 dataset count drift (1594/1694 in different runs). Exact 24/313 test identities remain unverified; evidence and classification are recorded in `00_CURRENT_STATE_AUDIT.md`.

## Current execution checkpoint — 2026-12-13

- Verified workspace remains on `feature/unified-course-content-management` at `39724099` before the current uncommitted batch; pre-existing untracked Playwright, test, audit and release artifacts are preserved. The PRE00 24-failure TRX remains absent; do not infer its test identities from different runs.
- P00 review confirms course aggregate and enrollment tables/indexes exist. `UnifyCourseAggregate` is append-only but leaves legacy Classroom roster and records unmigrated intentionally; enrollments represent financial entitlement and cannot be fabricated. Rehearsal and history reconciliation remain required before migration acceptance.
- P03/P05 implementation added UTC course start/end enrollment gates and unique-constraint/deadlock race recovery to `CourseFinanceService`; a repeated active/settled request returns the existing enrollment, while a concurrent capacity/duplicate loss returns a conflict without retry debit. Added a regression test that verifies future/ended course denials leave wallet and ledger untouched.
- Verification: focused financial/course unit tests PASS (4/4), including UTC date gates, idempotent paid enrollment/settlement, legacy classroom independence and cancellation refund; no SQL database used. `git diff --check` PASS. Next: commit/push this verified slice, then continue P00/P01/P03+ inventory and implementation.
- P01/P06 student assignment slice: submission and personal-submission access now recognize active/settled CourseEnrollment for course-only assignments while preserving the legacy ClassroomStudent route. Submission remains gated by approved course or active legacy classroom and the existing assignment lifecycle/due-date rules.
- Verification: focused `AssignmentDraftTests` PASS (2/2; legacy classroom draft lifecycle and course-only learner submit/read), using EF InMemory only. No SQL database used. Next: commit/push this slice, then continue auditing remaining course-only assignment teacher lists, grades and related learning consumers.
- Testing execution strategy updated per user approval: targeted tests for each changed feature and impacted consumers; milestone Full Regression M01–M04; high-risk finance/RBAC/migration/concurrency also requires targeted SQL Server integration. SQL tests remain gated on verified owned isolated DBs; no unknown DB reuse.
- Course-only submission/reporting slice: teacher submission list and grade list now include assignments for their owned TeacherCourses. CourseId assignments require active/settled CourseEnrollment and approved course; legacy ClassroomStudent access is used only when CourseId is absent, closing the roster bypass on linked assignments.
- Verification: focused `AssignmentDraftTests` PASS (3/3), covering course-only submit/read/grade/teacher list/grade list, legacy classroom draft flow, and denial to a learner who has only a legacy classroom roster entry for a CourseId assignment. EF InMemory only; no SQL test run in this batch. `git diff --check` PASS. Next: commit/push this verified slice and continue schedule, exam and learning-result consumers.

## Current execution checkpoint — 2026-12-13 (continued from `c66614c8`)

- Closed additional Course-only consumer gaps: teacher assignment listing and details resolve Course ownership/enrollment; CourseId-linked assignments never fall back to ClassroomStudent membership. Student published-exam listing, exam-session creation and exam-template result access now use the same Course-first enrollment rule. Legacy Classroom access remains available only for records without CourseId.
- Teacher schedule now includes assignment deadlines and published/draft exam schedule rows from TeacherCourses owned by the actor (or all courses for admin), alongside legacy Classroom schedule rows. Teacher overview and schedule pages identify the owning item as a classroom or course.
- Verification: targeted `AssignmentDraftTests` PASS (6/6): Course-only assignment list/detail enrollment and legacy-roster denial, Course-only submission/grading/submission and grades lists, Course exam-list denial for legacy-only roster, and owned-course-only teacher schedule. Frontend `npm run typecheck` PASS. Backend build occurred through the focused test project and succeeded; pre-existing nullable-reference warnings remain. No SQL Server integration, browser QA, or live payment test was run in this batch; EF InMemory tests are not evidence of SQL transaction/concurrency behavior. No database was accessed.
- Testing strategy is present in `02_IMPLEMENTATION_PLAN.md` and `06_TEST_PLAN.md`: targeted checks per affected source/dependencies, Full Regression gates M01–M04, and same-batch targeted SQL integration for high-risk auth/finance/migration/concurrency. These milestone gates remain open until their required evidence is produced.
- Next: continue course-only student outcomes/grade consumers, enrollment-versus-teaching-window rules and SQL-backed transaction/concurrency verification on an explicitly owned isolated database; then proceed through remaining P00–P14 work. Preserve all existing untracked artifacts and unknown databases.
- **Course-only teacher schedule and exam results (2026-12-13)**: schedule scope filtering is Course-first; a Course-linked record cannot inherit access merely from a teacher-owned legacy Classroom, and its label always comes from its Course. Exam list DTO/UI expose the Course ID/title, and the results page labels the scope as class/course. **Verified**: targeted schedule and Course-exam DTO unit tests passed 2/2; frontend `npm run typecheck` and `git diff --check` passed. Tests use EF InMemory and do not establish SQL transaction/concurrency behavior; M01/M02 milestone regressions and Browser QA remain open.

## Course-only teacher exam creation checkpoint — 2026-12-13

- Backend `CreateExamAsync` now accepts exactly one approved Course or a legacy Classroom, verifies Course ownership (except admin), and stores CourseId without a Classroom fallback. Course-filtered exam lists match CourseId for Course-linked exams. Regression also covers rejecting a foreign teacher's Course.
- Teacher exam form now loads the teacher's courses and requires selection of an approved course; the create request sends CourseId. Exam result rows display the returned Course scope name.
- Verification: focused `AssessmentTemplateSeparationTests` PASS (4/4); frontend `npm run typecheck` PASS; teacher pagination Vitest PASS (4/4); `git diff --check` pending before commit. SQL Server integration and browser QA not yet performed for this change.
- Runtime review: active environment reports danger-full-access, approval policy never, network enabled; focused dotnet/Vitest commands executed successfully, so no observed sandbox/approval/tool blocker ended the work. User config advertises a 100,000 context window with auto-compaction at 85,000, but actual platform context/token consumption and account usage quota/end-of-session telemetry are not exposed to this task, so no verified hard-limit cause is known. The repository execution order and AGENTS contract explicitly require continued implementation; no active workflow instruction requires analysis-only or early stop. There are only root `D:\TN\AGENTS.md` and user `C:\Users\nguyen\.codex\AGENTS.md` policy files plus an archived historical AGENTS file; no active override was found. Earlier session endings therefore cannot be attributed to a verified runtime limit from available evidence; the observed workflow directive asks for continuous execution.
- **Course-only teacher assessment management (continued)**: assignment scope filtering now interprets the existing `classroomId` filter as CourseId for Course-linked records, returns `CourseId`/`CourseName`, and counts active/settled enrollments rather than linked legacy-roster students. Teacher assignment/exam rows and assignment preview identify the Course; the exam creation form offers only approved owned Courses and posts CourseId. **Verified**: focused `AssignmentDraftTests` + `AssessmentTemplateSeparationTests` PASS (12/12); teacher pagination Vitest PASS (4/4); teacher page ESLint PASS; frontend typecheck PASS; `git diff --check` PASS. One initial targeted compile caught an instance/static projection mismatch and was fixed; subsequent focused run passed. No SQL Server integration ran: the only available SQL connection environment variable is the unrelated `ZHONGWENHUB_TEST_SQLSERVER_CS` (checkpoint identifies `ZhongWenHub_Test`), and no verified owned `StudyAIDb_Clean_{GUID}` connection/manifest was supplied. No database was accessed. Four-role Browser QA and M01/M02 remain open.
- Teacher assignment/exam scope filter now includes teacher courses alongside legacy classrooms; the targeted pagination regression was updated to query the expanded Vietnamese accessibility label. First targeted run caught the stale test label (3/4); after updating the test, `npm run typecheck`, `npx vitest run tests/pagination.test.tsx` (4/4), ESLint on the changed page/test, and `git diff --check` passed. Backend focused tests in this functional slice remain 12/12 from the immediately preceding source state; SQL isolation and Browser QA are still open.
- Teacher gradebook Course filter now loads teacher-owned courses directly, so a course remains selectable before its first submission or grade exists; choosing it scopes both submission and grade APIs by course ID. Admission-window review: current domain has teaching `StartDate`/`EndDate` but no distinct admission dates; `CourseFinanceService` deliberately allows approved-course enrollment before teaching starts and closes new enrollment at/after `EndDate`. Existing `FinancialServiceTests.CourseEnrollmentAllowsBeforeTeachingStartsButRejectsEndedCoursesWithoutChargingAgain` covers that contract. No separate admission dates were invented. **Verified**: `npm run typecheck`, ESLint for `TeacherGradingPage.tsx` and pagination tests, and focused Vitest `tests/pagination.test.tsx` PASS (5/5), including Course scope selection before data exists. No SQL-backed concurrency test; only EF InMemory/unit evidence is available, so concurrency remains unverified against SQL Server.

## Student Course discovery and enrollment checkpoint — 2026-12-13

- Published catalog/detail projections now include teacher display name, learning objectives, maximum seats, active/settled enrollment count, teaching dates and schedule. The student Course page now separates discovery from “Khóa học của tôi”, reads the existing enrolled-course endpoint, displays real enrollment status, and explains course schedule/capacity/tuition before enrollment. Discovery disables new enrollment when a course is ended or full; teaching start remains distinct from any admission opening date.
- Verification: focused `TeacherCourseSelfPublishTests` PASS (3/3), including published metadata and capacity count; frontend `npm run typecheck` PASS; focused `tests/pagination.test.tsx` PASS (6/6), including the enrollment tab/API contract. No SQL database was accessed; these unit/UI tests do not establish SQL Server transaction or concurrency behavior. Browser QA and M01/M02 full regressions remain open.
- Known limit: learners can see enrolled course summaries and use the existing detail endpoint for course information; the full Course learning workspace still depends on closing remaining Course-only lesson/content/results consumers in P06/P10. Continue with student learning results and workspace integration, then SQL-backed finance/concurrency once a verified owned isolated target is established.

## Scoped student academic detail — 2026-12-13

- Fixed a cross-scope disclosure in teacher academic detail: teachers must now request a specific owned Classroom roster or an active/settled enrollment in an owned Course. Progress, assessment attempts and topic mastery are filtered to the subject whose ID/name/code exactly matches that selected scope; unmapped subjects fail closed to empty history. The teacher Classroom UI sends its currently selected classroom scope, and returned class/course identity is scoped as well.
- Verification: targeted `TeacherManagementAlertsAndAcademicTests.GetStudentAcademicDetail` PASS (4/4), including Course-only enrollment and unrelated-subject history exclusion; frontend typecheck and ESLint passed; `git diff --check` passed. These are unit/UI checks only. No SQL integration or Browser QA was run; no database was accessed. M01/M02 and remaining P00–P14 work remain open.

## Teacher Course AI context and runtime review — 2026-12-13

- Teacher AI assistant now loads only the teacher's approved Courses, submits CourseId, and reports Course context. Backend rejects mixed Course/Classroom scopes, non-approved Courses and foreign ownership; active/settled Course enrollments supply the count. Legacy Classroom request support remains for compatible callers.
- Runtime review: configured shell reports unrestricted filesystem access, approval policy `never`, and network enabled; focused .NET, npm and git commands ran without sandbox/approval failures. User Codex config exposes model/reasoning settings but no explicit runtime, session-duration, context/token or usage quota setting; platform-level usage/session telemetry is not exposed to this task. Therefore there is no evidence identifying a system limit as the cause of earlier session endings. Applicable active policy was checked at workspace root, backend/frontend inheritance points and user Codex root; no active override or repository analysis-only/early-stop rule was found. The archive AGENTS file is historical and outside active inheritance. This review cannot attribute prior endings to a hidden host quota or tool shutdown without telemetry.
- Verification: targeted unit ownership/state validation PASS (1/1); targeted SQL Server integration PASS (1/1) using `StudyAIApiFixture` auto-provisioned, ownership-tracked `StudyAIDb_Clean_{GUID}` and its safety assertions; no other database was used. Frontend typecheck and ESLint PASS; `git diff --check` PASS. No real AI provider was called. Full M01/M02 regressions and Browser QA remain open.

## Course-only submission authorization hardening — 2026-12-13

- Course-linked submission access and grading now resolve authority from the owning `TeacherCourse`. Stale `CreatedByTeacherId` values or a linked legacy Classroom cannot grant another teacher access. Legacy assignments without `CourseId` retain creator/classroom ownership rules; admins retain existing access.
- Added regression coverage for cross-owner Course assignments that deliberately contain a current teacher's creator ID and Classroom link. The failed read and grade attempts leave submission status unchanged.
- Verification: targeted `AssignmentDraftTests` PASS (11/11); targeted SQL Server integration `CourseSubmissionReadAndGradeRejectStaleCreatorAndLegacyClassroomOwnership` PASS (1/1), with the fixture's DatabaseSafetyGuard check confirming `StudyAIDb_Clean_{GUID}`. No unknown/production database was touched. Existing package advisory NU1903 and unrelated nullable warnings remain.
- Remaining Course-only outcome/result consumers, P00–P14 implementation, milestone regressions, Browser QA, and final acceptance remain open. SQL-backed verification is now demonstrated for this submission authorization change; it does not close finance/concurrency or migration verification.

- SQL authorization regression follow-up: `LegacyClassroomRosterCannotSubmitCourseOnlyAssignment` PASS (1/1) against the fixture-verified `StudyAIDb_Clean_{GUID}`. A learner present only in the legacy Classroom roster cannot submit to a Course-linked assignment, and the database contains no resulting submission. This closes the SQL-backed check for the old Classroom bypass on Course assignments.

## Student Course grade results — 2026-12-13

- Added learner-only `GET /api/v1/student/courses/{id}/grades`. The service first requires an active or settled `CourseEnrollment`, then returns only that learner's graded, scored assignments whose `CourseId` matches the requested Course. Legacy Classroom membership does not grant access, ungraded work is omitted, and no other learner/course details are returned.
- Added an expandable grade view to each enrolled-course card with assignment title, score/max score, grading date, and teacher feedback.
- Verification: focused unit test `StudentCourseGradesRequireEnrollmentAndReturnOnlyThatCoursesGradedWork` PASS (1/1); SQL Server integration `StudentCourseGradesAreEnrollmentScopedAndPersistedOnSqlServer` PASS (1/1) on the fixture-asserted `StudyAIDb_Clean_{GUID}`; `npm run typecheck` PASS; targeted ESLint for `StudentCoursesPage.tsx` PASS; `git diff --check` PASS. An initial parallel unit/SQL invocation contended on the shared .NET output DLL, causing the unit invocation to fail to acquire the file; rerunning unit tests alone passed. No skipped tests and no production/unknown DB accessed.
- Remaining: Course workspace lessons, grade/result consumers beyond assignment grade list, schedule/exam closure, payment and concurrency SQL verification, P00–P14 outstanding items, M01–M04 full regressions, Browser QA across four roles, and final acceptance. This checkpoint does not claim milestone completion.

## Course assignment detail scope checkpoint — 2026-12-13

- Closed a remaining teacher detail authorization gap: Course-linked assignment details now require ownership of the linked Course; stale creator identity and a linked legacy Classroom cannot grant access. Legacy assignments without CourseId retain the creator/Classroom path. Detail projections include Course identity and count only active/settled Course enrollments. Student list and detail labels now identify Course assignments by Course title.
- Verification: focused `AssignmentDraftTests` PASS (13/13); SQL Server `CourseAssignmentDetailsIgnoreLegacyCreatorAndClassroomOwnershipOnSqlServer` PASS (1/1) using the fixture-asserted owned `StudyAIDb_Clean_{GUID}`; frontend TypeScript typecheck PASS; ESLint PASS with five pre-existing warnings and zero errors; `git diff --check` PASS. Package advisory NU1903 and an unrelated nullable test warning remain. No unknown or protected DB accessed.
- Remaining P00–P14 tasks, M01–M04 full regression milestones, four-role Browser QA, SQL financial/concurrency tests, and final acceptance remain open.

## SQL enrollment race regression — 2026-12-13

- Added SQL Server concurrency coverage for two simultaneous paid enrollments by the same learner and two learners competing for a Course's last seat. Assertions prove one enrollment/debit for duplicate requests, exactly one accepted last-seat request, no over-capacity enrollment and no charge to the losing learner. The date-boundary SQL test remains in the same focused suite.
- Verification: targeted `CourseEnrollmentDatesIntegrationTests` PASS (3/3; 25 s) against `StudyAIDb_Clean_{GUID}` created and ownership-tracked by `StudyAIApiFixture`; assertions include DatabaseSafetyGuard and exact clean-name pattern. No unknown/protected database touched. This is scoped SQL transaction/concurrency evidence, not full financial M03 regression.
- Remaining: full M01/M03 regressions and remaining P00–P14; continue with Course-only outcomes and the next independent phase tasks.

## Student Course learning workspace — 2026-12-13

- Added learner enrollment scoped workspace endpoint for Course notices, active materials, non-draft assignments and published exams; non-enrolled/legacy-Classroom-only users receive NotFound. Every content query is filtered to the requested CourseId; revoked materials, drafts and unrelated Courses are excluded.
- Student enrolled-course detail now loads this workspace and displays notices, files, assignment submission/grade state, exam windows and result-publication state. Enrolled users can still open the workspace from their enrollment summary if a Course is no longer listed in the published discovery catalog.
- Verification: API project build succeeded (43 existing warnings, 0 errors); focused unit workspace authorization/content filter PASS (1/1); targeted SQL Server workspace persistence/scope test PASS (1/1) on fixture-asserted owned `StudyAIDb_Clean_{GUID}`; frontend typecheck and targeted ESLint PASS; diff check PASS. An initial SQL fixture attempt failed because the assignment creator FK was omitted; fixed fixture to include its teacher and reran successfully. No unknown/protected DB touched.
- Remaining: add/start exam and submission action affordances where appropriate; Course workspace browser QA; P00–P14 outstanding work and milestone full regressions remain open.

## Course workspace learning actions — 2026-12-13

- Added actions from Course assignments to the existing assignment editor and from Course exams to the existing assessment workspace. The assessment list already calls the CourseEnrollment-scoped exam API and starts exams through the existing Course-aware practice endpoint, preserving answer privacy and timing rules.
- Verification: frontend typecheck and targeted ESLint for StudentCoursesPage/StudentWorkspace PASS; no backend behavior changed in this slice. Browser QA remains open because no authenticated learner browser session was established; do not treat this as Browser QA acceptance.

## Course teaching-window fields — 2026-12-13

- Teacher course create/edit form now persists `StartDate` and `EndDate` already supported by the API, renders them as local date-time inputs, and validates malformed/reversed ranges before submission. Edit converts stored UTC instants back to local input values and serializes the chosen local instants to ISO UTC.
- UI copy explicitly distinguishes teaching start from admission: enrollment may happen before `StartDate`; the existing service closes new enrollment at `EndDate`. No separate admission-opening field was invented because the approved domain model does not define one.
- Verification: `npm run typecheck` PASS; targeted ESLint for `src/teacher/TeacherCoursesPage.tsx` PASS; `git diff --check` PASS. Existing service-level date validation and CourseFinance enrollment gate remain covered by earlier targeted tests; no source in those components changed in this slice. No DB was accessed.
- Remaining: visible list/catalog date context, actual teaching-session schedule contract (ScheduleJson schema is not defined), Course-only result consumers, SQL transaction/concurrency evidence, P00–P14 work, M01–M04 regressions and four-role Browser QA.

## Course-linked exam result authorization — 2026-12-13

- Teacher exam-result access now derives ownership from the persisted Course when `CourseId` is present. A stale legacy `TeacherExam.TeacherId` cannot authorize a different teacher; legacy Classroom-scoped exams retain their current owner check and admins retain access.
- Added focused unit and SQL Server regressions with a Course owner, a different stale legacy teacher, and a Course-linked exam retaining old Classroom/teacher fields.
- Verification: `TeacherExamWorkflowTests` PASS (2/2); `CourseExamResultsAuthorizationUsesPersistedCourseOwnerOnSqlServer` PASS (1/1) against fixture-created and safety-asserted `StudyAIDb_Clean_{GUID}`. No production or unknown database accessed. Integration build emitted existing NU1903 cryptography package advisory and unrelated nullable warning; zero test failures.
- Remaining P00–P14, Course-only outcome consumers, M01–M04 milestone regressions, Browser QA across four roles, and final acceptance remain open.

## Teacher Course workspace contract cleanup — 2026-12-13

- Removed outdated teacher-facing text that said Courses link to Classrooms or are reviewed by administrators. The workspace now states the independent Course and Content Manager approval flow.
- Removed editable subject/grade selectors from the Course form for the fixed Toán 12 product scope; saves persist the canonical subject and grade. Course rows now surface teaching start/end and capacity instead of redundant subject/grade metadata.
- Verification: frontend `npm run typecheck`, targeted ESLint for `TeacherCoursesPage.tsx`, and `git diff --check` PASS. No backend or database behavior changed. Browser QA and M02 remain open.

## Financial SQL integration fixture alignment — 2026-12-13

- Removed obsolete per-test connection-string guards from the end-to-end financial lifecycle and financial concurrency suites. Those checks incorrectly required callers to preconfigure `ConnectionStrings__DefaultConnection` and blocked the supported fixture-owned database flow before tests could start.
- The shared `StudyAIApiFixture` remains fail-closed: it validates caller-provided `StudyAIDb_Clean_{GUID}` databases, or creates a fresh ownership-manifest/token tracked `StudyAIDb_Clean_{GUID}`, validates the resolved configuration and DbContext connection, and only then migrates. Its owned-database cleanup remains unchanged.
- Verification: targeted SQL Server integration filter for `FinancialLifecycleIntegrationTests` and `FinancialConcurrencyIntegrationTests` PASS (6/6, 0 skipped), including webhook/lifecycle and concurrent financial transaction cases. No `StudyAIDb`, legacy/unknown database, live payment, or real-money transaction was used. Existing NU1903 package advisory and unrelated CS8602 warning remain.
- This is a test harness alignment fix; it does not close M03. Full financial/security regression and SePay provider sandbox verification remain outstanding.

## Course exam result list completion filter — 2026-12-13

- Teacher Course exam results now list completed attempts only; in-progress attempts no longer appear as learner results. Course ownership remains authoritative when an exam retains legacy Classroom/teacher fields, and the existing student-side publish-results gate remains unchanged.
- Added regression assertions for completed versus in-progress attempts to the unit and Course-owned SQL Server tests.
- Verification: `TeacherExamWorkflowTests` PASS (2/2); `CourseExamResultsAuthorizationUsesPersistedCourseOwnerOnSqlServer` PASS (1/1) on fixture-owned and DatabaseSafetyGuard-asserted `StudyAIDb_Clean_{GUID}`. No unrelated/protected DB accessed, no test skipped. Existing NU1903 and unrelated CS8602 warnings remain.
- Remaining Course-only result aggregation, schedule/test UX, M01/M02/M04 and final acceptance remain open; this change does not claim milestone completion.
- Frontend design/QA standard added in `07_FRONTEND_DESIGN_STANDARD.md`, grounded in the existing design system and Course-only requirements. Browser acceptance explicitly requires Chromium across desktop/tablet/mobile with real API-backed role sessions. No authenticated four-role QA session is available at this checkpoint, so M02 Browser QA remains open; no mock data is presented as QA evidence.

## Course-only teacher materials — 2026-12-13

- Teacher material and announcement create contracts now accept a Course scope and require exactly one Course or legacy Classroom. Course writes verify ownership; teacher Course writes require the Course to be approved. Course materials are queryable by CourseId, and download access for Course materials requires an active/settled CourseEnrollment. The teacher material page now selects approved Courses and labels/filter library items by Course.
- Verification: API project build PASS (0 errors; existing nullable warnings); focused SQL Server integration CourseMaterialsAndAnnouncementsUseCourseOwnershipAndEnrollment PASS (1/1) on fixture-owned StudyAIDb_Clean_{GUID} after correcting the test storage path to the existing safe internal path rule; test proves CourseId persistence, null ClassroomId, owner enforcement, announcement scope, denied unenrolled learner and successful enrolled learner download. Frontend typecheck and targeted ESLint PASS. No protected/unknown DB touched. Browser QA remains outstanding.
- This closes the teacher Course materials/announcement vertical slice only; P00–P14 and M01–M04 are not complete.

## Course-only teacher grading filters — 2026-12-13

- Teacher grading no longer requests legacy Classroom catalogs to build its primary scope filter. Owned Courses are loaded directly; historic Classroom submission/grade rows retain readable labels when returned by the API. Updated filter, table, and empty-state copy to make the Course-first scope clear.
- Verification: focused Vitest `Teacher grading filters include owned courses even before any assignment has submissions` PASS (1/1; 5 unrelated tests in the same file filtered out); frontend typecheck PASS; targeted ESLint on the page and test PASS; `git diff --check` PASS. No API, SQL, or database behavior changed.
- Remaining: backend still exposes the selected scope through compatibility `classId` query/DTO names; M01/M02 and Browser QA remain open. This slice does not close P00–P14.

## Course-first teacher exam results — 2026-12-13

- Teacher exam results now rely on the Course-aware exam API for scope labels and no longer fetch the legacy Classroom catalog. Course exams display their supplied Course name; historical Classroom records retain a generic historical label when no scope name is provided.
- Verification: focused pagination/browser-component Vitest for exam results across six pages PASS (1/1; 5 unrelated tests filtered); frontend typecheck and ESLint on the changed files PASS; `git diff --check` PASS. No backend/database change.
- Remaining: verify the actual four-role browser flow and complete M02; Course result aggregation and other P00–P14 requirements remain open.

## Teacher Course schedule editing — 2026-12-13

- Teacher Course create/edit now exposes an optional schedule description, persists it through the existing `ScheduleJson` field, and shows it in the Course list. Student catalog/detail already carries and renders that field, so the same real schedule context reaches learners before enrollment. Server validation caps the description at 2,000 characters.
- Verification: targeted `TeacherCourseSelfPublishTests` PASS (4/4), including schedule persistence in the published catalog and oversized input rejection; frontend typecheck and ESLint on `TeacherCoursesPage.tsx` PASS; `git diff --check` PASS. No migration or database access.
- Scope is a schedule description only; it does not provide recurring calendar events/reminders. Actual teaching dates, assignment due dates and exam windows continue to populate the teacher calendar. Browser QA and M02 remain open.

## Historical ownership transition and Course exam attempt access — 2026-12-13

- The user explicitly transferred full-stack implementation ownership from Codex Local to Codex Cloud. Updated `AGENTS.md` and `02_IMPLEMENTATION_PLAN.md` to reflect Cloud single-writer ownership; DatabaseSafetyGuard, security, quality and production-action gates remain unchanged. Continued on the existing `feature/unified-course-content-management` branch at the fetched remote tip `7c437c1e`; the pasted task file is retained locally under `attachments/` and excluded from Git.
- Course exam result access in `StudentPracticeService` now resolves teacher authorization through the exact `teacherExamId` persisted in the attempt and the persisted owner of its Course. A learner's self-study attempt remains inaccessible to Course teachers even if the learner is enrolled in that Course. Existing legacy Classroom authorization remains unchanged.
- Verification: focused `StudentPracticeCourseAttemptAuthorizationTests` PASS (1/1; EF InMemory unit coverage); `StudyAI.IntegrationTests` project build PASS (0 errors) including the new SQL-backed authorization case; `git diff --check` PASS. Build reported existing NU1903 (`Microsoft.Bcl.Cryptography` 10.0.2) and unrelated nullable warnings.
- SQL integration was not executed. This shell had no configured safe test connection; the fixture would only provision its own isolated database through local `SQLEXPRESS`. An attempt to provision an owned SQL Server container could not pull `mcr.microsoft.com/mssql/server:2022-latest` because image download returned `Forbidden`; no container or database was created, and no other database was accessed. The SQL-backed assertion remains required when an authorized isolated SQL Server is available.
- Next: continue remaining P00–P14 implementation and scoped verification, with the exact SQL authorization case and four-role browser QA still open; do not claim M01/M02 or final acceptance from this slice.

## Teacher Course roster details — 2026-12-13

- The teacher enrollment endpoint now projects only the roster fields the UI needs: enrollment ID, student display name/grade, tuition, lifecycle status, enrollment date and resolution date. It no longer returns student IDs or email addresses. The roster remains available only to the persisted Course owner. Teacher UI displays localized Vietnamese payment/enrollment states instead of raw status enums.
- Verification: focused `FinancialServiceTests.TeacherCourseRosterReturnsMinimalStudentDisplayDataAndLocalizedStates` PASS (1/1; EF InMemory); frontend `npm run typecheck` PASS; targeted ESLint for `TeacherCoursesPage.tsx` PASS; `git diff --check` PASS. `npm ci --ignore-scripts` restored dependencies from the existing lockfile without tracked lock changes. No database accessed.

## Student Course exam-window UX — 2026-12-13

- Learner Course workspace now shows whether each published exam is open, upcoming or past its close time. The start action is disabled outside the valid window, and its accessible name identifies the exam and its state. Invalid supplied timestamps fail closed in the UI; the API remains authoritative for exam access.
- Verification: targeted Course workspace Vitest PASS (1/1), relevant `pagination.test.tsx` regression PASS (12/12), frontend typecheck PASS, targeted ESLint PASS, and `git diff --check` PASS. No API, SQL or database behavior changed.
- Exam window labels and the open/close range now include local date and time, so same-day exams show the actual start/end time rather than date-only information.
- Verification: focused Course exam workspace Vitest PASS (1/1), frontend typecheck and targeted ESLint PASS.
- The learner Course workspace also disables exams whose supplied open/close timestamps form an invalid or zero-length window, and labels the schedule problem instead of implying availability.
- Verification: focused Course exam workspace Vitest PASS (1/1), including invalid-window coverage; frontend typecheck and targeted ESLint PASS.
- P09/P10 implementation continues; this slice does not claim either frontend milestone complete. Authenticated browser QA and broader P00–P14 acceptance remain open.
- This read projection does not change enrollment, settlement or refund rules. Remaining SQL-backed roster query verification, Browser QA, M01/M02 and other P00–P14 gates remain open.

## Student enrolled Course schedule visibility — 2026-12-13

- The learner's enrolled Course card now displays both the teaching start and end dates already returned by the enrollment API, alongside the enrollment date. This lets students track the full published teaching window without opening each Course.
- Verification: focused Course list Vitest PASS (1/1), frontend typecheck and targeted ESLint PASS. No API, SQL or database behavior changed.
- Enrollment status `active` is now described as “Đã đăng ký” for learners instead of implying lessons have started; “Đã hoàn tất” remains for settled enrollments.
- Verification: focused Student Course list Vitest PASS (1/1), frontend typecheck and targeted ESLint PASS.

## Student Course workspace resilient loading — 2026-12-13

- Separated enrolled Course detail loading from its learning workspace request. If workspace content temporarily fails, enrolled students can still open the Course details and retry the workspace; the retry does not expose enrollment or payment actions. Exam availability refreshes every 15 seconds only while a Course workspace dialog is open, so upcoming and expired actions update in place and the timer is cleaned up on close.
- Verification: relevant `pagination.test.tsx` Course/teacher flow regression PASS (13/13), including workspace failure/retry with no re-enrollment action; frontend typecheck, targeted ESLint and `git diff --check` PASS. No API, SQL or database behavior changed.
- Enrolled Course details now label tuition as already held or settled based on the persisted enrollment status, rather than showing the learner's wallet balance alongside it as if payment were still pending. Discovery still shows price and current wallet balance before enrollment.
- Verification: targeted enrolled-Course Vitest PASS (1/1), frontend typecheck and targeted ESLint PASS.

## Student Course catalog search — 2026-12-13

- Added accessible client-side Course catalog search over API-returned title, description, subject and teacher fields, with a match count and a clear recovery action when nothing matches. Search adapts to narrow screens and does not alter enrollment or API filtering.
- Verification: relevant Course/teacher `pagination.test.tsx` regression PASS (14/14), frontend typecheck and targeted ESLint PASS. No API or database behavior changed.
- Failed wallet refreshes now clear the previously displayed balance instead of reusing stale affordability information in Course discovery. When the current balance is unknown, the API remains authoritative at enrollment time.
- Verification: focused Student Course wallet Vitest PASS (1/1), frontend typecheck and targeted ESLint PASS.

## Student Course grade retry state — 2026-12-13

- Course grade failures now stay within the affected course card and offer a retry for the grade request itself. Retrying no longer reports a course-list reload as the recovery action and does not re-fetch the enrollment list.
- Verification: relevant Course/teacher `pagination.test.tsx` regression PASS (15/15), frontend typecheck and targeted ESLint PASS. No API or database behavior changed.

## Student retained Course details fallback — 2026-12-13

- If a Course disappears from the approved discovery catalog after enrollment, the learner detail fallback now retains the enrollment API's end date, schedule, objectives and capacity. It avoids rendering an invented enrollment count or a missing publish date while using that fallback; the separately authorized workspace still loads by Course enrollment.
- Verification: relevant `pagination.test.tsx` regression PASS (16/16), frontend typecheck and targeted ESLint PASS. No API or database behavior changed.

## Teacher Course analytics entry point — 2026-12-13

- Approved Courses in the teacher workbench now link directly to that Course's analytics. The selected Course ID is carried in the analytics route and preselects the matching metrics instead of defaulting to the first Course.
- Verification: relevant teacher/student `pagination.test.tsx` regression PASS (18/18), frontend typecheck, targeted ESLint and `git diff --check` PASS. No API or database behavior changed.
- Separated catalog and selected-metrics loading state so direct links with a Course ID do not show the no-data state while the analytics request is still pending.
- Verification: focused teacher analytics Vitest PASS (2/2), frontend typecheck and targeted ESLint PASS.

## Teacher Course financial confirmation — 2026-12-13

- Completing or cancelling an approved Course now first loads its owner-scoped roster and opens a confirmation dialog with the exact number of active enrollments and the sum of their held tuition. Settled/refunded records are excluded. The dialog explains whether funds will be settled or refunded; the financial API is called only after the teacher confirms.
- Verification: relevant teacher/student `pagination.test.tsx` regression PASS (19/19), frontend typecheck, targeted ESLint and `git diff --check` PASS. The UI test validates the displayed total against mixed active, settled and refunded records; it does not execute a real financial transaction.
- The amount-confirmation dialog also traps keyboard focus, keeps Escape/backdrop close behavior, and prevents closing while its confirmation request is processing.
- Canceling the confirmation returns focus to the Course action that opened it. On successful completion/cancellation, the Course list refreshes before the dialog closes so focus is not restored to a removed row.
- Verification: focused finance confirmation Vitest PASS (1/1) including keyboard wraparound and focus return, frontend typecheck and targeted ESLint PASS.

## Frontend role-shell loading split — 2026-12-13

- `AuthGate` now lazy-loads the authenticated Admin, Content Manager, Teacher and Student shells, showing a role-shell loading state while the requested code loads. This reduces the built primary JS chunk from about 798 kB to 229 kB (gzip 206 kB to 72 kB); role bundles are now separate.
- Verification: production build PASS; full frontend Vitest regression PASS (41/41); targeted ESLint on `AuthGate.tsx` PASS. Vite still reports its existing 819 kB MathLive chunk warning; no warning was suppressed.
- `MathEditor` now dynamically imports MathLive only when formula composition opens; the built editor chunk is 8.5 kB while the 827 kB MathLive chunk remains deferred until that interaction. The accessible loading, failure and retry states keep the editor usable during delayed/network-failed loading. The Vite size warning remains for this deferred vendor chunk.
- Verification after the MathLive split: production build PASS; full frontend Vitest regression PASS (41/41); targeted ESLint on `MathEditor.tsx` PASS.

## P09/P10 Course frontends milestone verification — 2026-12-13

- Re-ran the complete frontend suite after the grouped Teacher/Student Course workflow changes: Vitest PASS (42/42, 4 files); production build PASS. Full frontend ESLint exits 0 with four warnings in unchanged `StudentPracticePage.tsx`, `StudentSubscriptionPage.tsx`, and `studentShared.tsx`; no errors. The Vite warning remains for the deferred MathLive chunk (826.79 kB minified, requested only when formula composition opens).
- SQL Integration and authenticated Chromium QA remain open. The current Cloud environment reports only an SSH portal and no authenticated role session, so these visual/real-API checks have not been claimed.

## Teacher Course exam result usability — 2026-12-13

- Teacher exam results now include the learner's display name instead of exposing a raw user ID in both teacher result views. Scores are normalized to a ten-point scale from raw/max values where available, with compatibility handling for older normalized and ten-point `ScoreScaled` values. The results table localizes completion state and score formatting.
- Verification: both teacher result UI cases PASS; `pagination.test.tsx` PASS (22/22), frontend typecheck PASS, targeted ESLint PASS, production build PASS, and `git diff --check` PASS. The existing deferred MathLive chunk warning remains (826.79 kB minified).
- Backend `TeacherExamWorkflowTests` could not run in this Cloud turn because the execution environment has no `dotnet` executable (`dotnet: command not found`). This backend behavior is not marked tested; rerun the focused test on a .NET-equipped environment. No database was accessed.
- Four-role authenticated Browser QA, SQL-backed integration, real migration and payment sandbox verification remain open in Local. This slice does not complete P09/P10 or the broader P00–P14 acceptance.

## Teacher exam result recovery states — 2026-12-13

- The two teacher exam-result views now keep result request failures inside the selected result panel, distinguish an error from a genuinely empty attempt list, and provide a retry for that exact result request.
- Verification: `pagination.test.tsx` PASS (24/24), frontend typecheck PASS, targeted ESLint PASS, production build PASS, and `git diff --check` PASS. The existing deferred MathLive chunk warning remains.
- Backend unit tests are still unavailable in this Cloud shell because `dotnet` is not installed; no DB was accessed. Authenticated Browser QA and Local SQL/payment checks remain open.
- Both result views now ignore out-of-order responses when a teacher switches between exams before the earlier request finishes, keeping each result list attached to the selected exam.
- Verification after race handling: `pagination.test.tsx` PASS (25/25), frontend typecheck and targeted ESLint PASS, production build PASS, and `git diff --check` PASS.

## Student Course detail selection safety — 2026-12-13

- Students can open another Course while an earlier detail request is still pending. Request sequencing prevents a slow response from replacing the latest selected Course and prevents its workspace response from overwriting a later workspace.
- Verification: focused race case PASS; complete targeted `pagination.test.tsx` PASS (26/26), frontend typecheck and targeted ESLint PASS, production build PASS, and `git diff --check` PASS.
- Authenticated browser QA remains unavailable in this Cloud environment; SQL and payment verification are still Local tasks.
- Course material downloads now show an in-progress state, prevent duplicate downloads until the request completes, and render a retryable-context error within the selected Course's materials section. The error is tied to its Course so it does not leak into another Course dialog.
- Verification: focused download workflow PASS; `pagination.test.tsx` PASS (31/31), frontend typecheck, targeted ESLint and production build PASS. The existing deferred MathLive chunk warning remains.
- Assignment actions in the learner Course workspace now distinguish new, draft, submitted and graded work: “Mở và nộp bài”, “Tiếp tục bản nháp”, “Xem bài đã nộp” and “Xem nhận xét”.
- Verification: focused assignment-state case PASS; `pagination.test.tsx` PASS (32/32), frontend typecheck, targeted ESLint and production build PASS.

## Teacher assessment Course terminology — 2026-12-13

- Updated the teacher assignment and exam workspace to describe new work as being created inside approved Courses. Read-only rows from historical classroom data are labeled as archived classroom scope rather than presented as current Course records; the workspace no longer describes new work as classroom-based.
- Verification: targeted `pagination.test.tsx` PASS (26/26), frontend typecheck and targeted ESLint PASS, production build PASS, and `git diff --check` PASS. No API or database behavior changed.
- Course analytics now routes teachers to pending submissions only when any exist, and separately offers the Course's graded results when scores are available. This avoids sending teachers to an empty “pending” filter when the remaining work is to review published grades.
- Verification: both affected Teacher Analytics tests PASS; typecheck, targeted ESLint and production build PASS. No API or database behavior changed.
- Grouped Teacher/Student Course workflow regression after the dialog, form and analytics changes: `pagination.test.tsx` PASS (30/30). The overall four-role and authenticated browser acceptance remains open.

## Teacher modal keyboard flow — 2026-12-13

- Shared teacher modal locking now moves focus into the active dialog, traps Tab navigation, restores focus to the opener, and supports Escape handling. Assignment editor, preview and delete dialogs close on Escape unless a save/delete is pending; support ticket detail also cancels its in-flight load on Escape.
- Verification: focused assignment modal keyboard test PASS; existing held-tuition confirmation focus test PASS; typecheck, targeted ESLint and production build PASS. No API or database behavior changed.
- The assignment/exam editor now uses a semantic HTML form with required Course, title, due-date and source controls, native Enter submission, and in-dialog validation errors. Score bounds and quarter-point increments are enforced by the UI and submit handler; canceling the dialog clears stale validation feedback.
- Verification: full affected `pagination.test.tsx` PASS (28/28), including required field and inline validation coverage; typecheck, targeted ESLint and production build PASS. No API or database behavior changed.
- The Course create/edit form now keeps validation and save errors inside the dialog instead of rendering them behind the backdrop. Closing by Escape, backdrop, close button or Cancel clears stale form feedback; the shared modal hook preserves focus behavior.
- Verification: focused Course form validation, assignment form and held-tuition dialog tests PASS (4/4); typecheck, targeted ESLint and production build PASS. No API or database behavior changed.

## Student Course detail modal scroll containment — 2026-12-13

- The learner Course detail dialog now locks background scrolling while open, restores the prior body scroll setting on close, and contains scroll chaining inside the dialog. Its existing focus trap, Escape close and focus return remain in place.
- Verification: the affected Course workspace exam/material flow PASS (1/1); frontend typecheck, ESLint for the touched TSX/test files, production build and `git diff --check` PASS. The existing deferred MathLive chunk size warning remains.

## Teacher Course workbench shortcuts — 2026-12-13

- Approved Course rows now open that Course's materials library or assignment/exam workspace directly. The destination receives the Course ID, filters its list to the selected Course, and preselects it for new material/assessment work when it is still approved. Unknown or no-longer-approved Course IDs fall back to the safe general list/default approved Course; APIs remain the authority for writes.
- Verification: focused Course shortcut/material/assessment Vitest PASS (3/3); frontend typecheck, targeted ESLint, production build and `git diff --check` PASS. The existing deferred MathLive chunk size warning remains. Authenticated browser rendering remains unverified in this environment.

## Student enrolled Course search — 2026-12-13

- “Khóa học của tôi” now has an accessible search across the returned enrollment records by Course title, description, subject or teacher, with match totals and a clearable no-results state. Enrollment content and ordering remain server supplied.
- Verification: affected enrolled Course list/search/empty-state Vitest PASS (1/1); frontend typecheck, targeted ESLint, production build and `git diff --check` PASS. The existing deferred MathLive chunk size warning remains.

## P07–P11 source status — 2026-12-13

- **P09 Teacher and P10 Student: SOURCE COMPLETE — LOCAL QA PENDING.** Requirement reconciliation found no remaining application-source gap: teacher Course create/review lifecycle, Course-owned student/material/announcement/assessment/result workspaces and filters are present; Student discovery/enrollment, enrolled Course learning workspace, schedule, notices, materials, assignments, exams/results, wallet recovery and independent self-study are present. This status does not claim Chromium acceptance.
- **P07 Content Manager, P08 Admin and P11 Classroom retirement: SOURCE COMPLETE — LOCAL QA PENDING.** Content Manager owns teacher-profile and Course-review screens; Admin-only navigation has no teacher-management or Course-review entrypoint; legacy Classroom create/update/delete/enrollment/join write paths return 410, while compatibility URLs redirect to Course views and historical reads remain. These source boundaries were checked against the phase rules and current controllers/shells.
- Verification this turn: focused Content Manager teacher/profile and Course moderation Vitest PASS (5/5). Existing targeted 410-retirement and Course authorization results remain recorded above; `dotnet` is not installed in this Cloud shell, so no backend tests were re-run. No database was accessed.
- **Local QA pending:** authenticated, real-API Chromium flows for Content Manager approval/rejection, Admin role boundary, Teacher Course lifecycle/workspaces, Student enrollment/workspace and legacy Classroom redirects at 1440/768/390px. The Cloud environment has no authenticated role session. Do not mark M02/P13/P14 complete from component tests alone.

## Local follow-up checkpoint — 2026-12-13

- Full SQL IntegrationTests run: 304 passed / 24 failed / 328 total (`local-final-integration.trx`); it is not an acceptance pass. Focused retests passed for resource authorization, question-bank RBAC, disabled AI provider, provider configuration routing, and G03 simulated wallet/subscription flow (`local-g03-payment-retest.trx`). The G03 test now exercises the supported Testing-mode demo confirmation instead of the retired admin manual-review endpoint.
- Randomized answer-order remediation is in progress; follow-up verification must include preserving true/false statement order, grading, restored sessions, and result display. Do not claim acceptance before the changed code is retested.
- SePay Sandbox CLI delivered simulated events, but its forwarded Authorization value was masked (`***`) and the API correctly returned 401. SQL showed the CLI order still pending with no credit; a separate authenticated duplicate-event negative test produced exactly one 60,000 VND simulated ledger credit. Direct unmodified CLI authentication remains BLOCKED; no live payment was made.
- Outstanding: resolve remaining failed IntegrationTests, validate the Math12 package inconsistency without changing historical question scope, continuous cross-role E2E, PERF01–PERF05 P50/P95/max, final full regression, and final acceptance. Preserve all untracked artifacts and the database safety guard.
- Additional Sandbox payload verification: a loopback proxy replaced the CLI-masked Authorization header with the in-memory user-entered test key. The provider-generated 50,000 VND event then returned HTTP 200; the owned SQL database showed the order confirmed and a 50,000 VND increase. A SePay CLI replay returned 200 without a further balance increase or ledger entry (wallet 110,000 VND and two credits across the 50,000 and separate 60,000 VND test orders). This demonstrates payload handling and idempotency through the explicitly modified proxy, not direct SePay authentication; direct forwarding remains blocked by the masked header.
- Single-answer shuffle/scoring and session/result restoration fixes were committed as `ede5e312`; targeted unit tests passed 11/11 (`local-assessment-answer-final.trx`) and isolated SQL tests passed 15/15 (`local-assessment-answer-sql-final.trx`). The user clarified that the required questions have one correct answer. The 24-failure full-suite result predates these targeted fixes and is not a final passing regression.
- The same paid, approved Course was exercised through learner enrollment, uploaded material download, assignment submission and teacher grading, completion and settlement; SQL also checked enrollment and wallet/ledger invariants. The focused isolated SQL test passed 1/1 (`local-course-material-financial.trx`), committed as `f4d7274f`. Exam submission and results release are not yet part of this continuous flow.
- The remaining Math12 dataset import failure involves multiple assessments attached to the same lesson while the database enforces one assessment per lesson. The package and historical content require a domain-consistent correction; neither the unique index nor historical questions were changed on speculation.
