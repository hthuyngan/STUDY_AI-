# Teacher V2 — Execution Status Checkpoint

- **Current Round**: R1 (A1 Complete -> Ready for Codex Review R1)
- **Step**: A1.4 Handover to Codex R1
- **Baseline**: `16fd65357044fea9e4d0119bf645d013b44d5cb5`
- **Master Prompt**: `docs/prompts/TEACHER_V2_MASTER_PROMPT.md` (`2e6cb267`)
- **Database Target**: `StudyAIDb_Clean_{GUID}` (`Testing` environment only; `StudyAIDb` untouched)

## Changed Files (A1: T00–T05)
- `frontend/src/teacher/teacherStatus.ts`
- `frontend/src/teacher/useTeacherModalLock.ts`
- `frontend/src/teacher/teacher.css`
- `frontend/src/teacher/TeacherOverviewPage.tsx`
- `frontend/src/teacher/TeacherClassroomsPage.tsx`
- `frontend/src/teacher/TeacherCoursesPage.tsx`
- `frontend/src/teacher/TeacherMaterialsPage.tsx`
- `backend/src/StudyAI.Api/Features/Teacher/TeacherClassroomsController.cs`
- `backend/src/StudyAI.Api/Features/Teacher/TeacherClassroomsService.cs`
- `backend/src/StudyAI.Api/Features/Teacher/TeacherCoursesService.cs`
- `backend/src/StudyAI.Api/Features/Teacher/TeacherWorkspaceService.cs`
- `docs/reviews/teacher-v2/ROUND1_IMPLEMENTATION.md`
- `docs/reviews/teacher-v2/TEACHER_V2_STATUS.md`

## Findings (Round 1)
- Closed: `T1-01`, `T1-02`, `T1-03`, `T1-04`, `T1-05`
- Open: None

## Evidence Summary
- FE `typecheck`, `lint` (0 errors), `build`, `vitest` (19/19 passed) — run after final edit.
- BE `StudyAI.IntegrationTests` (`Math12TeacherWorkspaceTests`, `ClassroomAssignmentIntegrationTests`, `AdminCoursesIntegrationTests`): 17/17 passed — run after final edit.
- BE `StudyAI.UnitTests`: NOT RUN (pre-existing compile error in `LessonContentBlockValidationTests.cs` from Content Manager interface change, out of scope).
- Browser QA (1440/768/375, isolated Testing DB) + Cross-role IDOR/RBAC API checks (403): PASS.

## Next Action
- **Codex R1**: Review A1 diff and `ROUND1_IMPLEMENTATION.md`, write `docs/reviews/teacher-v2/ROUND1_CODEX_REVIEW.md`.

## A2 Cloud checkpoint
- A2.1–A2.2 implementation committed in `ROUND2_CLOUD_HANDOFF.md` (commit SHA is the current branch HEAD after cloud commit).
- R1 P2: classroom removal now records an audit event with enrollment provenance and actor/time before removing the active membership; prior learning records are not deleted. Isolated SQL verification is pending.
- R1 P2: unit stub now implements `CreateDraftRevisionFromPublishedAsync`; backend test compilation is unverified because Cloud lacks .NET SDK.
- Unified T06–T08: one navigation entry and tabbed workspace reuse existing assignment/exam, submission/grading/result, and question-bank API-backed screens. Legacy routes map to matching tabs.
- Frontend checks: typecheck/build/Vitest recorded in handoff; SQL/Browser QA pending Antigravity Local.
- Current stage: A2 Cloud handoff; no final acceptance claim.
