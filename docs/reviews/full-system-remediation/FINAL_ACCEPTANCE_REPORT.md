# Final Acceptance Report

## Verdict: PARTIAL REMEDIATION — ACCEPTANCE GATES OPEN

This closeout addressed only R02–R06. Previously closed findings were not reopened. No automated tests, fixture, migration, seed or browser workflow ran against `StudyAIDb`.

## Task 01 — R02: Assessment publication

Latest restored snapshot confirms 34 published assessment headers and 577 question links, of which 233 point to questions not currently eligible. Assessment/question pinned fields are populated, but `AssessmentPublicationReadiness` validates current status, version/fingerprint, scope, type and answer. Student session creation and Teacher source enumeration both use readiness checks; `TeacherWorkspaceService` filters invalid assessments, explaining why `assessment-sources` can return zero. No bulk publication was performed. Existing snapshots and attempts remain unchanged. Question-level provenance/lifecycle review and an authenticated runtime start/Teacher endpoint check remain open.

Evidence: `evidence/latest-finding-aggregates.txt`, `evidence/latest-backup-filelist.txt`; source: `backend/src/StudyAI.Api/Features/Teacher/TeacherWorkspaceService.cs` and `backend/src/StudyAI.Api/Features/Student/StudentPracticeService.cs`.

## Task 02 — R03/R04: Learning results

R03: 15/21 anomalous completed attempts had complete persisted `resultBreakdown`; item points sum to stored `ScoreRaw`, reconstructed `MaxPoints` supplies the exact denominator, and `ScoreScaled` already matches. `ScoreMax` alone was corrected for these 15 rows. `ScoreRaw`, `ScoreScaled`, pass/fail status, responses, attempt snapshots and linked progress were preserved. Six records remain MANUAL REVIEW because source detail is insufficient; `passScorePercent` is absent, so no historical pass/fail inference was made.

R04: all nine missing completion times had `IsFinalized=1`, `FinalizedAt=LastActivityAt`; `CompletedAt` was restored from that exact source. Postcheck reports 6 score anomalies and zero missing completion times. Writes had rowversion guards and audit rows.

Evidence: `evidence/latest-score-reconstruction.txt`, `evidence/latest-score-timestamp-exactness.txt`, `evidence/final-rehearsal.txt`, `evidence/final-clone-apply.txt`, `evidence/final-clone-idempotency.txt`, `evidence/production-apply.txt`, `evidence/production-postcheck.txt`.

## Task 03 — R05/R06: Legacy tables and sessions

Five legacy backup tables have no discovered FK or runtime API dependency. They were preserved. No E2E/test-named tables were found. Refresh checks reject expired sessions before rotation. The 193 expired, unrevoked sessions are informational at the observed volume; no cleanup/revocation was added without a retention policy. Fifteen active unrevoked sessions remain.

## Task 04 — Latest database snapshot and rehearsal

A fresh COPY_ONLY CHECKSUM backup passed `RESTORE VERIFYONLY`, was restored to `StudyAIDb_Clean_e4ef94cdfcc144509798cc07f86dd7b8`, and the clone passed DBCC CHECKDB and CHECKCONSTRAINTS. Full R03/R04 transaction rehearsal applied 15/9, wrote matching audit rows, rolled back to the 21/9 baseline, then a committed clone run corrected 15/9. A second clone run updated 0/0, confirming idempotency. A separate COPY_ONLY backup passed `VERIFYONLY` immediately before the production data correction. Production postcheck verified 6 remaining score anomalies and 0 missing completion times.

Backup paths and raw SQL transcripts are in the evidence directory and are not committed as binary backups.

## Task 05 — Real Browser QA

**NOT RUN — acceptance gate remains open.** At inspection, no local API/UI listener was available and no authenticated test-role sessions were present. Therefore Admin, Content Manager, Teacher and Student workflows; the cross-role assessment lifecycle; current Popup V2 regression; 1440/768/375 responsive checks; and current duplicate-key console check were not verified. No server was restarted against an unverified database configuration. Historical Content Manager screenshots are not treated as current system acceptance.

## Task 06 — Final acceptance and deployment

No application code changed, so the prior 448-unit-test run was not repeated. Database correction was validated through isolated clone rehearsal/idempotency and post-write read-only counts. Frontend/browser gates remain open, so the main website was not restarted. Gemini configuration, payment/financial records, assessment snapshots, unrelated content and pre-existing user workspace changes were preserved.

Branch at start: `feature/content-manager-v3`. Baseline: `c57fe57284e5f21f2b7c845c9d71e919764ac27e`. Commit/push is limited to verified remediation closeout artifacts; no pre-existing dirty files or generated unrelated artifacts are included.

Do not represent the application as fully accepted until R02 owner/runtime review and the four-role browser/responsive gates are completed.