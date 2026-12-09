# Final Acceptance Report

## Verdict: PARTIAL REMEDIATION — ACCEPTANCE GATES OPEN

This closeout addressed only R02–R06. Previously closed findings were not reopened. No automated tests, fixture, migration, seed or browser workflow ran against `StudyAIDb`.

## Task 01 — R02: Assessment publication

Fresh 2026-12-09 COPY_ONLY backup passed RESTORE VERIFYONLY and was restored to `StudyAIDb_Clean_a987f56605b04c619eef953d6fc0f514`; the clone passed CHECKDB (0 allocation/consistency errors) and CHECKCONSTRAINTS. It confirms 34 published assessment headers, 577 total links, and 233 ineligible links representing 233 distinct draft questions. All pinned snapshots exactly match current question version/fingerprint/type/options/answer. However all 233 lack grade/topic, reviewer, source batch/URL, copyright proof, and question-created audit evidence. A pre-existing validation manifest has no reliable mapping to these DB IDs; its 681 “verified” entries are structural/KaTeX only, and 519 require human review. We therefore classify all 233 as D / MANUAL REVIEW for insufficient verifiable provenance/content evidence, without asserting they are mathematically incorrect. No content, lifecycle, snapshot, attempt, or production data was changed.

Readiness still yields 0/34 usable assessments, so Teacher assessment-sources is expected to remain 0 before/after. The authenticated Teacher endpoint and Student start/submit/finalize/scoring were not run because no listener/test-role session was available; no assessment passed readiness from which to create a valid session. No readiness check was bypassed. Recovery/re-pin/replacement was not safe without authoritative source mapping and answer review. Evidence: `evidence/r02-question-review-summary.txt`, `evidence/r02-backup.txt`, `evidence/r02-restore.txt`, `evidence/r02-checkdb.txt`, `evidence/r02-checkconstraints.txt`; runtime source: `backend/src/StudyAI.Api/Features/Teacher/TeacherWorkspaceService.cs` and `backend/src/StudyAI.Api/Features/Student/StudentPracticeService.cs`.

### R02 replacement rebuild follow-up — 2026-12-09

A new COPY_ONLY backup passed `RESTORE VERIFYONLY`; clone `StudyAIDb_Clean_8ba926b02ef542dca838aa76054adcf8` passed CHECKDB and CHECKCONSTRAINTS. The clone contains 683 published questions (423 multiple-choice, 260 short-answer), but this pass did not establish individual content approval for all 683. Only 13 of 19 lessons have any published bank questions; Bài 3, Bài 4, Bài 5, Bài 15, Bài 16, and Bài 17 have none. Six original multiple-choice questions were authored for those uncovered lessons, each with complete draft metadata, answer, and explanation. SymPy 1.14.0 checks confirmed their exact calculations. They are packaged for Content Manager review with `status=draft`, `humanReview=pending`, and reviewer/fingerprint unset; they have not been inserted into the application queue. Current readiness requires an exact lesson scope match, preventing safe conversion of the existing bank to chapter-wide coverage by reassignment. The old 34 assessments (577 links, 233 distinct draft questions) and all snapshots/attempts remain unchanged. No replacements were created or published; readiness remains 0/34. Teacher assessment-sources and authenticated student workflows were not executed because there was no ready replacement or test-role session. No database or source code changed. Full scope, counts, and limits: `evidence/r02-rebuild-findings.md`; draft question package and calculations: `evidence/r02-content-manager-review-queue.json`, `evidence/r02-content-manager-review-queue-verification.txt`; lesson counts: `evidence/r02-published-bank-by-lesson.txt`; backup/restore integrity: `evidence/r02-rebuild-backup-verify.txt`, `evidence/r02-rebuild-restore-integrity.txt`.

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
