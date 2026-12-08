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

## 2. R2-CX-02 — Playwright Browser QA Evidence
- **Command**: `node "docs/reviews/teacher-v2/evidence/a2_browser_qa.mjs"`
- **Exit Code**: `0` (**15/15 PASS**)
- **Script**: [a2_browser_qa.mjs](file:///d:/TN/docs/reviews/teacher-v2/evidence/a2_browser_qa.mjs)
- **Run Log**: [a2_browser_qa_run.log](file:///d:/TN/docs/reviews/teacher-v2/evidence/a2_browser_qa_run.log)
