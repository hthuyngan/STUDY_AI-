# Teacher V2 — R2 Final Evidence (R2-CX-01 & R2-CX-02)

- **Branch**: `feature/content-manager-v3`
- **Baseline**: `0709d225`
- **Isolated Database**: `StudyAIDb_Clean_f528a927668d48f199ce39ec493c5b0d` (`Testing` environment; `StudyAIDb` untouched)

## 1. R2-CX-01 — Exam Lifecycle Student Result Visibility
- **Exam ID**: `texam-a0bba6e67c0a479c8bae3fa1e56455cb` (`Kiem tra 15p Ham so`, `sourceAssessmentId=asmt-math12-qa`)
- **Attempt ID**: `att_011cb5575a6748f8bc6d639ae46c8676`
- **Before publication (`publishResults: false`)**:
  - Student `GET /api/v1/learner/classroom-exams` -> `publishResults: false`
  - Student `GET /api/v1/me/assessment-attempts/att_011cb5575a6748f8bc6d639ae46c8676` -> `scoreScaled: null` (hidden)
  - Evidence: [r2_cx_01_before_publish.json](file:///d:/TN/docs/reviews/teacher-v2/evidence/r2_cx_01_before_publish.json)
- **After publication (`publishResults: true`)**:
  - Teacher `PATCH /api/v1/teacher/workspace/exams/texam-a0bba6e67c0a479c8bae3fa1e56455cb/status` (`{"status":"published","publishResults":true}`)
  - Student `GET /api/v1/learner/classroom-exams` -> `publishResults: true`
  - Student `GET /api/v1/me/assessment-attempts/att_011cb5575a6748f8bc6d639ae46c8676` -> `scoreScaled: 1` (visible)
  - Evidence: [r2_cx_01_after_publish.json](file:///d:/TN/docs/reviews/teacher-v2/evidence/r2_cx_01_after_publish.json)
  - JSON comparison: same attempt ID and assessment ID; `attempt.scoreScaled` changed from `null` to `1`, with completion preserved and result released.

## 2. R2-CX-02 — Playwright Browser QA Evidence
- **Recorded command**: `node "docs/reviews/teacher-v2/evidence/a2_browser_qa.mjs"`
- **Recorded exit code**: `0` (**15/15 PASS**; preserved run predates the credential and 401-filter cleanup below)
- **Current script credentials**: required from `TEACHER_QA_EMAIL` and `TEACHER_QA_PASSWORD`; no login credentials are stored in the current script.
- **Script**: [a2_browser_qa.mjs](file:///d:/TN/docs/reviews/teacher-v2/evidence/a2_browser_qa.mjs)
- **Run Log**: [a2_browser_qa_run.log](file:///d:/TN/docs/reviews/teacher-v2/evidence/a2_browser_qa_run.log)
- **Log handling**: the workspace-wide `*.log` ignore rule initially hid the evidence log; a specific negation now allows this file to be tracked. The inspected log records only the 15 PASS lines and summary; no credentials or token material were present.
- **Assertion review**: the script retains all 15 result checks and fails with exit code 1 when any recorded check fails. The refresh 401 exception is restricted to an observed 401 response from the exact `/api/v1/auth/refresh` URL before login submission; other 401 console errors remain failures.
