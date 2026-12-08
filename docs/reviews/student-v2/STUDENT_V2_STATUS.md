# Student V2 — Status

- **Current Stage**: **Final acceptance completed**
- **Branch**: `feature/content-manager-v3`
- **Baseline**: `8ba27362c7d8ed81eb0388d5b82c0c801d154fb7`
- **TASK03 isolated QA database**: `StudyAIDb_Clean_aee3fe8c8bff4f4ab91b4e30391c3687` (`Testing`); targeted integration runs used separate isolated databases named in their evidence.
- **Production Database**: `StudyAIDb` (`20261208162226_RemoveStudentNotes` applied after backup + `RESTORE VERIFYONLY` + restored-DB trial)

## Closure Matrix (FIX01–FIX05)
- **FIX01 (Exam Lifecycle)**: **CLOSED** — `sv04_api_e2e.ps1` exit code `0`; `exam_before_publish.json` (`scoreScaled: null`) & `exam_after_publish.json` (`scoreScaled: 1`) with matching `examId` & `attemptId`.
- **FIX02 (Open Workflows)**: **CLOSED**. Corrected TASK03 exit code `0` on isolated QA DB: bookmark/profile persistence, plans, top-up `200/200` same order ID, one DB order row, AI ownership denial `404` negative test. Targeted wallet/ledger/idempotency/entitlement integrations remain PASS. No real bank/LLM API was called.
- **FIX03 & FIX04 (Authenticated Browser QA & Strict 401)**: **CLOSED WITH SCOPE LIMIT** — `sv04_browser_qa.mjs` **15/15 PASS** (exit code `0`) verifies authenticated smoke/navigation and display QA, not the full Student Business E2E. Only one pre-login `/api/v1/auth/refresh` 401 is allowed; 0 unexpected console/5xx errors.
- **FIX05 (Production Notes Migration)**: **CLOSED** — Evidence records full backup, `RESTORE VERIFYONLY` PASS, isolated restore trial PASS, and `20261208162226_RemoveStudentNotes` applied to `StudyAIDb` (`user_study_notes` dropped; `users=138`, `lesson_progress=20`, `assessment_attempts=21` preserved). Migration was not rerun.
- **SV05-07 (Lint Warnings)**: **DEFERRED** (6 pre-existing non-blocking warnings outside touched scope).
- **Coverage gaps/limits**: Browser QA 15/15 is smoke/navigation/display QA, not full Student Business E2E. Real bank and LLM integrations were not called. Six pre-existing lint warnings remain deferred.
- **Acceptance**: **APPROVED WITH CONDITIONS** — required isolated HTTP evidence is complete; external bank/LLM and broader business E2E remain outside this verification.
