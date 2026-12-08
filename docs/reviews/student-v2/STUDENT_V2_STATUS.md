# Student V2 — Status

- **Current Stage**: **SV05 Final Closure — NOT ACCEPTED**
- **Target commit**: `258d862fc40657fab8c1392965641f6ecdff9cf0`
- **Codex remediation commit**: `032b7a4c`
- **Latest closure commit**: `2028eafb4b80033097703d3eedf9b6e9ed05488b`
- **Final acceptance**: Not created; required workflows and production Notes migration gate remain unproven.

## Reused evidence reviewed

- SV05-01: prior explicit API status assertions and negative control in the original SV04 evidence.
- SV05-06: approved course detail `200`, draft/nonexistent `404`, unauthenticated `401`, and teacher `403` in `course_detail_auth.json`.
- Assignment workflow: prior assign → submit → grade → learner score (`9`) evidence in `assignment_graded.json`.
- Original 14/14 browser run is retained as smoke/navigation and display evidence only.

## Codex remediation performed

- Removed the exam-attempt skip branch. The API script now fails on any start status other than `201`, requires an attempt ID, finalizes, checks score visibility before/after publication, and writes paired JSON containing both IDs.
- Tightened browser 401 handling: no console 401 is silently discarded; only a pre-login response whose path is exactly `/api/v1/auth/refresh` is classified as the expected initial refresh. Other 401s are unexpected.
- Ran targeted integration coverage against `StudyAIDb_Clean_95003111b3a643a08b2b99b464a13f09` in `Testing`: 9 passed, 0 failed, 0 skipped. Detailed log and TRX are indexed in `STUDENT_V2_FINAL_EVIDENCE.md`.
- Re-ran the API and browser scripts after the security edits. Both failed closed with exit code `1` because this workspace has no E2E credentials. No external API, bank, or LLM service was called.
- Removed Student Notes source surface under the owner authorization: controller, CRUD service, entity/DbSet/configuration, DI registration, DTOs and Notes-only deletion condition; kept the legacy route redirect and independent bookmarks.
- Applied the Notes removal migration only on an isolated `StudyAIDb_Clean_{GUID}` fixture; current route discovery is 4/4 and API build is 0 errors. Migration SQL is limited to `user_study_notes`.

## Open acceptance items

- **FIX01 / SV05-02 — OPEN:** the real exam lifecycle did not run. Prior log shows `409` because assessment fixture `asmt-math12-sv` has no valid questions. No exam lifecycle JSON with real `examId` and `attemptId` exists.
- **FIX02 / SV05-02 — OPEN:** targeted tests cover a subset only. Profile update, wallet purchase/entitlement, standalone bookmark persistence, and AI ownership/entitlement have no corresponding passing evidence in this remediation run. No real LLM was invoked.
- **FIX03 / SV05-03 — OPEN:** current browser script remains display/navigation coverage. No state-verified learner business workflow run is available; current rerun lacked credentials.
- **FIX04 / SV05-04 — PARTIALLY REMEDIATED:** fallback credentials and broad 401 suppression are removed/narrowed in source. The rerun fail-closed due absent credentials, so authenticated browser QA for the changed rule is not evidenced.
- **FIX05 / SV05-05 — OPEN (production gate):** owner-authorized source removal and isolated migration checks are complete. Production backup/`RESTORE VERIFYONLY`, historical-row deletion and production migration were not run, so the acceptance condition is not met.
- **SV05-07 — DEFERRED:** six pre-existing lint warnings remain outside this closure run.

## Decision

**NOT ACCEPTED.** Do not create `STUDENT_V2_FINAL_ACCEPTANCE.md` and do not report SV05 closed while FIX01–FIX05 still lack the required evidence/decision. No production database was accessed or modified.
