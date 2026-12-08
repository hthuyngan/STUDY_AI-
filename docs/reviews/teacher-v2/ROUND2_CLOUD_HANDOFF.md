# Teacher V2 A2 Cloud Handoff

- Branch/base: `feature/content-manager-v3`
- Verified remote HEAD before implementation: `7bb6dd87c43220b6874f43a899b3c810f7f57288`
- R1 review: `215dfd978410353bad70c041ac935be4c59b6f2a` (ancestor; APPROVED, no P0/P1)
- Scope: R1 P2 follow-ups plus A2.1–A2.2 unified T06–T08 workspace only.
- SQL/production DB: not accessed. SQL integration and authenticated browser QA remain for Antigravity Local.

## Changes

- Added a removal audit event before deleting classroom membership, recording classroom/student identifiers, original enrollment timestamp, actor and removal timestamp. Existing removal and transfer semantics remain otherwise unchanged; assignment/submission/grade records are not deleted. This preserves a durable audit trace of former membership without a schema migration.
- Completed `CreateDraftRevisionFromPublishedAsync` on the `ILessonCompositionService` unit-test stub with the same unused-member `NotImplementedException` pattern.
- Replaced separate Teacher navigation entries for assignments, grading, and question bank with one `Bài tập, kiểm tra và chấm điểm` entry. The workspace groups the existing real API-backed pages into tabs for authoring/assignment, submissions/grading/results, and eligible question source selection.
- Legacy `/teacher/assignments`, `/teacher/grading`, and `/teacher/question-bank` deep links still resolve to the unified workspace with the relevant tab selected. Internal legacy navigate calls map to `/teacher/assessment?tab=...`.
- Existing pages, API clients, DTOs, permissions, learner workflows and persisted models remain in use; no mock fallback or new business rules added.

## Verification

- Frontend typecheck: PASS.
- Frontend lint: PASS, zero errors; 8 existing warnings before removal of the unused shell import (rerun result recorded at final checkpoint).
- Frontend build: PASS; Vite reports existing large-chunk warning.
- Frontend Vitest: PASS, 19/19 (pre-existing suite; no dedicated new workspace integration test added).
- Backend build/unit tests: NOT RUN — `dotnet` is unavailable in Cloud. The stub fix is source-level only until Local compiles it.
- SQL integration/Browser QA: NOT RUN — reserved to Antigravity Local; no mock-based E2E claim.
- `git diff --check`: PASS.

## Antigravity Local QA gate

1. On an isolated `Testing` connection to a fresh `StudyAIDb_Clean_{GUID}` with DatabaseSafetyGuard enabled, verify removal creates an audit record containing enrollment provenance and actor/time, active membership disappears, and assignments, submissions, attempts and grades remain. Re-enroll and verify prior removal evidence remains.
2. Run filtered `LessonContentBlockValidationTests`, then targeted Teacher unit/integration tests and the scoped full Teacher checks. Never use `StudyAIDb`.
3. Browser QA the unified workspace at 1440/768/375: create and assign using existing published eligible Math 12 questions; review submissions; grade and publish/view results under existing policy; verify loading/error/empty and pending states.
4. Verify teacher A cannot access teacher B's classes, assignments, submissions, grades or results; check learner visibility and legacy deep links for all three old routes.
5. Report actual SQL/browser evidence and any failures in `ROUND2_IMPLEMENTATION.md`; do not call A2 fully accepted on Cloud checks alone.
