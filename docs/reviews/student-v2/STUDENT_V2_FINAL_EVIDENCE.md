# Student V2 — Final Runtime & Database Verification Evidence

- **Branch**: `feature/content-manager-v3`
- **Baseline**: `8ba27362c7d8ed81eb0388d5b82c0c801d154fb7`
- **Isolated QA databases**: `StudyAIDb_Clean_aee3fe8c8bff4f4ab91b4e30391c3687` for TASK03 live HTTP (`Testing`); other isolated `StudyAIDb_Clean_{GUID}` databases are identified per targeted integration evidence. `DatabaseSafetyGuard` active.
- **Production Database**: `StudyAIDb` on `DESKTOP-CFII6FK\SQLEXPRESS` (used ONLY for controlled `20261208162226_RemoveStudentNotes` migration after full backup & `RESTORE VERIFYONLY`)

## 1. TASK 01–02 — Exam Lifecycle (`sv04_api_e2e.ps1`, exit code `0`)
- Fixed assessment fixture (`asmt-math12-sv` + published question `qst_119050e91a5544f9b0000a4b0c171c9d` composed via Content API).
- JSON evidence identifies exam `texam-5a95cbd0a477448fb3593e11ccea003e` and attempt `att_2c6c1f25616b48099118c3418156d3e4` in both snapshots. The older IDs previously written here were incorrect.
- **Before publication**: `scoreScaled: null`, `successStatus: "pending_release"`, `publishResults: false` -> [exam_before_publish.json](file:///d:/TN/docs/reviews/student-v2/evidence/exam_before_publish.json)
- **After publication**: `scoreScaled: 1`, `successStatus: "passed"`, `publishResults: true` (matching `examId` & `attemptId`) -> [exam_after_publish.json](file:///d:/TN/docs/reviews/student-v2/evidence/exam_after_publish.json)
- Run log: [sv04_api_e2e.log](file:///d:/TN/docs/reviews/student-v2/evidence/sv04_api_e2e.log)

## 2. TASK 03 — Remaining Open Workflows (corrected live HTTP run, exit code 0)
- **Bookmark persistence**: `POST /api/v1/me/bookmarks` -> `GET /api/v1/me/bookmarks?lessonId=les-math12-sv` verified (`200`).
- **Profile update & persistence**: `PUT /api/v1/auth/me` -> `GET /api/v1/auth/me` verified (`displayName: "QA Learner A Updated"`).
- **AI conversation ownership & entitlement**: `GET /api/v1/ai/conversations` (`200`), `POST` (`201`), Learner B IDOR `GET` -> `404`.
- **Corrected live run**: isolated `StudyAIDb_Clean_aee3fe8c8bff4f4ab91b4e30391c3687`, `Testing`, backend on `127.0.0.1:8137`; QA learners registered with random process-only credentials. TASK03 exit code `0`. Wallet top-up `POST /api/v1/payments/orders` returned `200` twice with the same order ID `pay_a0185077b23342d0bc2d7307f1f52091`; isolated DB check found exactly one matching `payment_orders` row. Bookmark and profile persistence passed. AI ownership denial returned `404` as the intentional negative test.
- **Wallet/Subscription**: controller confirms the actual top-up route is `POST /api/v1/payments/orders` with `Idempotency-Key` and `purpose=wallet_topup`. Script requires HTTP 200 twice and the same order ID. Historical 404 output is superseded and is not PASS evidence.
- **Isolated finance integration evidence**: existing `sv05_codex_targeted_tests.log` passed 9/9, including top-up confirmation/ledger, exact-once wallet credit, and subscription confirmation. `StudentWalletEntitlementIntegrationTests` passed 1/1 on `StudyAIDb_Clean_7f1c5b3a8d914876b8f4a0f5b8dbf1a2`: wallet purchase replay returns same purchase; exactly one debit/ledger entry, balance/total spent correct, active subscription; entitlement counts successful usage only and returns `remainingAiRequests = max(0, DailyAiRequestLimit - used)` (20 limit, 1 successful use, 19 remaining). No real bank or LLM API called.
- Artifacts: [task03_open_workflows.ps1](file:///d:/TN/docs/reviews/student-v2/evidence/task03_open_workflows.ps1), [task03_open_workflows.log](file:///d:/TN/docs/reviews/student-v2/evidence/task03_open_workflows.log), [task03_open_workflows.json](file:///d:/TN/docs/reviews/student-v2/evidence/task03_open_workflows.json), [task03_payment_order_db_check.log](file:///d:/TN/docs/reviews/student-v2/evidence/task03_payment_order_db_check.log), [StudentWalletEntitlementIntegrationTests.cs](file:///d:/TN/backend/tests/StudyAI.IntegrationTests/StudentWalletEntitlementIntegrationTests.cs), and `backend/tests/StudyAI.IntegrationTests/TestResults/student-v2-wallet-entitlement-accepted.trx` (1/1 passed).

## 3. TASK 04 — Authenticated Browser Smoke/Display QA (`sv04_browser_qa.mjs`, exit code `0`, **15/15 PASS**)
- Executed with isolated QA credentials via env vars (`qa-learner1@studyai.internal`).
- Scope: authenticated smoke/navigation and display checks, with limited course modal, graded assignment visibility, published exam visibility, and support-page checks. This is not full Student Business E2E coverage. Strict unauthorized response handling allowed exactly one pre-login `/api/v1/auth/refresh` 401; all other 401s fail. Also verified responsive `1440x900`/`768x1024`/`375x812`, 0 `/api/v1/me/notes` requests, 0 unexpected console errors, and 0 HTTP 5xx.
- Artifacts: [sv04_browser_qa.mjs](file:///d:/TN/docs/reviews/student-v2/evidence/sv04_browser_qa.mjs), [sv04_browser_qa.log](file:///d:/TN/docs/reviews/student-v2/evidence/sv04_browser_qa.log)

## 4. TASK 05 — Production Notes Migration (`20261208162226_RemoveStudentNotes`)
- **Backup**: `D:\TN\output\StudyAIDb_pre_RemoveStudentNotes_20261208.bak`
- **RESTORE VERIFYONLY**: **PASS**
- **Restored-DB Trial (`StudyAIDb_Clean_ab83ed22b524474ab86dc25cad83edae`)**: **PASS** (`user_study_notes_exists=0`, `users=138`, `lesson_progress=20`, `assessment_attempts=21`)
- **Production (`StudyAIDb`) Applied**: `20261208162226_RemoveStudentNotes` ONLY -> `user_study_notes` dropped (`exists=0`), `__EFMigrationsHistory` recorded (`1`), pre/post counts identical (`users=138`, `lesson_progress=20`, `assessment_attempts=21`).
- Verification log: [task05_production_migration.log](file:///d:/TN/docs/reviews/student-v2/evidence/task05_production_migration.log)
