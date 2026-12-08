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
- **Round/step**: A2.1–A2.2 complete; handoff to Antigravity Local QA.
- **Base**: `bd15d3e17dd70c01e49dd4194046c03d0007382d` on `feature/content-manager-v3`.
- **Changed files**: `TeacherAssessmentWorkspace.tsx`, `TeacherAssignmentsPage.tsx`, `TeacherGradingPage.tsx`, `TeacherExamResultsPage.tsx`, `TeacherShell.tsx`, and `teacher.css`, plus this checkpoint and `ROUND2_CLOUD_HANDOFF.md`.
- **Unified T06–T08**: sidebar entry `Bài tập và kiểm tra`; shared tabs `Bài đã giao`, `Bài nộp`, `Kết quả`. Creation actions choose assignment or exam. Exams select published eligible assessment sources via the existing API. Submission grading, assignment results, exam attempts and publication remain API-backed. Legacy routes still resolve to the shared workspace.
- **R1 P2 enrollment**: current removal path writes enrollment provenance and actor/time to `StaffAuditLog` before deleting active membership. Existing schema suffices; isolated SQL verification is pending.
- **R1 P2 test stub**: the interface member `CreateDraftRevisionFromPublishedAsync` is already present in `LessonContentBlockValidationTests` stub at this base. No further edit is needed; backend compilation is unverified.
- **Checks run after edits**: FE typecheck PASS; lint PASS with 7 unrelated warnings; Vitest 19/19 PASS; production build PASS with existing large-chunk warning; `git diff --check` PASS.
- **Not run**: .NET build/unit tests, SQL integration, authenticated Browser QA and viewport checks at 375/768/1440, due to Cloud environment limitations. Antigravity Local must complete those gates on isolated `StudyAIDb_Clean_{GUID}`.
- **Current stage**: A2 Cloud handoff; no final acceptance claim.
