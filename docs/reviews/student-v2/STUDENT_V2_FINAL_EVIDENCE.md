# Student V2 — Final Runtime & Database Verification Evidence

- **Branch**: `feature/content-manager-v3`
- **Baseline**: `8ba27362c7d8ed81eb0388d5b82c0c801d154fb7`
- **Isolated QA Database**: `StudyAIDb_Clean_fb82739a88fc4a9e87cb3026cdf5e7e1` (`Testing`, `DatabaseSafetyGuard` active)
- **Production Database**: `StudyAIDb` on `DESKTOP-CFII6FK\SQLEXPRESS` (used ONLY for controlled `20261208162226_RemoveStudentNotes` migration after full backup & `RESTORE VERIFYONLY`)

## 1. TASK 01–02 — Exam Lifecycle (`sv04_api_e2e.ps1`, exit code `0`)
- Fixed assessment fixture (`asmt-math12-sv` + published question `qst_119050e91a5544f9b0000a4b0c171c9d` composed via Content API).
- Teacher created & published exam (`texam-4b77b9b36af44a12b0b7c562f05a098b`); Learner A started (`201`, `att_40c6f3b420574172894daa48f7c90799`) and finalized (`200`).
- **Before publication**: `scoreScaled: null`, `successStatus: "pending_release"`, `publishResults: false` -> [exam_before_publish.json](file:///d:/TN/docs/reviews/student-v2/evidence/exam_before_publish.json)
- **After publication**: `scoreScaled: 1`, `successStatus: "passed"`, `publishResults: true` (matching `examId` & `attemptId`) -> [exam_after_publish.json](file:///d:/TN/docs/reviews/student-v2/evidence/exam_after_publish.json)
- Run log: [sv04_api_e2e.log](file:///d:/TN/docs/reviews/student-v2/evidence/sv04_api_e2e.log)

## 2. TASK 03 — Remaining Open Workflows (`task03_open_workflows.ps1`, exit code `0`)
- **Bookmark persistence**: `POST /api/v1/me/bookmarks` -> `GET /api/v1/me/bookmarks?lessonId=les-math12-sv` verified (`200`).
- **Profile update & persistence**: `PUT /api/v1/auth/me` -> `GET /api/v1/auth/me` verified (`displayName: "QA Learner A Updated"`).
- **AI conversation ownership & entitlement**: `GET /api/v1/ai/conversations` (`200`), `POST` (`201`), Learner B IDOR `GET` -> `404`.
- **Wallet/Subscription**: `GET /api/v1/subscriptions/plans` (`3` plans, `200`). (Checkout/top-up idempotency already verified in `sv05_codex_targeted_tests.log` 9/9 PASS; real bank/LLM external APIs **NOT RUN**).
- Artifacts: [task03_open_workflows.ps1](file:///d:/TN/docs/reviews/student-v2/evidence/task03_open_workflows.ps1), [task03_open_workflows.log](file:///d:/TN/docs/reviews/student-v2/evidence/task03_open_workflows.log), [task03_open_workflows.json](file:///d:/TN/docs/reviews/student-v2/evidence/task03_open_workflows.json)

## 3. TASK 04 — Authenticated Browser QA (`sv04_browser_qa.mjs`, exit code `0`, **15/15 PASS**)
- Executed with isolated QA credentials via env vars (`qa-learner1@studyai.internal`).
- Verified: Login, 11-item sidebar, no `Ghi chú`, `/student/notes` redirect, approved course detail modal, graded assignment, published exam, support page, responsive `1440x900`/`768x1024`/`375x812`, `0` `/api/v1/me/notes` requests, ONLY 1 expected pre-login `/api/v1/auth/refresh` 401, `0` unexpected console errors, `0` HTTP 5xx.
- Artifacts: [sv04_browser_qa.mjs](file:///d:/TN/docs/reviews/student-v2/evidence/sv04_browser_qa.mjs), [sv04_browser_qa.log](file:///d:/TN/docs/reviews/student-v2/evidence/sv04_browser_qa.log)

## 4. TASK 05 — Production Notes Migration (`20261208162226_RemoveStudentNotes`)
- **Backup**: `D:\TN\output\StudyAIDb_pre_RemoveStudentNotes_20261208.bak`
- **RESTORE VERIFYONLY**: **PASS**
- **Restored-DB Trial (`StudyAIDb_Clean_ab83ed22b524474ab86dc25cad83edae`)**: **PASS** (`user_study_notes_exists=0`, `users=138`, `lesson_progress=20`, `assessment_attempts=21`)
- **Production (`StudyAIDb`) Applied**: `20261208162226_RemoveStudentNotes` ONLY -> `user_study_notes` dropped (`exists=0`), `__EFMigrationsHistory` recorded (`1`), pre/post counts identical (`users=138`, `lesson_progress=20`, `assessment_attempts=21`).
- Verification log: [task05_production_migration.log](file:///d:/TN/docs/reviews/student-v2/evidence/task05_production_migration.log)
