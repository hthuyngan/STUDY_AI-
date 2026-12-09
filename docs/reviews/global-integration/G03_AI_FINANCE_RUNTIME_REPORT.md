# G03 AI, Financial & Runtime Configuration Report

- **Timestamp**: 2026-12-09T09:56:00+07:00
- **Branch**: `feature/content-manager-v3` (synced with `origin/feature/content-manager-v3`)
- **Baseline**: `d3b40b17`
- **Database Isolation**: All tests executed exclusively against isolated `StudyAIDb_Clean_{GUID}` databases (`DatabaseSafetyGuardTests` 49/49 PASS; fail-closed verified when `ConnectionStrings__DefaultConnection` is unset). Zero writes/tests against `StudyAIDb`.

## 1. Executive Summary

| Workstream | Status | Evidence | Notes |
|---|---|---|---|
| **G03.00 Environment & Safety** | **PASS** | `g03_db_safety_guard.trx` (49/49) | `DatabaseSafetyGuard` blocks missing/`StudyAIDb` connections; branch synced; G02 logs already present on GitHub. |
| **G03.01 AI Provider & Routing** | **PASS (Mock/Testing); Live Provider NOT VERIFIED** | `g03_ai_existing.trx` (14/14), `g03_ai_phase06.trx` (11/11), `g03_verification.trx` | Provider CRUD, key masking, blank-key edit preservation, test/activate, disabled/unconfigured fail-closed, timeout/rate-limit/error handling, ownership, quota (`429`), Math 12 knowledge filter verified. Live external LLM API key not present -> `NOT VERIFIED`. |
| **G03.02 Wallet & VietQR** | **PASS (Isolated DB); Live Bank Transfer NOT VERIFIED** | `g03_financial_existing.trx` (9/9), `g03_verification.trx` | Bank config, top-up order, VietQR, transfer ref, report-transfer, admin confirm, wallet balance/ledger, duplicate ref, idempotency, concurrency, cancel, expiry, 2-learner IDOR verified. |
| **G03.03 Subscription & Entitlement** | **PASS** | `g03_financial_existing.trx`, `g03_verification.trx` | Plan CRUD, active plans, wallet purchase, insufficient balance (`409`), duplicate purchase block, VietQR sub checkout, expiry fallback, AI quota entitlement, refund policy gate (`ExecuteGatedRefundAsync` blocked). |
| **G03.04 SMTP, Support & Password Reset** | **PASS (Local SMTP Sink); Live SMTP NOT VERIFIED** | `g03_verification.trx` | Local `TcpListener` SMTP sink verified Admin reply (`200`), email delivery, Student read, `ClientMessageId` dedup, SMTP down fail-closed (`503`, no DB write), Learner B IDOR (`403`), Admin-assisted password reset (`200` + session revocation + login). **Gap (`G03-F01`)**: Self-service `forgot-password` / reset-token flow is `NOT IMPLEMENTED`. |
| **G03.05 Runtime Configuration** | **PASS** | `g03_verification.trx` (`HealthEndpointTests`, CORS) | JWT, CORS, `/health` & `/health/db` secret masking, `App_Data/uploads` non-public storage + ownership checks, AI/VietQR/SMTP/Wallet config audited. |
| **G03.06 EF Toolchain** | **PASS (Resolved)** | `g03_ef_toolchain.log` (ExitCode=0) | Root cause identified: `DOTNET_ROOT` pointed to `AppData\Local\dotnet` (.NET 8.0.33 only) while .NET 10.0.14/10.0.15 is in `C:\Program Files\dotnet`. With `DOTNET_ROOT=C:\Program Files\dotnet`, `dotnet ef 11.0.0` reports `No changes have been made to the model since the last migration.` |

## 2. Test Runs & Evidence Artifacts (`docs/reviews/global-integration/evidence/g03/`)

1. `g03_db_safety_guard.trx` — `DatabaseSafetyGuardTests`: **49/49 Passed** (0 Failed, 0 Skipped)
2. `g03_ai_existing.trx` — `AdminAiProviderRoutingIntegrationTests` + `AiChatIntegrationTests`: **14/14 Passed** (0 Failed, 0 Skipped)
3. `g03_ai_phase06.trx` — `PhaseAi06LearningOperationsIntegrationTests`: **11/11 Passed** (0 Failed, 0 Skipped)
4. `g03_financial_existing.trx` — `AdminPaymentsIntegrationTests`, `AdminSubscriptionsIntegrationTests`, `FinancialConcurrencyIntegrationTests`, `FinancialSchemaIntegrationTests`, `StudentWalletEntitlementIntegrationTests`: **9/9 Passed** (0 Failed, 0 Skipped)
5. `g03_verification.trx` — `G03VerificationIntegrationTests` + `HealthEndpointTests`: **7/7 Passed** (0 Failed, 0 Skipped)
   - **Total G03 TRX**: `49 + 14 + 11 + 9 + 7 = 90` Passed (0 Failed, 0 Skipped).
6. `g03_ef_toolchain.log` — `dotnet ef migrations has-pending-model-changes` with `DOTNET_ROOT=C:\Program Files\dotnet`: **Exit code 0**, no pending model changes (independently re-verified in G05 remediation with full command/stdout/stderr in `evidence/g05-remediation/g05_ef_pending_model_check.log`).

## 3. Findings & Gaps

- **G03-F01 (P2 — Self-Service Forgot-Password Flow Not Implemented)**: `AuthController` exposes `POST /api/v1/auth/change-password` (authenticated) and `AdminUsersController` exposes `POST /api/v1/admin/users/{userId}/reset-password` (Admin-assisted reset with session revocation). Self-service `forgot-password` / `reset-password` token endpoints do not exist in the current codebase (`NOT IMPLEMENTED`).
- **G03-F02 (Info — External Live Services NOT VERIFIED)**: Live OpenAI/Gemini/OpenRouter API keys, live VietQR bank settlement, and live external SMTP relay are `UNCONFIGURED` in local/Testing and therefore `NOT VERIFIED` against external production endpoints.
- **G02-F01 Resolved**: `dotnet-ef` local runtime failure root cause confirmed (`DOTNET_ROOT` mismatch) and pending model check passed cleanly (`0` pending changes).
