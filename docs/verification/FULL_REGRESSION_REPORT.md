# Full Regression Report (LOCAL12)

Date: 2026-12-05 (UTC+7)
Branch: `feature/aitutor-payment-wallet-vietqr`

## 1. Automated Test & Build Results

| Suite / Command | Result | Details |
|---|---|---|
| `dotnet build backend/StudyAI.sln --no-restore` | **PASS** | 0 Errors, 25 Warnings (`33.00 s`) |
| `StudyAI.UnitTests` (baseline + `Ops_01` fix) | **401 Passed, 2 Failed, 0 Skipped** | `Ops_01_SystemHealth` fixed (1/1 PASS); `ControllerRouteDiscoveryTests` (353 vs 401) & `ArchitectureTests` (6 controllers injecting `StudyAIDbContext`) remain open |
| `FinancialSchemaIntegrationTests` (isolated SQL Server) | **1 Passed, 0 Failed, 0 Skipped** | Verified on `StudyAIDb_Clean_<GUID>` (`6 s`) |
| `FinancialConcurrencyIntegrationTests` (isolated SQL Server) | **5 Passed, 0 Failed, 0 Skipped** | Verified on `StudyAIDb_Clean_<GUID>` (`15 s`) |
| `AiChatIntegrationTests.GetAiStatus_Anonymous_Returns200_WithValidSchema` | **1 Passed, 0 Failed** | Aligned with honest readiness (`isReady: false` when unverified) |
| `StudyAI.IntegrationTests` (remaining non-SQL) | **7 Failed** | `ClassroomAssignmentIntegrationTests` (2), `QuestionBankIntegrationTests` (1), `AdminFirstIntegrationTests` (2), `QuestionMappingAndAssessmentIntegrityTests` (1), `Math12TeacherWorkspaceTests` (1) |
| `npm --prefix frontend run build` | **PASS** | `16.36 s` (`1,793.34 kB` JS bundle warning; no `lint` script configured) |
| Playwright Responsive Smoke (`/`) | **PASS** | `1440px`, `768px`, `375px` — `0` horizontal overflow |
