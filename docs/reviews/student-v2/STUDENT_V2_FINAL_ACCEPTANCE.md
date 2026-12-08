# Student V2 — Final Acceptance

**Verdict: APPROVED WITH CONDITIONS**

Acceptance is based on the recorded evidence at target commit `ad19a9087549cdc406df300b4d14ffbf1609a516` and the closure changes listed below. The scope is Student V2; this is not a full-system or full Student Business E2E audit.

## Required criteria

- **Exam lifecycle — PASS.** `exam_before_publish.json` and `exam_after_publish.json` identify exam `texam-5a95cbd0a477448fb3593e11ccea003e` and attempt `att_2c6c1f25616b48099118c3418156d3e4`. Before publication the score is null and status is `pending_release`; afterward the score is `1`, status is `passed`, and `publishResults` is true.
- **TASK03 HTTP — PASS.** The corrected script exited `0` against isolated `StudyAIDb_Clean_aee3fe8c8bff4f4ab91b4e30391c3687` under `Testing`. Bookmark and profile changes persisted. `POST /api/v1/payments/orders` returned `200` for both same-key requests with the same order ID; the isolated database check found one order for that key. AI conversation listing/creation succeeded, and the other learner's `404` was the intentional ownership-denial check. No other 404 is counted as a pass.
- **Wallet/ledger/idempotency/purchase/entitlement — PASS.** Targeted integration evidence and its saved test results are referenced in `STUDENT_V2_FINAL_EVIDENCE.md`. These used isolated databases.
- **Browser QA — PASS WITH SCOPE LIMIT.** 15/15 checks passed with strict handling of 401 responses. This covers authenticated smoke, navigation, and display checks, not all business workflows.
- **Notes migration — VERIFIED FROM EXISTING EVIDENCE.** Production backup and `RESTORE VERIFYONLY`, restored-database trial, and migration verification are recorded in `evidence/task05_production_migration.log`. The migration was not rerun for this acceptance.

## Conditions and remaining limits

- Real bank settlement and real LLM calls were not tested.
- Browser 15/15 is smoke/navigation/display QA, not full Student Business E2E.
- Practice/resume/results, classroom membership, and support reply do not all have fresh TASK03 HTTP evidence. Existing targeted API/integration evidence is reused where indexed in `STUDENT_V2_FINAL_EVIDENCE.md`; this verdict does not claim complete business-flow coverage.
- Six pre-existing lint warnings remain deferred.

## Evidence files

- `STUDENT_V2_FINAL_EVIDENCE.md`
- `STUDENT_V2_CODEX_REVIEW.md`
- `STUDENT_V2_FINDINGS.md`
- `STUDENT_V2_STATUS.md`
- `evidence/task03_open_workflows.ps1`, `.log`, `.json`, and `task03_payment_order_db_check.log`
- `evidence/exam_before_publish.json`, `evidence/exam_after_publish.json`, and `evidence/task05_production_migration.log`
