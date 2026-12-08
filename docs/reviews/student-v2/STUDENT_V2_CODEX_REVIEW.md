# Student V2 — SV05 Codex Final Closure Review

- **Target commit reviewed**: `258d862fc40657fab8c1392965641f6ecdff9cf0`
- **Scope**: SV05 findings and requested Student workflows only. No other role re-audit.
- **Decision**: **NOT ACCEPTED — required evidence/decision is incomplete**

## Evidence distinction

### Reviewed and reused from existing evidence

- SV05-01 explicit API status assertions, RBAC negative control, and learner access checks in the earlier API log.
- SV05-06 approved detail and draft/nonexistent/unauthenticated/cross-role cases in `evidence/course_detail_auth.json`.
- Assignment assign → submit → grade → score `9` in `evidence/assignment_graded.json`.
- Existing browser 14/14 run, limited to navigation, visible content, responsive layout, console/5xx, and notes-request smoke checks.

### Remediation executed by Codex for this closure

- `evidence/sv04_api_e2e.ps1`: removed the conditional skip for exam start. Any non-201 response now fails. It requires an attempt ID, finalizes, checks score null before result publication and populated afterward, and writes `exam_before_publish.json` / `exam_after_publish.json` with `examId` and `attemptId`.
- `evidence/sv04_browser_qa.mjs`: removed blanket console 401 suppression. A 401 response is classified as expected only before login on the exact `/api/v1/auth/refresh` path; all console errors remain visible and fail the zero-console-error assertion.
- Targeted integration tests: 9/9 pass on `StudyAIDb_Clean_95003111b3a643a08b2b99b464a13f09` under `Testing`; see the saved log/TRX in `STUDENT_V2_FINAL_EVIDENCE.md`.
- Re-runs of API/browser scripts on the current machine both exit `1` at fail-closed credential checks. No credentials were available; these are configuration failures, not passing E2E runs.

## Finding status

| Finding | Status | Closure assessment |
|---|---|---|
| SV05-01 | Reused / closed | Prior explicit HTTP status evidence and negative control retained. |
| SV05-02 | **OPEN** | The 9 targeted tests are partial. The required exam lifecycle was skipped in the old run and has not produced real attempt/result evidence. Several requested workflows lack tests/results. |
| SV05-03 | **OPEN** | 14/14 remains smoke/display QA. Business state transitions and persistence are not verified in browser evidence. |
| SV05-04 | Partially remediated | Script source is corrected, but authenticated rerun could not run without credentials. |
| SV05-05 | **OPEN** | Schema, historical rows, and legacy API were preserved. No owner approval to retain the API as a final product decision is evidenced. |
| SV05-06 | Reused / closed | Existing isolated authorized/unauthorized response evidence remains valid. |
| SV05-07 | Deferred | Six reported lint warnings remain non-blocking; not re-audited here. |

## Open requested workflows

- FIX01 exam `start → finalize → before/after publication score`; valid question fixture must be provisioned. Old `409` is not accepted as a pass.
- FIX02 complete proof for lesson progress and bookmark persistence; practice create/resume/submit/results; classroom join/member access; wallet top-up/ledger/purchase/entitlement/idempotency; profile update; support create/reply; AI ownership and entitlement.
- FIX03 state/data verification after browser actions for the remaining business workflows.
- FIX04 authenticated browser rerun with supplied test credentials to validate the corrected 401 behavior.
- FIX05 project-owner decision about continued legacy Notes API compatibility. No schema/data deletion was done.

No final acceptance document is issued. Do not mark the Student workflow set closed while these items remain open or unevidenced.
