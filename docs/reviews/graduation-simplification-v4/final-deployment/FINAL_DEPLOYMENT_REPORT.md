# AITutor V4 — Final Deployment Report

- **Overall Deployment Status:** `DEPLOYED` (Website live on `StudyAIDb`; Demo simulation verified on isolated `StudyAIDb_Clean_{GUID}`; `LIVE NOT VERIFIED` for real-money payments)
- **Branch / Commit:** `feature/content-manager-v3` (baseline `b98d5970d1183bf6f3cf10c644253b201fb575b8`)
- **Active Database:** `StudyAIDb` on `DESKTOP-CFII6FK\SQLEXPRESS`
- **Live Website URLs:**
  - Frontend: `http://localhost:5173` (`http://127.0.0.1:5173`)
  - Backend: `http://localhost:8000` (`http://127.0.0.1:8000`)
- **Pre-Deployment Backup:** `C:\Program Files\Microsoft SQL Server\MSSQL17.SQLEXPRESS\MSSQL\Backup\StudyAIDb_v4_predeploy_20261210_141530.bak` (`RESTORE VERIFYONLY` valid)

## Summary by Stage
1. **D01 Pre-Deployment Check:** `PASS` — Git, SQL Server, `StudyAIDb`, and `DatabaseSafetyGuard` verified.
2. **D02 Backup & Baseline Counts:** `PASS` — `COPY_ONLY` backup verified; 17 table counts and wallet totals (`0`) recorded.
3. **D03 Final Rehearsal:** `PASS` — Restored to `StudyAIDb_Clean_6f40a058735f4a4cba2633ebe8a8c02f`, applied 4 V4 migrations, 0 model drift, `DBCC CHECKDB` & `CHECKCONSTRAINTS` passed, 100% data preserved.
4. **D04 Production Migration (`StudyAIDb`):** `DEPLOYED` / `PASS` — Applied `20261210040523_AddCourseEnrollmentHeldTuition`, `20261210041251_AddWalletWithdrawals`, `20261210063055_AddFinancialHardeningConstraints`, `20261210065038_AddTeacherCourseClassroomLink`; 0 model drift, `DBCC CHECKDB` & `CHECKCONSTRAINTS` passed, 100% row counts & balances preserved.
5. **D05 Website Startup:** `PASS` — Running in `Development` against `StudyAIDb` with `/api/v1/health` returning `200 OK`.
6. **D06 AI Runtime Verification:** `PASS` — `Google Gemini · gemini-3.5-flash-lite` responded to Student Toán 12 prompt (`tokensUsed: 830`) and decremented daily quota (`10/10` → `9/10`); Popup V2 verified.
7. **D07 Live Smoke Test:** `PARTIAL` — Admin (`PASS`), Content Manager (`PASS`), Student (`PASS`); Teacher (`PARTIAL` on `StudyAIDb` due to unknown password for existing test teacher account; full Teacher flow verified in `FIX-03` on isolated Clean DB).
8. **D08 Payment Status:** `LIVE NOT VERIFIED` — Demo endpoints strictly disabled on `StudyAIDb` (`mode: "live"`, `withdrawalsEnabled: false`, `livePayoutEnabled: false`, `liveTopUpConfirmation: false`).

## Remaining Blockers / Limitations
- **LIVE Payment Confirmation & Payout:** `LIVE NOT VERIFIED` — No real-money payment provider webhook/payout credentials are configured.
- **Teacher Login on `StudyAIDb`:** Password for existing seeded/test teacher accounts in `StudyAIDb` was not available for read-only smoke login (no accounts were modified on `StudyAIDb`).
