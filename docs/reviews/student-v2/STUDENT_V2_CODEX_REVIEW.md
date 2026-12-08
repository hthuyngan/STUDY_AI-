# Student V2 — SV05 Codex Final Closure Review

- **Target commit reviewed**: `258d862fc40657fab8c1392965641f6ecdff9cf0`
- **Latest pushed closure commit**: `2028eafb4b80033097703d3eedf9b6e9ed05488b`
- **Scope**: SV05 findings and requested Student workflows only. No other role re-audit.
- **Decision**: **APPROVED WITH CONDITIONS** — required isolated HTTP evidence is complete; external bank/LLM and full business E2E remain out of scope.

## Evidence distinction

### Reviewed and reused from existing evidence

- SV05-01 explicit API status assertions, RBAC negative control, and learner access checks in the earlier API log.
- SV05-06 approved detail and draft/nonexistent/unauthenticated/cross-role cases in `evidence/course_detail_auth.json`.
- Assignment assign → submit → grade → score `9` in `evidence/assignment_graded.json`.
- Browser QA 15/15 run, limited to navigation, visible content, responsive layout, console/5xx, strict 401 handling, and notes-request smoke checks.

### Remediation executed by Codex for this closure

- `evidence/sv04_api_e2e.ps1`: removed the conditional skip for exam start. Any non-201 response now fails. It requires an attempt ID, finalizes, checks score null before result publication and populated afterward, and writes `exam_before_publish.json` / `exam_after_publish.json` with `examId` and `attemptId`.
- `evidence/sv04_browser_qa.mjs`: removed blanket console 401 suppression. A 401 response is classified as expected only before login on the exact `/api/v1/auth/refresh` path; all console errors remain visible and fail the zero-console-error assertion.
- Targeted integration tests: 9/9 pass on `StudyAIDb_Clean_95003111b3a643a08b2b99b464a13f09` under `Testing`; see the saved log/TRX in `STUDENT_V2_FINAL_EVIDENCE.md`.
- Corrected TASK03 live run exits `0` on `StudyAIDb_Clean_aee3fe8c8bff4f4ab91b4e30391c3687`; top-up `200/200`, same order ID, one isolated DB row; bookmark/profile persistence and AI ownership negative test pass.

## Finding status

| Finding | Status | Closure assessment |
|---|---|---|
| SV05-01 | Reused / closed | Prior explicit HTTP status evidence and negative control retained. |
| SV05-02 | **CLOSED WITH CONDITIONS** | Exam lifecycle JSON and corrected TASK03 HTTP evidence are present; broader business workflows remain covered by targeted tests only. |
| SV05-03 | **CLOSED WITH SCOPE LIMIT** | Browser QA is 15/15 smoke/navigation/display with strict 401 handling, not full Student Business E2E. |
| SV05-04 | **CLOSED** | Corrected authenticated TASK03 run completed with process-only random QA credentials. |
| SV05-05 | **CLOSED WITH CONDITIONS** | Production backup, RESTORE VERIFYONLY, migration and restored-DB verification are evidenced; migration was not rerun. |
| SV05-06 | Reused / closed | Existing isolated authorized/unauthorized response evidence remains valid. |
| SV05-07 | Deferred | Six reported lint warnings remain non-blocking; not re-audited here. |

## Remaining coverage limits

- Practice/resume/results, classroom membership and support reply workflows do not all have fresh TASK03 HTTP evidence in this closure. Existing targeted API/integration evidence is reused where indexed in `STUDENT_V2_FINAL_EVIDENCE.md`; this acceptance does not claim complete Student Business E2E coverage.
- Browser QA 15/15 covers smoke/navigation/display and strict 401 classification only.
- Real bank transfer settlement and real LLM calls were not tested.
- Six pre-existing lint warnings remain deferred.
- Production Notes migration evidence includes backup, `RESTORE VERIFYONLY`, application and restored-database verification. Migration was not rerun during this closure.

Final verdict and scope are recorded in `STUDENT_V2_FINAL_ACCEPTANCE.md`.
