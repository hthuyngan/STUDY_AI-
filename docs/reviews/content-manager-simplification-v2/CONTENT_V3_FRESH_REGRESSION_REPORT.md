# CONTENT V3 — FRESH REGRESSION REPORT

- **Build Environment (RF00):** Đã dừng 2 tiến trình `StudyAI.Api` giữ lock (PID 29288, 40372) và fresh build `backend/StudyAI.sln` đạt **0 Error(s)**.
- **Backend Unit Tests (`StudyAI.UnitTests`):** **407/407 PASS, 0 FAIL, 0 SKIPPED** (`output/rf07-unit/rf07_unit.trx`).
- **Full Integration Tests (`StudyAI.IntegrationTests` trên `StudyAIDb_Clean_{GUID}`):** **297/297 PASS, 0 FAIL, 0 SKIPPED** (`output/rf07-integration/rf07_integration.trx`, 3m 23s).
- **EF Core Pending Model Changes:** **PASS** (`No changes have been made to the model since the last migration.`).
- **Frontend:** `eslint` **0 errors, 8 warnings**; `tsc --noEmit` **PASS**; `vite build` **PASS**; `vitest` **19/19 PASS**.
