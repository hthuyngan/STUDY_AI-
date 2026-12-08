# Teacher V2 A2 Cloud Handoff

- Branch/base: `feature/content-manager-v3`
- Verified remote HEAD before implementation: `7bb6dd87c43220b6874f43a899b3c810f7f57288`
- R1 review: `215dfd978410353bad70c041ac935be4c59b6f2a` (ancestor; APPROVED, no P0/P1)
- Scope: R1 P2 follow-ups plus A2.1–A2.2 unified T06–T08 workspace only.
- SQL/production DB: not accessed. SQL integration and authenticated browser QA remain for Antigravity Local.

## Changes

- Added a removal audit event before deleting classroom membership, recording classroom/student identifiers, original enrollment timestamp, actor and removal timestamp. Existing removal and transfer semantics remain otherwise unchanged; assignment/submission/grade records are not deleted. This preserves a durable audit trace of former membership without a schema migration.
- Completed `CreateDraftRevisionFromPublishedAsync` on the `ILessonCompositionService` unit-test stub with the same unused-member `NotImplementedException` pattern.
- Consolidated Teacher navigation into one `Bài tập và kiểm tra` entry. The shared workspace presents exactly three top-level tabs: `Bài đã giao`, `Bài nộp`, and `Kết quả`. Existing legacy routes still open the shared workspace, with assignments, grading, and question-bank paths routed to the closest supported tab.
- Added explicit `Bài tập mới` and `Kiểm tra mới` actions. Assignment creation uses the existing classroom assignment API. Exam creation uses the existing API to select a published, eligible assessment source with its approved question set, then creates a draft exam. The current backend does not expose a contract for assembling a new exam from individually selected question-bank rows, so that behavior was not fabricated.
- Submission grading and assignment results use the existing teacher submissions/grades APIs. The `Kết quả` tab also lists exam outcomes, loads attempts, and controls result publication through the existing exam status/results APIs.
- Applied the existing `cm-*` components, Teacher tokens, and responsive CSS. Assessment tabs remain horizontally usable on narrow screens; tables retain their existing horizontal overflow behavior.
- Existing pages, API clients, DTOs, permissions, learner workflows and persisted models remain in use; no mock fallback or new business rules added.

## Verification

- Frontend typecheck: PASS.
- Frontend lint: PASS, zero errors; 7 warnings in unrelated AI, content-editor, and student files.
- Frontend build: PASS; Vite reports existing large-chunk warning.
- Frontend Vitest: PASS, 19/19 (pre-existing suite; no dedicated new workspace integration test added).
- Backend build/unit tests: NOT RUN — .NET SDK is unavailable in Cloud. `CreateDraftRevisionFromPublishedAsync` already has an interface implementation in the unit-test stub at this base, so no additional source edit was needed. Its compilation remains unverified.
- SQL integration/Browser QA: NOT RUN — reserved to Antigravity Local; no mock-based E2E claim.
- `git diff --check`: PASS.
- Enrollment P2 inspection: `TeacherStudentsService.RemoveStudentAsync` records enrollment ID, classroom/student IDs and original `EnrolledAt`, plus removal time and actor/role through `StaffAuditLog` before removing the active enrollment. This uses the existing audit schema and requires no schema change. Persistence and failure behavior need isolated SQL verification.
- UI/UX audit: existing React/Vite frontend, `cm-*` components and Teacher Sage/ivory visual baseline were reused. Existing tabs, selects, buttons, tables, and modals were reused; no new UI dependency or mock data was added. Layout follows the requested three-tab workspace and preserves responsive table scrolling.

## Antigravity Local QA gate

1. On an isolated `Testing` connection to a fresh `StudyAIDb_Clean_{GUID}` with DatabaseSafetyGuard enabled, verify removal creates an audit record containing enrollment provenance and actor/time, active membership disappears, and assignments, submissions, attempts and grades remain. Re-enroll and verify prior removal evidence remains.
2. Run filtered `LessonContentBlockValidationTests`, then targeted Teacher unit/integration tests and the scoped full Teacher checks. Never use `StudyAIDb`.
3. Browser QA the unified workspace at 1440/768/375: create and assign an assignment; create an exam from an eligible published assessment source; review submissions; grade and view assignment results; publish/view exam results under existing policy; verify loading/error/empty and pending states.
4. Verify teacher A cannot access teacher B's classes, assignments, submissions, grades or results; check learner visibility, exam result publication and legacy deep links for all three old routes.
5. Report actual SQL/browser evidence and any failures in `ROUND2_IMPLEMENTATION.md`; do not call A2 fully accepted on Cloud checks alone.
