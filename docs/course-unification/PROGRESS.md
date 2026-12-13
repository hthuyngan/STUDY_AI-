# Course unification and payment integration progress

Updated: 2026-12-13 (Asia/Bangkok).
Branch: `feature/unified-course-content-management` (existing branch; no new worktree).
Owner: Codex Local per the user's ownership change. Antigravity is not participating.
Latest Codex checkpoint: `836bcae3` (pushed; records course integration verification and failure triage, not completion of P00–P14).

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
