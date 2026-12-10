# AITutor V4 — Final Acceptance Report

**Status Classification:**
- **Demo / Graduation Scope:** `APPROVED FOR DEMO`
- **LIVE Payment Confirmation & Payout:** `LIVE NOT VERIFIED` (disabled by design; no LIVE payment provider credentials/webhook contract configured)
- **Branch:** `feature/content-manager-v3`

## 1. Completed Backlog Summary

| Task | Scope | Outcome |
|---|---|---|
| V4-F01 | Financial foundation hardening (`StudyAIDbContext`, `FinancialService`, `CourseFinanceService`, `FinancialEntities`) | Completed: added `CK_wallet_transactions_Type_Allowed`, unique filtered `IX_wallet_withdrawals_ProviderReference`, local change-tracker lookup for multi-enrollment settlement without prior wallet, and `ReloadIfPersistedAsync` guard. |
| V4-F02 | Demo top-up & VietQR boundary (`PaymentsController`, `PaymentProviderAdapters`, `FinancialService`) | Completed: separated QR instruction from confirmation, added `EvaluateExpiry` to `ConfirmDemoTopUpAsync`, reconciled `IsDemoEnvironment`/`IsDemoDatabase` to permit `Demo` (`StudyAIDb_Demo`) and `Testing` (`StudyAIDb_Clean_{GUID}`) while failing closed on `StudyAIDb`. |
| V4-F03 | VIP entitlement (`BuyWithWalletAsync`, `StudentSubscriptionPage.tsx`) | Verified: atomic wallet debit + `SubscriptionPurchase` + `UserSubscription` + `WalletTransaction` + idempotency. |
| V4-F04 | Paid course enrollment (`CourseFinanceService.EnrollAsync`, `StudentCoursesPage.tsx`) | Verified & hardened: atomic debit, tuition/teacher snapshot, duplicate/self/unpublished/insufficient checks, wallet balance display & dialog state reset in FE. |
| V4-F05 | Settlement & refund (`CourseFinanceService.CompleteCourseAsync`, `CancelCourseAsync`) | Verified: owner-only completion/cancellation, one-time teacher credit (no commission), one-time student refund, post-settlement cancel conflict (409). |
| V4-F06 | Withdrawal (`RequestDemoWithdrawalAsync`, `ResolveDemoWithdrawalAsync`, `PaymentsController`) | Verified: Demo-only hold, failed refund once, unknown stays held, cross-user 404, LIVE returns 503/404. |
| V4-F07 | Financial UI across roles (`StudentWalletPage`, `StudentCoursesPage`, `StudentSubscriptionPage`, `TeacherShell`, `TeacherCoursesPage`, `PaymentsManagement`, `AdminWalletsPanel`) | Completed: added Teacher `Ví của tôi` tab reusing shared wallet in `TeacherShell.tsx`, fixed `StudentCoursesPage` dialog state & balance display, fixed empty `demoQrDataUrl` `<img>` warning in `StudentWalletPage.tsx`, verified Admin read-only views. |
| V4-C01 | Legacy content governance parity | Verified: `ContentChaptersService` & `ContentLessonsService` allow direct publish without mandatory second-reviewer block while preserving validation, VNHSGE copyright check, RowVersion, revision snapshots, and staff audit. |
| V4-T01 | Teacher exam immediate open & result publication choice | Verified: `TeacherAssignmentsPage` creates & opens exam immediately with `publishResults` option; `TeacherExamResultsService` ownership & result visibility unit-tested in `TeacherExamWorkflowTests.cs`. |
| V4-A01 | AI runtime status | Verified: `AiTutorService` reports configured provider readiness safely without secret leakage. |
| V4-Q01 | Migration rehearsal & DBCC | Passed on isolated `StudyAIDb_Clean_0ad82d5e5afd41009afb88682ad4d288`: 0 pending model changes, full migration chain including `20261210063055_AddFinancialHardeningConstraints`, `DBCC CHECKDB` & `DBCC CHECKCONSTRAINTS` exit 0. |
| V4-Q02 | Financial regression & SQL integration | Passed 9/9 tests on isolated `StudyAIDb_Clean_08af14e562344362aa8cec87e9499e96` (`FinancialLifecycleIntegrationTests`, `FinancialConcurrencyIntegrationTests`, `FinancialSchemaIntegrationTests`, `AdminPaymentsIntegrationTests`, `StudentWalletEntitlementIntegrationTests`). |
| V4-Q03 | Browser QA & Cross-role Demo UAT | Passed on isolated `StudyAIDb_Clean_c0b49d44743b4842b56b81ce00e64030` (`http://127.0.0.1:5173` -> `http://127.0.0.1:8000`) across `1440x900`, `768x1024`, `375x812`: 0 horizontal overflow, 0 API errors, Student Demo top-up/VIP & Admin read-only verified. |

## 2. Verification Evidence (Commands & Results)

- **EF Model Drift Check:**
  `$env:DOTNET_ROOT="C:\Program Files\dotnet"; dotnet ef migrations has-pending-model-changes --project backend/src/StudyAI.Api/StudyAI.Api.csproj --no-build` -> `No changes have been made to the model since the last migration.` (Exit 0)
- **Migration Rehearsal & DBCC (Isolated Clean DB `StudyAIDb_Clean_0ad82d5e5afd41009afb88682ad4d288`):**
  - `dotnet ef database update` -> Exit 0
  - `DBCC CHECKDB` & `DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS` -> Exit 0
- **Backend Unit Tests:**
  `dotnet test backend/tests/StudyAI.UnitTests/StudyAI.UnitTests.csproj` -> **459 passed, 0 failed, 0 skipped**
- **Financial & Admin SQL Integration Tests (Isolated Clean DB `StudyAIDb_Clean_08af14e562344362aa8cec87e9499e96`):**
  `dotnet test backend/tests/StudyAI.IntegrationTests/StudyAI.IntegrationTests.csproj --filter "FullyQualifiedName~Financial|FullyQualifiedName~AdminPayments|FullyQualifiedName~StudentWalletEntitlement"` -> **9 passed, 0 failed, 0 skipped**
- **Frontend Verification:**
  - `npm run typecheck` -> Exit 0
  - `npm run lint` -> Exit 0 (0 errors, 5 pre-existing warnings)
  - `npm run test -- --run` -> **19 passed, 0 failed** (2 test files)
  - `npm run build` -> Exit 0
- **Browser QA & Demo UAT (`StudyAIDb_Clean_c0b49d44743b4842b56b81ce00e64030`):**
  - Verified Student Demo top-up (200,000 VND) -> simulated confirmation -> ledger entry & balance update -> VIP plans page.
  - Verified Admin read-only finance tabs (`Tổng quan`, `Giao dịch`, `Ví người dùng`, `Nạp VietQR`) with reconciliation `discrepancies: []`.
  - Viewports `1440x900`, `768x1024`, `375x812` checked with 0 horizontal overflow.

## 3. Database Safety & Demo Configuration

- `StudyAIDb` was **never** targeted by automated tests, migrations, fixtures, or Demo UAT.
- Demo startup requires `ASPNETCORE_ENVIRONMENT=Demo` (targeting `StudyAIDb_Demo`) or `ASPNETCORE_ENVIRONMENT=Testing` (targeting `StudyAIDb_Clean_{GUID}`) with `DatabaseSafetyGuard` active.
- **Demo Startup Script (Isolated Testing/Demo):**
  ```powershell
  $guid = [guid]::NewGuid().ToString("N")
  $env:ASPNETCORE_ENVIRONMENT="Testing"
  $env:ASPNETCORE_URLS="http://127.0.0.1:8000"
  $env:ConnectionStrings__DefaultConnection="Server=.\SQLEXPRESS;Database=StudyAIDb_Clean_$guid;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=true"
  $env:Database__MigrateOnStartup="true"
  $env:BootstrapTestAccounts="true"
  dotnet run --project backend/src/StudyAI.Api/StudyAI.Api.csproj --no-launch-profile
  ```
- **Demo Presentation Script:**
  1. Log in as Student (`learner@studyai.internal`), open **Gói học tập và ví -> Ví**, create a simulated top-up order, confirm simulated payment, and verify balance + ledger.
  2. Switch to **Gói học tập** to purchase a VIP plan or **Khóa học giáo viên** to enroll in a published course.
  3. Log in as Teacher, open **Khóa học của tôi** to view held tuition and complete/cancel course, and **Ví của tôi** to view settled balance and Demo withdrawal.
  4. Log in as Admin (`admin@studyai.internal`), open **Tài chính** to inspect read-only orders, wallets, and reconciliation (`discrepancies: []`).
