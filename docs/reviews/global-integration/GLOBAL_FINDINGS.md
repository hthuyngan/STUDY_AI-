# Global Integration — Findings (G00)

- **G00-F01 (P2 — Uncommitted Content Manager Files)**: `backend/data/math12/validation_manifest.json` and 6 files in `docs/reviews/content-manager-simplification-v2/` have uncommitted local modifications. **Action**: Keep untouched in G00; resolve in a dedicated housekeeping commit before G06.
- **G00-F02 (P2 — External AI / Bank / SMTP Unconfigured)**: AI providers, VietQR bank account, and SMTP password reset are `UNCONFIGURED` in local/Testing environment. **Action**: Verify in G03 (or mark `NOT VERIFIED` if external keys are not provided for graduation).
- **G00-F03 (P3 — Pre-existing ESLint Warnings)**: 6 non-blocking ESLint warnings remain in `AiManagement.tsx`, `MathEditor.tsx`, `StudentPracticePage.tsx`, `StudentWalletPage.tsx`, `studentShared.tsx`. **Action**: Deferred.
- **G00-F04 (P3 — Local Temp/Test Artifacts)**: `.playwright-cli/`, `output/`, `temp_mc00.*`, `TestResults/*.trx` exist untracked locally. **Action**: Keep excluded from git commits.
