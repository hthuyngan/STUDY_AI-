# Backend Verification Report (LOCAL02)

Date: 2026-12-05 (UTC+7)
Branch: `feature/aitutor-payment-wallet-vietqr`

## 1. Build Verification

Command:
```powershell
dotnet build backend/StudyAI.sln --no-restore
```
Result: **Build succeeded** — `0 Warning(s)`, `0 Error(s)`, Duration: `00:00:04.66`.

## 2. Unit Tests (`StudyAI.UnitTests`)

Command:
```powershell
dotnet test backend/tests/StudyAI.UnitTests/StudyAI.UnitTests.csproj --no-build --verbosity minimal
```
Result: **400 Passed, 3 Failed, 0 Skipped, Total 403** (Duration: `10 s`).

### Discrepancy Analysis (396 vs 403)
- Historical Cloud baseline: `390 passed + 6 failed = 396 total`.
- Current local total: `403 total` (+7 tests from payment/ownership/content-review additions such as `PaymentsControllerTests` and `ContentQuestionReviewTests`).
- Of the 6 historical failures in `docs/payment/BASELINE_FAILURES.md`:
  - `AiTutorUnitTests.AiTutorService_GetProviderStatus_ReturnsCorrectStatusForEachProvider`: **Now PASSING** (fixed in `fa69306`).
  - `CurriculumAndVideoVerificationTests.VideoVerification_VerifiesKhanAcademyUrl`: **Now PASSING** (local DNS available; will be made deterministic in LOCAL03).
  - `CurriculumAndVideoVerificationTests.VideoVerification_VerifiesYouTubeUrl_WithValidOEmbedResponse`: **Now PASSING** (local DNS available; will be made deterministic in LOCAL03).
  - 3 remaining failures: `ControllerRouteDiscoveryTests.BaselineRouteContract_All236EndpointsMustBePresentAndMatchExactly`, `ArchitectureTests.FeatureControllers_MustNotInjectAnyDbContextDirectly`, `PhaseAi06LearningOperationsUnitTests.Ops_01_SystemHealth_ReportsDatabaseAndComponentsCorrectly`.

## 3. Integration Tests (`StudyAI.IntegrationTests` — Baseline without SQL env var)

Command:
```powershell
dotnet test backend/tests/StudyAI.IntegrationTests/StudyAI.IntegrationTests.csproj --no-build --verbosity minimal
```
Result: **275 Passed, 14 Failed, 0 Skipped, Total 289** (Duration: `3 m 10 s`).

- **6 SQL-guarded financial tests** (`FinancialConcurrencyIntegrationTests` x5, `FinancialSchemaIntegrationTests` x1) failed as expected because `ConnectionStrings__DefaultConnection` was not set (`CRITICAL DATABASE SAFETY GUARD TRIGGERED`). These are executed against an isolated `StudyAIDb_Clean_<GUID>` database in LOCAL04/LOCAL05.
- **8 non-SQL integration failures** observed:
  - `ClassroomAssignmentIntegrationTests` (2)
  - `QuestionBankIntegrationTests.VNHSGE_Dataset_Curated_By_Content_Role_And_Enforces_Server_Metadata` (1)
  - `AdminFirstIntegrationTests` (2)
  - `QuestionMappingAndAssessmentIntegrityTests.P05_DurableKey_FingerprintDuplicate_SkillMapping_AssessmentCompose_ZeroLeak_And_ImmutableFinalize` (1)
  - `AiChatIntegrationTests.GetAiStatus_Anonymous_Returns200_WithValidSchema` (1)
  - `Math12TeacherWorkspaceTests.TeacherWorkspace_Ownership_Exams_Materials_Announcements_And_AiAssistant_Work` (1)
