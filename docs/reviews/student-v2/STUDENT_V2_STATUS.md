# Student V2 — Status

- **Current Stage**: **SV05 Final Runtime Verification & Production Notes Migration COMPLETE — Ready for Final Codex Acceptance**
- **Branch**: `feature/content-manager-v3`
- **Baseline**: `8ba27362c7d8ed81eb0388d5b82c0c801d154fb7`
- **Isolated QA Database**: `StudyAIDb_Clean_fb82739a88fc4a9e87cb3026cdf5e7e1` (`Testing`)
- **Production Database**: `StudyAIDb` (`20261208162226_RemoveStudentNotes` applied after backup + `RESTORE VERIFYONLY` + restored-DB trial)

## Closure Matrix (FIX01–FIX05)
- **FIX01 (Exam Lifecycle)**: **CLOSED** — `sv04_api_e2e.ps1` exit code `0`; `exam_before_publish.json` (`scoreScaled: null`) & `exam_after_publish.json` (`scoreScaled: 1`) with matching `examId` & `attemptId`.
- **FIX02 (Open Workflows)**: **CLOSED** — `task03_open_workflows.ps1` exit code `0` (Bookmark persistence, Profile update & persistence, AI conversation ownership/IDOR `404`, Subscription plans `200`; combined with `sv05_codex_targeted_tests.log` 9/9 PASS). Real external bank/LLM APIs: **NOT RUN**.
- **FIX03 & FIX04 (Authenticated Browser QA & Strict 401)**: **CLOSED** — `sv04_browser_qa.mjs` **15/15 PASS** (exit code `0`) using generated QA credentials, verifying only 1 pre-login `/api/v1/auth/refresh` 401 and 0 unexpected console/5xx errors.
- **FIX05 (Production Notes Migration)**: **CLOSED** — Full backup + `RESTORE VERIFYONLY` PASS + isolated restore trial PASS + `20261208162226_RemoveStudentNotes` applied to `StudyAIDb` (`user_study_notes` dropped; `users=138`, `lesson_progress=20`, `assessment_attempts=21` preserved).
- **SV05-07 (Lint Warnings)**: **DEFERRED** (6 pre-existing non-blocking warnings outside touched scope).
