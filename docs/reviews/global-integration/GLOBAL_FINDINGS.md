# Global Integration — Findings

- **G00-F01 (P2 — Uncommitted Content Manager Files)**: `backend/data/math12/validation_manifest.json` and 6 files in `docs/reviews/content-manager-simplification-v2/` have uncommitted local modifications. **Action**: Keep untouched; resolve in a dedicated housekeeping commit before G06.
- **G00-F02 (P2 — External AI / Bank / SMTP Unconfigured)**: Live AI providers, live VietQR bank settlement, and live external SMTP are `UNCONFIGURED` in local/Testing (`NOT VERIFIED` against live external services). In G03 and G04, mock/test-double integration (AI mock server, isolated DB Wallet/VietQR/Subscription, and local `TcpListener`/Node SMTP sink for Admin Support reply) all **PASSED**; `G03_EXTERNAL_SERVICES_CHECKLIST.md` documents required production owner configuration.
- **G00-F03 (P3 — Pre-existing ESLint Warnings)**: 6 non-blocking ESLint warnings remain in `AiManagement.tsx`, `MathEditor.tsx`, `StudentPracticePage.tsx`, `StudentWalletPage.tsx`, `studentShared.tsx`. **Action**: Deferred.
- **G00-F04 (P3 — Local Temp/Test Artifacts)**: `.playwright-cli/`, `output/`, `temp_mc00.*`, `TestResults/*.trx` exist untracked locally. **Action**: Keep excluded from git commits.
- **G02-F01 (P3 — `dotnet-ef` Local Runtime — RESOLVED in G03.06)**: Root cause identified: `DOTNET_ROOT` pointed to `C:\Users\nguyen\AppData\Local\dotnet` (.NET 8.0.33 only) while .NET 10.0.14/10.0.15 is installed in `C:\Program Files\dotnet`. Running `dotnet ef` (11.0.0) with `DOTNET_ROOT=C:\Program Files\dotnet` succeeded (`No changes have been made to the model since the last migration.`, ExitCode=0).
- **G03-F01 (P2 — Self-Service Forgot-Password Flow Not Implemented)**: `AuthController` implements `POST /api/v1/auth/change-password` and `AdminUsersController` implements `POST /api/v1/admin/users/{userId}/reset-password` (Admin-assisted reset with session revocation), but self-service `forgot-password` / reset-token endpoints are not implemented (`NOT IMPLEMENTED`).
- **G04-F01 (P3 — React DOM Nesting in `MathRenderer.tsx` — RESOLVED in G04.09)**: `MathRenderer` rendered `<div class="math-block">` inside `<p>` when `ContentMarkdownPreview` rendered block LaTeX (`$$...$$`). Replaced with `<span className="math-block" style={{ display: 'block' }}>`; verified `tsc`, `eslint`, `vite build`, and Playwright re-run with `0` console errors.

## G05 independent findings

G05-F01/F02 P1; G05-F03/F04/F05 P2 đang mở. Chi tiết, bằng chứng và điều kiện đóng: G05_FINAL_FINDINGS.md. G03 TRX tổng 90, không phải 91; G04 hybrid có assertion chưa đủ.
