# Remaining Features & Security Report (LOCAL11)

Date: 2026-12-05 (UTC+7)
Branch: `feature/aitutor-payment-wallet-vietqr`

## 1. AI Provider & Math Image Input
- **Live AI Provider**: **BLOCKED** — `GEMINI_API_KEY` and `OPENAI_API_KEY` are not configured in this environment.
- **Honest Readiness**: `AiChatIntegrationTests.GetAiStatus_Anonymous_Returns200_WithValidSchema` updated to assert `isReady == false` when no live generation is verified.
- **Math Image / OCR Input**: **GATED** — No multimodal provider key or OCR dependency is configured; no fake OCR results implemented.

## 2. Security Controls Summary
- **RBAC & Financial Authorization**: Learner ownership and `[Authorize(Roles = "admin")]` enforced on payment/wallet endpoints (`PaymentsControllerTests` PASS).
- **Content Publication Gate**: Direct question publication bypass blocked (`ROLE01` / `ContentQuestionReviewTests` PASS).
- **Secret Protection**: No API keys, connection strings, or passwords committed or logged.
- **Database Guard**: `StudyAIDb` protected by `DatabaseSafetyGuard` fail-closed startup & test guards.

## 3. Frontend Quality
- `npm --prefix frontend run build` (`tsc --noEmit && vite build`): **PASS** (`16.36 s`).
- Bundle size: `1,793.34 kB` JS before gzip (`489.08 kB` gzip); `lint` script not configured in `frontend/package.json`.

## 4. Remaining Open Debt
- `ControllerRouteDiscoveryTests`: Expected 353 vs Actual 401 (+48 payment/wallet/subscription/admin routes).
- `ArchitectureTests`: 6 controllers inject `StudyAIDbContext` directly.
- 7 non-SQL integration test failures (`ClassroomAssignmentIntegrationTests` x2, `QuestionBankIntegrationTests` x1, `AdminFirstIntegrationTests` x2, `QuestionMappingAndAssessmentIntegrityTests` x1, `Math12TeacherWorkspaceTests` x1).
