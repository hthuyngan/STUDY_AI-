> **Cập nhật cuối G05 — 2026-12-09:** Kết quả dưới đây thay thế trạng thái chưa hoàn tất trong phần lịch sử phía sau. Source được xác minh: `fb01b2c1d50d244f2dfa6280f9c29a06500e9953`; đây là tự xác minh sau direct fix, không phải một independent review mới. Kết luận: **APPROVED WITH CONDITIONS — READY FOR G06** cho nghiệm thu đồ án; chưa sẵn sàng production.

### Trạng thái cuối

| Finding | Trạng thái | Cơ sở |
|---|---|---|
| F01 AI Mock Isolation | CLOSED | Testing-only loopback, chặn redirect, cô lập credentials và proxy, không fallback; targeted controls. |
| F02 Business Evidence | CLOSED | Persistence, wallet/ledger/entitlement, exam publication và local SMTP marker; thêm fix progress và ẩn điểm trước publication. |
| F03 Browser Harness | CLOSED | Strict 401, lỗi không mong đợi fail, markers và negative controls; browser cuối exit 0. |
| F04 EF & Evidence | CLOSED | G03 90 lịch sử; build và EF output/exit cuối được lưu. |
| F05 Seeder Safety | CLOSED | Admin verification Testing và Clean GUID, fail closed trước mutation và không redirect; negative controls. |
| Progress và điểm chưa công bố phát hiện khi closure | CLOSED | Direct fix và targeted integration/unit; dữ liệu lịch sử cần đối soát riêng. |

Đóng finding trong phạm vi bằng chứng G05 không đồng nghĩa xác nhận production.

---

# G05 — Findings Closure Matrix

## Direct fix self-verification at 38cd5955

**CHANGES REQUIRED.** C01 and C02 remain open pending the business rule and network sink/integration checks. F01–F03 and F05 remain open pending exact-source runtime and negative-control evidence; F04 EF provenance is now established for the built DLL, while E2E provenance remains open. Details: `G05_DIRECT_FIX_REPORT.md`, `G05_FINAL_REGRESSION_REPORT.md`. Earlier entries below are historical claims.

| Finding | Severity | Root Cause | Files Modified | Verification & Negative Controls | Evidence | Closure Condition Status |
|---|---|---|---|---|---|---|
| **G05-F01** | P1 | `TestingLoopbackRewriteHandler` only checked `IsLoopback`, kept auto-redirect enabled, forwarded real credentials, and fell back to `HttpClientHandler` on invalid/missing `MockBaseUrl`. | `backend/src/StudyAI.Api/Features/AI/TestingAiMockIsolation.cs`, `backend/src/StudyAI.Api/Program.cs`, `backend/src/StudyAI.Api/Features/AI/AiProviderManagement.cs`, `docs/reviews/global-integration/evidence/g04/g04_mock_services.mjs`, `backend/tests/StudyAI.UnitTests/TestingAiMockIsolationTests.cs` | `TestingAiMockIsolationTests` (non-Testing, missing/invalid/non-loopback/bad-scheme URI, valid loopback rewrite, non-QA key rejection, 302/307 redirect block) + `AdminAiProviderRoutingIntegrationTests` + Workflow G | `evidence/g05-remediation/g05_unit_safety_and_mock.trx` (21/21), `evidence/g05-remediation/g05_integration_ai_health.trx` (4/4), `evidence/g05-remediation/g05_mock_services.json` | **Ready for Closure** (pending Codex Final Review) |
| **G05-F02** | P1 | Workflow A skipped absent buttons and checked `GET lesson`; Workflow E had `&&`/`\|\|` precedence bug; Workflow F checked cumulative SMTP count; Workflow D lacked UI score check. | `frontend/src/student/studentApi.ts`, `frontend/src/student/StudentLearnPage.tsx`, `docs/reviews/global-integration/evidence/g04/g04_e2e_assertions.mjs`, `docs/reviews/global-integration/evidence/g04/g04_business_e2e.mjs`, `docs/reviews/global-integration/evidence/g05-remediation/g05_e2e_assertions.test.mjs` | `g05_e2e_assertions.test.mjs` (6/6 positive & negative controls) + isolated live E2E rerun (8/8 passed on `StudyAIDb_Clean_be18bdb715bb47ba9a69a30dd7f24f04`) | `evidence/g05-remediation/g05_node_negative_controls.log`, `evidence/g05-remediation/g05_business_e2e.log`, `evidence/g05-remediation/g05_business_e2e.json` | **Ready for Closure** (pending Codex Final Review) |
| **G05-F03** | P2 | Browser harness blanket-suppressed console 401, exempted refresh 401 post-login, ignored `consoleErrors`/`failedRequests`/unexpected `401/403/404` on exit, and checked only shell + length > 20. | `docs/reviews/global-integration/evidence/g04/g04_harness_checks.mjs`, `docs/reviews/global-integration/evidence/g04/g04_browser_routes_responsive.mjs`, `docs/reviews/global-integration/evidence/g05-remediation/g05_harness_checks.test.mjs` | `g05_harness_checks.test.mjs` (5/5 negative controls) + isolated browser QA rerun (109/109 passed, 0 console/page/HTTP/failedReq errors) | `evidence/g05-remediation/g05_node_negative_controls.log`, `evidence/g05-remediation/g05_browser_routes_responsive.log`, `evidence/g05-remediation/g05_routes_responsive.json` | **Ready for Closure** (pending Codex Final Review) |
| **G05-F04** | P2 | G03 TRX sum is `49+14+11+9+7 = 90` (not 91); `g03_ef_toolchain.log` lacked command/stdout/target DB. | `docs/reviews/global-integration/G03_AI_FINANCE_RUNTIME_REPORT.md` | `dotnet ef migrations has-pending-model-changes` with `DOTNET_ROOT=C:\Program Files\dotnet` in `Testing` on `StudyAIDb_Clean_1f7e018dc70d445cb13c439d66c5f11b` | `evidence/g05-remediation/g05_ef_pending_model_check.log` (`ExitCode=0`, `No changes have been made to the model since the last migration.`) | **Ready for Closure** (pending Codex Final Review) |
| **G05-F05** | P2 | `g04_seed.mjs` trusted client env without server-side `Testing` + `StudyAIDb_Clean_{GUID}` verification before mutations. | `backend/src/StudyAI.Api/Features/Admin/AdminSystemController.cs`, `docs/reviews/global-integration/evidence/g04/g04_seed_safety.mjs`, `docs/reviews/global-integration/evidence/g04/g04_seed.mjs`, `docs/reviews/global-integration/evidence/g05-remediation/g05_seed_safety.test.mjs` | `g05_seed_safety.test.mjs` (7/7 cases: valid Testing+Clean GUID, Dev, Prod, `StudyAIDb`, bad GUID, 404, non-loopback) + live `g04_seed.mjs` pre-mutation check | `evidence/g05-remediation/g05_node_negative_controls.log`, `evidence/g05-remediation/g05_seed.log` | **Ready for Closure** (pending Codex Final Review) |

## Independent closure assessment at 1dea32d6

All five findings remain **OPEN**; prior “Ready for Closure” entries are remediation author claims. F01: C02 query/proxy credential isolation; F02: C01 false assessment completion and SMTP message correlation; F03: non-401/403/404 4xx and broad pre-login console exemption; F04: `--no-build` binary/source provenance; F05: redirect and pre-verification login/session mutation. Exact closure criteria and evidence are in `G05_FINAL_CLOSURE_REPORT.md`.
