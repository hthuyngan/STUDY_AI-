> **Cập nhật cuối G05 — 2026-12-09:** Kết quả dưới đây thay thế trạng thái chưa hoàn tất trong phần lịch sử phía sau. Source được xác minh: `fb01b2c1d50d244f2dfa6280f9c29a06500e9953`; đây là tự xác minh sau direct fix, không phải một independent review mới. Kết luận: **APPROVED WITH CONDITIONS — READY FOR G06** cho nghiệm thu đồ án; chưa sẵn sàng production.

### G05 cập nhật cuối

F01–F05 và các lỗi progress/visibility phát hiện trong closure đã được xử lý và kiểm thử trong phạm vi G05; không còn blocker P0/P1 đã xác định. Các điều kiện còn lại và giới hạn production nằm trong G05_FINAL_ACCEPTANCE.md. Các trạng thái cũ dưới đây được giữ làm lịch sử.

---

# Global Integration — Findings

- **G00-F01 (P2 — Uncommitted Content Manager Files)**: `backend/data/math12/validation_manifest.json` and 6 files in `docs/reviews/content-manager-simplification-v2/` have uncommitted local modifications. **Action**: Keep untouched; resolve in a dedicated housekeeping commit before G06.
- **G00-F02 (P2 — External AI / Bank / SMTP Unconfigured)**: Live AI providers, live VietQR bank settlement, and live external SMTP are `UNCONFIGURED` in local/Testing (`NOT VERIFIED` against live external services). In G03 and G04, mock/test-double integration (AI mock server, isolated DB Wallet/VietQR/Subscription, and local `TcpListener`/Node SMTP sink for Admin Support reply) all **PASSED**; `G03_EXTERNAL_SERVICES_CHECKLIST.md` documents required production owner configuration.
- **G00-F03 (P3 — Pre-existing ESLint Warnings)**: 6 non-blocking ESLint warnings remain in `AiManagement.tsx`, `MathEditor.tsx`, `StudentPracticePage.tsx`, `StudentWalletPage.tsx`, `studentShared.tsx`. **Action**: Deferred.
- **G00-F04 (P3 — Local Temp/Test Artifacts)**: `.playwright-cli/`, `output/`, `temp_mc00.*`, `TestResults/*.trx` exist untracked locally. **Action**: Keep excluded from git commits.
- **G02-F01 (P3 — `dotnet-ef` Local Runtime — RESOLVED in G03.06)**: Root cause identified: `DOTNET_ROOT` pointed to `C:\Users\nguyen\AppData\Local\dotnet` (.NET 8.0.33 only) while .NET 10.0.14/10.0.15 is installed in `C:\Program Files\dotnet`. Running `dotnet ef` (11.0.0) with `DOTNET_ROOT=C:\Program Files\dotnet` succeeded (`No changes have been made to the model since the last migration.`, ExitCode=0).
- **G03-F01 (P2 — Self-Service Forgot-Password Flow Not Implemented)**: `AuthController` implements `POST /api/v1/auth/change-password` and `AdminUsersController` implements `POST /api/v1/admin/users/{userId}/reset-password` (Admin-assisted reset with session revocation), but self-service `forgot-password` / reset-token endpoints are not implemented (`NOT IMPLEMENTED`).
- **G04-F01 (P3 — React DOM Nesting in `MathRenderer.tsx` — RESOLVED in G04.09)**: `MathRenderer` rendered `<div class="math-block">` inside `<p>` when `ContentMarkdownPreview` rendered block LaTeX (`$$...$$`). Replaced with `<span className="math-block" style={{ display: 'block' }}>`; verified `tsc`, `eslint`, `vite build`, and Playwright re-run with `0` console errors.

## G05 independent findings

G05-F01/F02 (P1) and G05-F03/F04/F05 (P2) were opened at baseline `d07bacdc` (`G05_FINAL_FINDINGS.md`, preserved for history) and remediated in G05 Remediation (`G05_REMEDIATION_REPORT.md`, `G05_FINDINGS_CLOSURE_MATRIX.md`, `G05_REGRESSION_REPORT.md`, `evidence/g05-remediation/`):
- **G05-F01**: `TestingAiMockIsolation.cs`, `Program.cs`, `AiProviderManagement.cs`, `g04_mock_services.mjs` hardened (Testing-only, HTTP/HTTPS loopback-only, redirects disabled & 3xx blocked, `qa-mock-*` credential isolation, fail-closed on missing/invalid config).
- **G05-F02**: `StudentLearnPage.tsx`, `g04_e2e_assertions.mjs`, `g04_business_e2e.mjs` fixed (UI bookmark/progress reload persistence, fixed E operator precedence + balance/ledger/entitlement assertions, per-run SMTP marker matching, Hybrid D UI score check, negative controls).
- **G05-F03**: `g04_harness_checks.mjs`, `g04_browser_routes_responsive.mjs` hardened (scoped 401 exemptions, strict exit code on unexpected errors, route-specific markers, negative controls).
- **G05-F04**: G03 TRX total clarified as `49 + 14 + 11 + 9 + 7 = 90` in `G03_AI_FINANCE_RUNTIME_REPORT.md`; EF pending model check re-verified with full command/stdout/stderr/DB/SHA in `g05_ef_pending_model_check.log`.
- **G05-F05**: Admin-only `GET /api/v1/admin/system/testing-runtime-verification` + `g04_seed_safety.mjs` enforce server-side `Testing` + `StudyAIDb_Clean_{GUID}` verification before any seeder mutation.

## G05 independent closure at 1dea32d6

**CHANGES REQUIRED:** G05-C01 (P1) lesson completion marks unattempted assessment completed; G05-C02 (P1) Testing mock isolation leaves URI credentials and proxy paths unguarded. G05-F01–F05 remain open; see `G05_FINAL_CLOSURE_REPORT.md` for evidence and closure criteria. No actual credential leak is asserted.
# G05 direct fix update at 38cd5955

C01/C02 and F01–F03/F05 remain open; F04 EF binary provenance has improved but runtime provenance is outstanding. See `G05_DIRECT_FIX_REPORT.md` for precise remaining conditions.
