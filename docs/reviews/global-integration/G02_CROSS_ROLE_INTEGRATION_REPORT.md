# G02 Cross-Role Integration Report (Remediation Closed)

- **Timestamp**: 2026-12-09T09:24:00+07:00
- **Baseline**: `9678def9` (remediated from `e16f2664`)
- **Branch**: `feature/content-manager-v3`
- **Isolated Test DBs**:
  - `StudyAIDb_Clean_be48c02500674d9b9c0a79c82ff6ab7d` (Initial G02.00–G02.05)
  - `StudyAIDb_Clean_0d3ba910d928469db23c8bf2da9e4209` (G02 Remediation RM01–RM03)
  - `StudyAIDb_Clean_{GUID}` (`AuthIntegrationTests` RM04)
- **Evidence**:
  - [g02_cross_role_e2e.ps1](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_cross_role_e2e.ps1)
  - [g02_remediation_e2e.ps1](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_remediation_e2e.ps1) & [g02_remediation_e2e.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_remediation_e2e.log) (exit code `0`)
  - [g02_course_lifecycle.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_course_lifecycle.json)
  - [g02_assignment_lifecycle.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_assignment_lifecycle.json)
  - [g02_exam_before_publish.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_exam_before_publish.json) & [g02_exam_after_publish.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_exam_after_publish.json)
  - [g02_analytics_summary.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_analytics_summary.json)
  - [g02_support_lifecycle.json](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_support_lifecycle.json)
  - [g02_db_integrity.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_db_integrity.log)
  - [g02_auth_closure.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_auth_closure.log) & [g02_auth_closure.trx](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_auth_closure.trx)

## Remediation Summary (RM01–RM04)

- **RM01 — Examination Lifecycle (G02.06)**: **PASS**
  - **Root cause of prior `questionOrder` empty**: The initial `asmt-math12-g02` seed fixture lacked a published, linked question in `ContentAssessmentQuestions`. No backend bug was found.
  - **Fix & Verification**: Created Math 12 Catalog, Chapter, Topic, Lesson, Question, and Assessment via Content API with 4-eyes independent review (`submit-review` → `approve` → `publish`) and verified `GET /api/v1/content/assessments/{id}/readiness` (`isReady: true`).
  - Verified Student attempt start (`201`), finalize with real answer `["2x"]` (`200`), before-publish state (`completionStatus: "completed"`, `successStatus: "pending_release"`, `scoreRaw: null`, `scoreScaled: null`, `publishResults: false`), Teacher `publishResults: true` (`200`), and after-publish state (`successStatus: "passed"`, `scoreRaw: 1`, `scoreMax: 1`, `scoreScaled: 1`, `responses[qId].isCorrect: true`, `publishResults: true`) with matching `examId` and `attemptId` in `g02_exam_before_publish.json` and `g02_exam_after_publish.json`. Teacher B (`403`) and Learner B (`404`) IDOR verified.
- **RM02 — Learning Analytics (G02.07)**: **PASS**
  - Executed lesson progress (`200`), practice session create/submit (`200`), assignment create/submit/grade `9.5` (`200`), and exam (`1/1`) on the same isolated DB.
  - Cross-checked `GET /api/v1/practice/dashboard-stats` (`200`), `GET /api/v1/teacher/classrooms` (`200`, `studentCount: 1`, `averageMasteryPercent: 97.5`), and `GET /api/v1/admin/dashboard?range=7d` (`200`).
  - Confirmed `learning_events` is only written by `RevisionPlannerService`, `SpacedRepetitionService`, `StudentEventsService`, `StudentProfileService`, and `TeacherManagementService` (not directly by `PUT /lesson-progress` or assignments); in the remediation DB `learning_events_count = 6`.
- **RM03 — Cross-role Support (G02.08)**: **PASS (SMTP reply verified in G03.04)**
  - Learner A created ticket (`201`), Admin read ticket (`200`) and updated status to `IN_PROGRESS` (`200`). Admin `POST .../messages` failed closed with `HTTP 503` in `Testing` when SMTP was unconfigured (`G00-F02`), and was verified end-to-end in `G03.04` (`G03VerificationIntegrationTests.G03_04_Smtp_Support_And_AdminPasswordReset_WorkEndToEnd`) using `SmtpSupportEmailService` against a local `TcpListener` SMTP sink (`200` + email received + Student read + `ClientMessageId` dedup + `503` fail-closed when SMTP unreachable). Learner A posted follow-up message (`200`) and read persisted messages & `IN_PROGRESS` status (`200`). Learner B IDOR denied (`403`).
- **RM04 — Coverage Closure**: **PASS (EF CLI NOT RUN)**
  - `AuthIntegrationTests`: **16/16 PASSED** (`Failed: 0, Passed: 16, Skipped: 0`, `g02_auth_closure.trx`) covering refresh token rotation/revocation, disabled account, registration validation, session invalidation, and ownership.
  - `dotnet-ef` pending model changes check remains `NOT RUN` locally due to missing `.NET 10.0.0` shared runtime in `AppData\Local\dotnet` (no EF model changes occurred in G02).
