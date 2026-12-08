# Teacher V2 — Final R2 Acceptance

- **Reviewed commit:** `7fc5a8b421ec1efc6fc449e82926afc0696735d1`
- **Branch:** `feature/content-manager-v3`
- **Verdict:** **APPROVED** for closure of R2-CX-01 and R2-CX-02 only.

## R2-CX-01 — P1 — CLOSED

The learner response evidence is a before/after comparison for the same exam and attempt. Before publication, the attempt response contains `scoreScaled: null` and the exam has `publishResults: false`. After publication, the same attempt response contains `scoreScaled: 1` and the exam has `publishResults: true`. This confirms the score itself becomes visible to the learner, beyond a publication flag changing. See `evidence/r2_cx_01_before_publish.json`, `evidence/r2_cx_01_after_publish.json`, and `R2_FINAL_EVIDENCE.md`.

## R2-CX-02 — P2 — CLOSED

The local `a2_browser_qa_run.log` records 15/15 PASS, and the final evidence report records exit code 0. The inspected script retains its 15 assertions and failure exit behavior. Hardcoded credentials were removed in favor of required `TEACHER_QA_EMAIL` and `TEACHER_QA_PASSWORD` environment variables. The expected 401 exception is limited to the exact auth refresh request before login submission. `node --check` passed after these edits. The browser run was not repeated after these credential/filter-only script edits; no QA credential variables were available locally. The retained run log was inspected and contained no secret values. A specific `.gitignore` exception now tracks this log despite the general `*.log` rule.

## Scope

This approval closes only R2-CX-01 and R2-CX-02 based on the identified R2 evidence. It does not represent a new audit of other Teacher functionality. No full test suite was rerun and no production database, including `StudyAIDb`, was accessed.

Detailed closure notes are in `ROUND2_CODEX_REVIEW.md`; evidence inventory and run details are in `R2_FINAL_EVIDENCE.md`.
