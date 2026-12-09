# G05 — Targeted Regression Report

- **Timestamp**: 2026-12-09T11:00:00+07:00
- **Branch**: `feature/content-manager-v3`
- **Source Commit**: `b8bf248720cb66dfcc6d32778560ff0072648efe`
- **Conclusion**: **REMEDIATION COMPLETE** (all targeted build, typecheck, lint, EF, unit, integration, negative-control, E2E, and browser harness checks passed on isolated `Testing` / `StudyAIDb_Clean_{GUID}` targets; zero access to `StudyAIDb`).

## Regression Matrix

| Check | Command / Scope | Environment / Target | Result | Evidence |
|---|---|---|---|---|
| **Backend Build** | `dotnet build backend/src/StudyAI.Api/StudyAI.Api.csproj --no-restore` | Local SDK (.NET 10) | **PASS** (0 errors, 27 pre-existing warnings) | Build output |
| **Frontend Typecheck** | `npm run typecheck` (`tsc --noEmit`) | `frontend/` | **PASS** (0 errors) | Run after final edit |
| **Frontend Lint** | `npm run lint` (`eslint .`) | `frontend/` | **PASS** (0 errors, 6 pre-existing warnings) | Run after final edit |
| **Frontend Build** | `npm run build` (`tsc --noEmit && vite build`) | `frontend/` | **PASS** (built in `dist/`) | Run after final edit |
| **EF Pending Model Check** | `dotnet ef migrations has-pending-model-changes --no-build` | `Testing` / `StudyAIDb_Clean_1f7e018dc70d445cb13c439d66c5f11b` | **PASS** (`ExitCode=0`, `No changes have been made to the model since the last migration.`) | `evidence/g05-remediation/g05_ef_pending_model_check.log` |
| **Unit: DB Guard & AI Mock Isolation** | `DatabaseSafetyGuardTests` + `TestingAiMockIsolationTests` | In-memory / local loopback sink | **PASS** (21/21 passed, 0 failed, 0 skipped) | `evidence/g05-remediation/g05_unit_safety_and_mock.trx` |
| **Integration: AI Routing & Health** | `AdminAiProviderRoutingIntegrationTests` + `HealthEndpointTests` | `Testing` / `StudyAIDb_Clean_{GUID}` | **PASS** (4/4 passed, 0 failed, 0 skipped) | `evidence/g05-remediation/g05_integration_ai_health.trx` |
| **Node Negative Controls** | `g05_e2e_assertions.test.mjs`, `g05_harness_checks.test.mjs`, `g05_seed_safety.test.mjs` | Node.js test runner | **PASS** (18/18 passed, 0 failed) | `evidence/g05-remediation/g05_node_negative_controls.log` |
| **Isolated Seeder** | `node .../g04_seed.mjs` (server-side verified) | `Testing` / `StudyAIDb_Clean_be18bdb715bb47ba9a69a30dd7f24f04` | **PASS** (`ExitCode=0`) | `evidence/g05-remediation/g05_seed.log` |
| **Business E2E (A–G)** | `node .../g04_business_e2e.mjs` (strict assertions) | `Testing` / `StudyAIDb_Clean_be18bdb715bb47ba9a69a30dd7f24f04` + local AI/SMTP mock | **PASS** (8/8 passed, `HTTP5xx=0`, `PageErrors=0`) | `evidence/g05-remediation/g05_business_e2e.log`, `g05_business_e2e.json` |
| **Browser Harness (Auth/Routes/Responsive)** | `node .../g04_browser_routes_responsive.mjs` (strict exit + route markers) | `Testing` / `StudyAIDb_Clean_be18bdb715bb47ba9a69a30dd7f24f04` | **PASS** (109/109 passed, `ConsoleErrors=0`, `PageErrors=0`, `FailedReq=0`, `HttpErrors=0`, `NotesReq=0`) | `evidence/g05-remediation/g05_browser_routes_responsive.log`, `g05_routes_responsive.json` |
| **Git Diff Check** | `git diff --check -- backend/ frontend/ docs/reviews/global-integration/` | Workspace | **PASS** (`ExitCode=0`, no whitespace/conflict errors) | Git CLI |
