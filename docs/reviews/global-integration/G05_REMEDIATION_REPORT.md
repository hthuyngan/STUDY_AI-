# G05 — Targeted Final Remediation Report

- **Timestamp**: 2026-12-09T11:00:00+07:00
- **Branch**: `feature/content-manager-v3`
- **Baseline**: `b8bf2487` (`b8bf248720cb66dfcc6d32778560ff0072648efe`)
- **Status**: **REMEDIATION COMPLETE** (awaiting G05 Codex Local Final Closure; no independent approval claimed)
- **Database Isolation**: All targeted backend integration tests and isolated E2E/browser runs executed exclusively against disposable `StudyAIDb_Clean_{GUID}` databases (`StudyAIDb_Clean_be18bdb715bb47ba9a69a30dd7f24f04` for isolated E2E/browser rerun; `StudyAIDb_Clean_1f7e018dc70d445cb13c439d66c5f11b` for EF check). Zero writes/tests against `StudyAIDb`.

## Summary of Remediations (G05-F01 to G05-F05)

1. **G05-F01 (P1 — Testing AI Mock Isolation)**:
   - **Root Cause**: `TestingLoopbackRewriteHandler` in `Program.cs` only checked `mockUri.IsLoopback`, allowed automatic HTTP redirects (`AllowAutoRedirect = true` default), forwarded arbitrary/real API keys, and fell back to `new HttpClientHandler()` when `AiProviders:MockBaseUrl` was missing or invalid in `Testing`. `AiProviderBootstrapService` could also read `STUDY_AI_LLM_API_KEY` from process environment in `Testing`.
   - **Fix**: Extracted `TestingAiMockHandlerFactory`, `TestingLoopbackRewriteHandler`, and `TestingAiFailClosedHandler` into `backend/src/StudyAI.Api/Features/AI/TestingAiMockIsolation.cs`. Enforced `Testing`-only activation, HTTP/HTTPS loopback-only validation (rejecting non-loopback, invalid URIs, unsupported schemes, and embedded userinfo), `AllowAutoRedirect = false` + explicit 3xx redirect blocking, `Host` header clearing, QA-prefixed credential enforcement/sanitization (`qa-mock-*`), and fail-closed `TestingAiFailClosedHandler` when mock config is missing/invalid. Hardened `AiProviderBootstrapService` and `g04_mock_services.mjs` (requires `qa-mock-*` auth, logs `hasQaAuth` + `authScheme` without secrets).
   - **Verification**: `TestingAiMockIsolationTests` + `DatabaseSafetyGuardTests` (21/21 passed in `g05_unit_safety_and_mock.trx`), `AdminAiProviderRoutingIntegrationTests` + `HealthEndpointTests` (4/4 passed in `g05_integration_ai_health.trx`), and Workflow G against `g04_mock_services.mjs` (`usedBefore=0, usedAfter=1`).

2. **G05-F02 (P1 — Business E2E Assertion Integrity)**:
   - **Root Cause**: `g04_business_e2e.mjs` skipped missing bookmark/complete buttons in Workflow A and substituted `GET /curriculum/lessons/{id}` for persistence; Workflow E had an `&&`/`||` operator-precedence bug allowing `PASS` on plan name text alone; Workflow F checked cumulative `smtpMessages.length >= 1`; Workflow D did not classify hybrid mode or verify Student UI score display.
   - **Fix**: Wired `Lưu bài` (`POST /api/v1/me/bookmarks`) and `Hoàn thành bài` (`PUT /api/v1/me/lesson-progress/{lessonId}`) buttons in `frontend/src/student/StudentLearnPage.tsx` (`studentApi.ts`) with `flexWrap: 'wrap'` on `.student-header-actions`. Extracted strict assertion helpers in `docs/reviews/global-integration/evidence/g04/g04_e2e_assertions.mjs` (including Base64/MIME UTF-8 decoding for SMTP sink verification) and updated `g04_business_e2e.mjs` to enforce before/after/reload assertions, exact balance deltas (`0 -> 120000 -> 21000`), ledger credit/debit entries, active subscription & entitlement, per-run SMTP marker matching, and Student UI exam score verification (`Hybrid API + Student UI`).
   - **Verification**: 6/6 positive & negative-control assertion tests (`g05_e2e_assertions.test.mjs`) passed; isolated E2E rerun passed 8/8 (`g05_business_e2e.log`, `g05_business_e2e.json`).

3. **G05-F03 (P2 — Browser Harness)**:
   - **Root Cause**: `g04_browser_routes_responsive.mjs` blanket-suppressed all console `401 (Unauthorized)` messages, exempted `/auth/refresh` `401` even after login, omitted `consoleErrors`, `failedRequests`, and unexpected `401/403/404` from process exit code, and only checked generic shell + `textLen > 20`.
   - **Fix**: Extracted `g04_harness_checks.mjs` and updated `g04_browser_routes_responsive.mjs` to scope `401` exemptions strictly to pre-login `/api/v1/auth/refresh` and intentional negative-login `/api/v1/auth/login`, fail on any unexpected `401/403/404`, `5xx`, `consoleError`, `pageError`, or non-abort `failedRequest`, and assert route-specific content markers for all 38 role routes.
   - **Verification**: 5/5 negative-control harness tests (`g05_harness_checks.test.mjs`) passed; isolated browser QA rerun passed 109/109 with `ConsoleErrors=0, PageErrors=0, FailedReq=0, HttpErrors=0, NotesReq=0` (`g05_browser_routes_responsive.log`, `g05_routes_responsive.json`).

4. **G05-F04 (P2 — EF & Test Evidence)**:
   - **Root Cause**: Five G03 TRX files totaled `49 + 14 + 11 + 9 + 7 = 90` (not `91`), and `g03_ef_toolchain.log` lacked the full command, environment, target DB, commit SHA, and stdout/stderr output.
   - **Fix**: Added explicit `49 + 14 + 11 + 9 + 7 = 90` total to `G03_AI_FINANCE_RUNTIME_REPORT.md` (without modifying historical TRX files) and executed `dotnet ef migrations has-pending-model-changes` under `DOTNET_ROOT=C:\Program Files\dotnet` and `ASPNETCORE_ENVIRONMENT=Testing` with isolated `StudyAIDb_Clean_1f7e018dc70d445cb13c439d66c5f11b`, capturing full command, environment, commit SHA, stdout/stderr, and `ExitCode=0` (`No changes have been made to the model since the last migration.`) in `evidence/g05-remediation/g05_ef_pending_model_check.log`.

5. **G05-F05 (P2 — Seeder Safety)**:
   - **Root Cause**: `g04_seed.mjs` accepted `AI_TUTOR_API_ORIGIN` without verifying that the target server was actually running in `Testing` against an authorized `StudyAIDb_Clean_{GUID}` database.
   - **Fix**: Added Admin-only `[Authorize(Policy = "AdminOnly")]` endpoint `GET /api/v1/admin/system/testing-runtime-verification` in `AdminSystemController.cs` (returns `isTesting: false, isIsolatedCleanDatabase: false, databaseName: null` in Development/Production without exposing DB metadata). Created `g04_seed_safety.mjs` and updated `g04_seed.mjs` to validate loopback origin and require server-side `Testing` + `StudyAIDb_Clean_{GUID}` verification before any mutation (fail closed).
   - **Verification**: 7/7 seeder safety tests (`g05_seed_safety.test.mjs`) passed (valid Testing+Clean GUID, Development, Production, `StudyAIDb`, invalid GUID, 404/missing verification, non-loopback endpoint); live `g04_seed.mjs` verified `env=Testing, db=StudyAIDb_Clean_be18bdb715bb47ba9a69a30dd7f24f04` before seeding (`g05_seed.log`).
