# AITutor V4 — Final Acceptance Report

**Status Classification:**
- **Demo / Graduation Scope:** `APPROVED FOR DEMO`
- **LIVE Payment Confirmation & Payout:** `LIVE NOT VERIFIED` (disabled by design; no LIVE payment provider credentials/webhook contract configured)
- **Branch:** `feature/content-manager-v3`

## 1. Completed Backlog & Remediation Findings

| Item | Scope | Outcome |
|---|---|---|
| V4-F01–F07 | Financial foundation, Demo top-up/VietQR, VIP entitlement, course enrollment, settlement/refund, Demo withdrawal, role UIs | Completed & hardened (`CK_wallet_transactions_Type_Allowed`, `IX_wallet_withdrawals_ProviderReference`, `ReloadIfPersistedAsync`, local tracker lookup, Teacher `Ví của tôi` tab, Admin read-only views). |
| FIX-01 | Course–Classroom linkage & access (`TeacherCourse.ClassroomId`, `TeacherCoursesService`, `CourseFinanceService`, `TeacherCoursesPage.tsx`) | Completed: `ClassroomId` FK on `teacher_courses` via migration `20261210065038_AddTeacherCourseClassroomLink`; `EnrollAsync` atomically grants `ClassroomStudent` membership; `CancelCourseAsync` revokes `ClassroomStudent` membership while preserving `CourseEnrollment` history; `TeacherCoursesPage` uses `/api/v1/classrooms` so teachers can link active classrooms. |
| FIX-02 | Financial integration coverage (`FinancialLifecycleIntegrationTests.cs`) | Completed: 9/9 SQL integration tests passed on `StudyAIDb_Clean_42629fc268054af68f8bb788764fea45`, covering exact balance deltas, Teacher top-up, Student withdrawal, succeeded/repeat-failed/unknown payouts, VIP entitlement, concurrent enrollment/settlement/cancellation, linked classroom/assignments/exams/materials access & revocation, and held-tuition/ledger reconciliation. |
| FIX-03 | Full 4-role Cross-Role Browser UAT & 1440/768/375 QA | Passed on isolated `StudyAIDb_Clean_{GUID}` (`http://127.0.0.1:5173` -> `http://127.0.0.1:8000`): Admin user creation & read-only finance (`discrepancies: []`), Content Manager self-publish controls, Teacher classroom/linked-course/settlement/withdrawal (`50.000 ₫` → `30.000 ₫`), Student Demo top-up (`200.000 ₫`) → `Plus` VIP (`-49.000 ₫`) → linked course enrollment (`-50.000 ₫`) → automatic classroom access (`Lớp Toán 12 UAT`) → withdrawal (`unknown` `-20.000 ₫`) → safe AI unavailable handling; 0 horizontal overflow at 1440/768/375. |
| FIX-04 | Historical backup upgrade & rollback rehearsal | Passed on `StudyAIDb_Clean_b14d25d5c0204b679e640b7d57465541` restored from `StudyAIDb_remediation_20261209_215359.bak`: BEFORE/AFTER row counts preserved (`users=149, wallets=5, courses=10`), all 4 V4 migrations applied (`UPGRADE_EXIT=0`), `DBCC CHECKDB` & `DBCC CHECKCONSTRAINTS` exited `0`, and rollback/re-apply succeeded cleanly. |
| FIX-05 | Demo isolation & startup script | Verified `DatabaseSafetyGuard` blocks `StudyAIDb` across all Demo endpoints; created [start-demo.ps1](file:///d:/TN/scripts/start-demo.ps1) enforcing `StudyAIDb_Clean_<32-hex-GUID>` with API `/api/v1/health` and Frontend health checks. |

## 2. Verification Evidence

- **EF Model Drift:** `dotnet ef migrations has-pending-model-changes --project backend/src/StudyAI.Api/StudyAI.Api.csproj --no-build` → `No changes have been made to the model since the last migration.` (Exit 0)
- **Upgrade & Rollback Rehearsal (`StudyAIDb_Clean_b14d25d5c0204b679e640b7d57465541`):** `RESTORE_EXIT=0`, `UPGRADE_EXIT=0`, `DBCC_EXIT=0`, `ROLLBACK_EXIT=0`, `REAPPLY_EXIT=0`.
- **Backend Unit Tests:** `dotnet test backend/tests/StudyAI.UnitTests/StudyAI.UnitTests.csproj --no-build --filter "FullyQualifiedName~TestingAiMockIsolationTests|FullyQualifiedName~Financial|FullyQualifiedName~Teacher"` → **67 passed, 0 failed** (note: `GeminiLiveVerificationTests` requires an external local proxy on `127.0.0.1:49534` and is not part of offline Demo scope).
- **Financial & Admin SQL Integration Tests (`StudyAIDb_Clean_42629fc268054af68f8bb788764fea45`):** `9 passed, 0 failed, 0 skipped`.
- **Frontend:** `npm run typecheck` (Exit 0), `npm run lint` (0 errors, 5 pre-existing warnings), `npm run test -- --run` (**19 passed, 0 failed**), `npm run build` (Exit 0).

## 3. Database Safety & Demo Startup

- `StudyAIDb` was **never** modified by tests, migrations, fixtures, or Demo UAT.
- Run isolated Demo with:
  ```powershell
  .\scripts\start-demo.ps1
  ```
