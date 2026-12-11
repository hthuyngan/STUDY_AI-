# PERF04 — REGRESSION REPORT

## 1. Backend Fresh Release Build (`FIX07`)
- Command: `dotnet build backend/StudyAI.sln -c Release`
- Result: **PASS** — **0 errors**, 31 pre-existing nullable/obsolete warnings, built in `00:02:44.93`.
- Log: [backend_build.log](file:///E:/AI_tutor/artifacts/performance/backend_build.log)

## 2. Backend Unit Tests (`FIX07`)
- Command: `dotnet test backend/tests/StudyAI.UnitTests/StudyAI.UnitTests.csproj -c Release --no-build`
- Result: **PASS** — **467 / 467 passed** (463 baseline + 4 new `Perf04PaginationAndStatsTests`), 0 failed, 0 skipped, Duration: 47s.
- Log: [backend_unittests.log](file:///E:/AI_tutor/artifacts/performance/backend_unittests.log)

## 3. EF Core Pending Model Changes & SQL Server Integration Tests (`FIX08`)
- Isolated DB: `StudyAIDb_Clean_02268602d6d24d6b8b0047555de25390` (restored from `StudyAIDb_PreAssessmentSep_20261211.bak`, migrated to `20261211022212_SeparateLessonAssessmentsAndExamTemplates`, then dropped after QA/benchmark).
- `dotnet ef migrations has-pending-model-changes`: **PASS** (`No changes have been made to the model since the last migration.`).
- `Math12TeacherWorkspaceTests` (`-c Release --no-build`): **PASS** (`3 / 3` passed).
- Targeted Integration Run (`QuestionMappingAndAssessmentIntegrityTests`, `Math12TeacherWorkspaceTests`, `FinancialLifecycleIntegrationTests`, `ClassroomAssignmentIntegrationTests` with `ConnectionStrings__DefaultConnection` set to `StudyAIDb_Clean_02268602d6d24d6b8b0047555de25390`):
  - `ClassroomAssignmentIntegrationTests.Delete_Classroom_Rejects_When_Students_Enrolled_And_Archives_When_Assignments_Exist`: **FAIL (Pre-existing baseline discrepancy)** — test asserts `400 BadRequest` (`ClassroomAssignmentIntegrationTests.cs:726`), while `TeacherClassroomsService` intentionally returns `409 Conflict` from prior classroom-delete work (not modified per rule against weakening assertions).

## 4. SQL Server Statistics Parity (`FIX06`)
- File: [sql_stats_parity.json](file:///E:/AI_tutor/artifacts/performance/sql_stats_parity.json)
- Verified on `StudyAIDb_Clean_02268602d6d24d6b8b0047555de25390` (3,752 active questions: 682 published, 2 in-review, 3,068 draft, 0 deleted):
  - `contentMatchesSql`: **`true`**
  - `studentMatchesSql`: **`true`**

## 5. Frontend Lint, Typecheck, Build & Vitest
- `bun run lint`: **PASS** — **0 errors**, 5 pre-existing warnings.
- `bun run build` (`tsc --noEmit && vite build`): **PASS** — 1,708 modules transformed in 11.67s.
- `frontend/tests/pagination.test.tsx`: Written to cover `ContentAssessmentsPage` (`21 -> 20` empty-page clamp), `TeacherAssignmentsPage` (server-side pagination + filters), and `Student Assignments` (`getAssignmentsPaged`).
- Vitest execution: **BLOCKED** in this shell (`bun@1.4.2` hits `jsdom@31` `undiciInterceptors.decompress`; `node`/`npm` not installed on `PATH`). Note: Codex verified `19/19` prior Vitest cases under Node v24.22.3 in `PERF03`.
