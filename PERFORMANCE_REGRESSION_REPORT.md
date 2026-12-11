# PERFORMANCE REGRESSION REPORT (PERF02)

## 1. Backend Unit Tests
- Command: `dotnet test backend/tests/StudyAI.UnitTests/StudyAI.UnitTests.csproj`
- Result: **PASS** — **463 / 463 passed**, 0 failed, 0 skipped (Duration: 12s).
- Includes `ControllerRouteDiscoveryTests` (`BaselineRouteContract_All237EndpointsMustBePresentAndMatchExactly`).

## 2. Frontend Lint, TypeScript & Production Build
- Command: `cd frontend; bun run lint`
- Result: **PASS** — **0 errors**, 5 pre-existing warnings (`MathEditor.tsx`, `StudentPracticePage.tsx`, `StudentSubscriptionPage.tsx`, `studentShared.tsx`).
- Command: `cd frontend; bun run build` (`tsc --noEmit && vite build`)
- Result: **PASS** — 1,708 modules transformed, built in 17.05s.
- Note on Vitest (`bun run test`): **NOT TESTED / BLOCKED** under `bun@1.4.2` (`jsdom@31` `undiciInterceptors.decompress` runtime error; `node`/`npm` not on PATH).

## 3. Targeted Backend Integration Tests
- Command: `dotnet test backend/tests/StudyAI.IntegrationTests/StudyAI.IntegrationTests.csproj --filter "FullyQualifiedName~QuestionMappingAndAssessmentIntegrityTests|FullyQualifiedName~ClassroomAssignmentIntegrationTests|FullyQualifiedName~Math12TeacherWorkspaceTests|FullyQualifiedName~FinancialLifecycleIntegrationTests"`
- Result: **16 / 18 passed**, **2 failed** (both pre-existing environment/prior-branch mismatches, unrelated to PERF02):
  1. `FinancialLifecycleIntegrationTests.FullDemoFinancialLifecycle_...`: **FAIL** — requires `ConnectionStrings__DefaultConnection` env var (`DatabaseSafetyGuard.EnsureSafeTestDatabase`).
  2. `ClassroomAssignmentIntegrationTests.Delete_Classroom_Rejects_When_Students_Enrolled_And_Archives_When_Assignments_Exist`: **FAIL** — expects `BadRequest` (400), actual `Conflict` (409) from prior classroom-delete simplification work.
- All `QuestionMappingAndAssessmentIntegrityTests` and `Math12TeacherWorkspaceTests` **PASSED**.

## 4. Database Guard & Data Preservation
- `StudyAIDb` was never written to, migrated, seeded, or load-tested.
- Disposable benchmark database `StudyAIDb_Clean_e2f51550607a4c1682d882b1a63beeeb` was restored from `database_backups/StudyAIDb_PreAssessmentSep_20261211.bak`, migrated, benchmarked, and dropped cleanly (`sys.databases` confirmed only `StudyAIDb` ONLINE).

## 5. Browser QA
- **NOT TESTED** in Playwright/browser after final edit (verified via HTTP API benchmark + `tsc`/`vite build`).
