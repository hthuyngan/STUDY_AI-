# Global Integration — Findings

- **G00-F01 (P2 — Uncommitted Content Manager Files)**: `backend/data/math12/validation_manifest.json` and 6 files in `docs/reviews/content-manager-simplification-v2/` have uncommitted local modifications. **Action**: Keep untouched; resolve in a dedicated housekeeping commit before G06.
- **G00-F02 (P2 — External AI / Bank / SMTP Unconfigured)**: AI providers, VietQR bank account, and SMTP (including Admin Support email reply returning `503` fail-closed in `Testing`) are `UNCONFIGURED` in local/Testing environment. **Action**: Verify in G03.
- **G00-F03 (P3 — Pre-existing ESLint Warnings)**: 6 non-blocking ESLint warnings remain in `AiManagement.tsx`, `MathEditor.tsx`, `StudentPracticePage.tsx`, `StudentWalletPage.tsx`, `studentShared.tsx`. **Action**: Deferred.
- **G00-F04 (P3 — Local Temp/Test Artifacts)**: `.playwright-cli/`, `output/`, `temp_mc00.*`, `TestResults/*.trx` exist untracked locally. **Action**: Keep excluded from git commits.
- **G02-F01 (P3 — `dotnet-ef` Local Runtime)**: `dotnet-ef` CLI fails locally due to missing `.NET 10.0.0` shared runtime in `AppData\Local\dotnet` (no EF model changes made in G01/G02). **Status**: NOT RUN (non-blocking).
