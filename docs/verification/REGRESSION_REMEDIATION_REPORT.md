# Regression Remediation Report (LOCAL06)

Date: 2026-12-05 (UTC+7)
Branch: `feature/aitutor-payment-wallet-vietqr`

## 1. Unit Test Failures Disposition

| Test | Status | Root Cause & Disposition |
|---|---|---|
| `PhaseAi06LearningOperationsUnitTests.Ops_01_SystemHealth_ReportsDatabaseAndComponentsCorrectly` | **FIXED & PASSING** | Updated stale assertion from `"healthy"` to `"degraded"` when no verified `RuntimeLlmProvider` is present. |
| `ControllerRouteDiscoveryTests.BaselineRouteContract_All236EndpointsMustBePresentAndMatchExactly` | **OPEN (Stale Baseline)** | Expected 353 vs Actual 401 (+48 new payment, wallet, subscription, and admin finance routes). |
| `ArchitectureTests.FeatureControllers_MustNotInjectAnyDbContextDirectly` | **OPEN (Architecture Debt)** | 6 controllers (`TeacherExamResultsController`, `TeacherQuestionBankController`, `ClassroomExamsController`, `SubscriptionsController`, `WalletController`, `PaymentsController`) inject `StudyAIDbContext` directly. Architecture test preserved intact. |

## 2. Integration Test Failures Disposition (Non-SQL)

| Test | Status | Root Cause |
|---|---|---|
| `AiChatIntegrationTests.GetAiStatus_Anonymous_Returns200_WithValidSchema` | **Known Honest-Readiness Behavior** | Asserts `isReady == true`, whereas `RuntimeLlmProvider` now honestly reports `isReady == false` when no live generation has been verified. |
| `QuestionBankIntegrationTests.VNHSGE_Dataset_Curated_By_Content_Role_And_Enforces_Server_Metadata` | **OPEN** | `POST /api/v1/content/questions/{id}/publish` returned `403 Forbidden` (editorial approval/role gate). |
| `AdminFirstIntegrationTests` (2 support ticket tests) | **OPEN** | `POST /api/v1/admin/support/tickets/{id}/messages` returned `503 ServiceUnavailable`. |
| `ClassroomAssignmentIntegrationTests` (2 tests) | **OPEN** | Returned `404 NotFound` instead of `400`/`403`. |
| `QuestionMappingAndAssessmentIntegrityTests.P05_...` | **OPEN** | Returned `409 Conflict` on compose/finalize. |
| `Math12TeacherWorkspaceTests.TeacherWorkspace_...` | **OPEN** | Returned `400 BadRequest` instead of `201 Created`. |
