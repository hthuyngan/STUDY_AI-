# Full Regression Report (Final Backend Regression Closure)

Date: 2026-12-05 (UTC+7)
Branch: `feature/aitutor-payment-wallet-vietqr`

## 1. Automated Test & Build Results

| Suite / Command | Result | Details |
|---|---|---|
| `dotnet build backend/StudyAI.sln --no-restore` | **PASS** | 0 Errors (`34.27 s`) |
| `StudyAI.UnitTests` (full suite) | **403 Passed, 0 Failed, 0 Skipped** | `ControllerRouteDiscoveryTests` (401 routes), `ArchitectureTests` (all 6 controllers extracted), `Ops_01_SystemHealth` all PASS (`8 s`) |
| `StudyAI.IntegrationTests` (full suite on isolated SQL Server `StudyAIDb_Clean_0e20c1a4206a46399022dd87b0796692`) | **282 Passed, 7 Failed, 0 Skipped** | Duration: `2 m 26 s` |
| `FinancialSchemaIntegrationTests` (in full SQL run) | **1 Passed, 0 Failed** | Included in 282 passed |
| `FinancialConcurrencyIntegrationTests` (in full SQL run) | **5 Passed, 0 Failed** | Included in 282 passed |
| `AdminFirstIntegrationTests` (in full SQL run) | **8 Passed, 0 Failed** | Fixed via `NoOpSupportEmailService` in `StudyAIApiFixture.cs` |
| `Math12TeacherWorkspaceTests` (in full SQL run) | **1 Passed, 0 Failed** | Fixed via `ProductScope.SubjectId` + `published` status |
| `QuestionBankIntegrationTests` (in full SQL run) | **PASS** | Fixed via `/approve` before `/publish` |
| `AiChatIntegrationTests` (in full SQL run) | **PASS** | Aligned with honest readiness (`isReady: false`) |
| `npm --prefix frontend run build` | **PASS** | `16.36 s` (`1,793.34 kB` JS bundle warning; no `lint` script configured) |

## 2. Remaining 7 Integration Test Failures
- `CurriculumImportConfirmIntegrationTests` (4 tests)
- `QuestionMappingAndAssessmentIntegrityTests.P05_DurableKey_FingerprintDuplicate_SkillMapping_AssessmentCompose_ZeroLeak_And_ImmutableFinalize` (1 test — RF06)
- `Math12DatasetImportTests.Math12Dataset_DryRun_ProtectedUpsert_RealMaterialDownload_And_Grading_Work` (1 test)
- `ClassroomAssignmentIntegrationTests.End_To_End_Assignment_Submission_Grading_Workflow` (1 test — `NotFound` vs `Forbidden` when `!isEnrolled`)
