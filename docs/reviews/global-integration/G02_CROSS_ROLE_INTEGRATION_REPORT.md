# G02 Cross-Role Integration Report

- **Timestamp**: 2026-12-09T09:02:00+07:00
- **Baseline**: `e16f26649e4cd16b6dc591f701cf419dc14c8235`
- **Branch**: `feature/content-manager-v3`
- **Isolated Test DB**: `StudyAIDb_Clean_be48c02500674d9b9c0a79c82ff6ab7d` (`Testing` environment, `DatabaseSafetyGuard` active)
- **Evidence**:
  - [g02_cross_role_e2e.ps1](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_cross_role_e2e.ps1)
  - [g02_cross_role_e2e.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_cross_role_e2e.log)
  - [g02_course_lifecycle.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_course_lifecycle.json)
  - [g02_assignment_lifecycle.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_assignment_lifecycle.json)
  - [g02_exam_before_publish.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_exam_before_publish.json)
  - [g02_db_integrity.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_db_integrity.log)

## Summary

- **G02.00 (QA Environment & Change Password)**: **PASS** — Isolated `StudyAIDb_Clean_{GUID}` created; temp user registered (`201`), password changed (`200`), old password rejected (`401`), new password accepted (`200`).
- **G02.01 (Content Manager -> Student)**: **PASS** — Draft lesson `les-math12-g02-draft` hidden from Student (`404`), published lesson `les-math12-g02` readable (`200`), lesson progress updated via `PUT /api/v1/me/lesson-progress/les-math12-g02` (`200`).
- **G02.02 (Content Manager -> Teacher)**: **PASS** — Teacher `GET /api/v1/teacher/workspace/assessment-sources` returned `200` with >= 1 eligible Math 12 assessment source.
- **G02.03 (Teacher -> Admin -> Student Course Lifecycle)**: **PASS** — Teacher A created draft course (`201`), Teacher B IDOR edit blocked (`403`), Teacher A submitted (`200`), Learner blocked from pending course (`404`), Admin approved (`200`), Learner read approved course detail (`200`).
- **G02.04 (Teacher -> Student Classroom & Ownership)**: **PASS** — Teacher A created classroom (`201`), enrolled Learner A (`201`), Teacher B IDOR blocked (`403`), Learner B IDOR blocked (`403`).
- **G02.05 (Assignment Lifecycle)**: **PASS** — Teacher A created assignment (`201`), Learner A submitted (`201`), Teacher A graded (`9.5`, `200`), Learner A read graded submission (`200`, `score = 9.5`).
- **G02.06 (Examination Lifecycle)**: **PARTIAL / FAIL** — Teacher A created exam (`201`), published exam (`200`), Learner A started attempt (`201`), finalized attempt (`200`), `before publish: scoreScaled is null` (`PASS`), Teacher A `publishResults` (`200`), but `after publish: scoreScaled is not null` **FAILED** because `asmt-math12-g02` had empty `questionOrder` in the attempt fixture.
- **G02.07–G02.08 (Analytics & Support)**: **NOT RUN** in `g02_cross_role_e2e.ps1` (script exited at G02.06 failure).
- **G02.09 (Database Integrity)**: **PASS** — `user_study_notes` does not exist (`0`); `lesson_progress` (`9`), `assignment_submissions` (`5`), `assessment_attempts` (`5`) persisted cleanly.
