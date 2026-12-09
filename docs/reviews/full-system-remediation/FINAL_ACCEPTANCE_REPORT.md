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

## Task 05 — Real Browser QA & Final R02 Closure (2026-12-09)

- **Software & E2E Assessment Lifecycle (Clean DB `StudyAIDb_Clean_8ba926b02ef542dca838aa76054adcf8`)**: **PASS**.
  - Verified 6-question intake (`draft -> in-review -> approved -> published`), QA assessment readiness/publish (`asm_01c5ab14f4254a2e883b4437c7b173ac`), Teacher `assessment-sources`, Teacher exam (`texam-f63be28041264f53ab32bc2e4da4fa49`), Student submit (`HTTP 202`), Teacher publish/results (`scoreRaw=20`, `scoreMax=20`, `scoreScaled=10`), `/api/v1/ai/mastery` (`100`), `/api/v1/ai/knowledge-profile` (`mastered`), and `/api/v1/me/lesson-progress`.
  - Diagnosed `studentMasteryOk=false` (script queried non-existent `/learner/analytics/mastery` instead of `/ai/mastery`) and 4x `401` (expected initial `POST /api/v1/auth/refresh` probe before login).
  - 4-role Real Browser QA (`Admin`, `Content Manager`, `Teacher`, `Student`), Popup V2 `Giải thích` + KaTeX (`8` elements), and `1440/768/375` responsive checks all PASSED (`evidence/r02-browser-qa.json`). Fixed React duplicate key in `frontend/src/content/ContentOverviewPage.tsx` (`duplicateKeyCount=0`).
- **Production Draft Intake (`StudyAIDb`)**:
  - Pre-intake `COPY_ONLY` backup `StudyAIDb_r02_pre_intake_20261209_2314.bak` passed `RESTORE VERIFYONLY`.
  - Rehearsed `evidence/r02_studyaidb_draft_intake.sql` on a fresh Clean DB copy (including idempotency re-run and `DBCC CHECKCONSTRAINTS`), then applied to `StudyAIDb`: inserted **6 draft questions** (`qst_r02_draft_c1_b3_001`..`c5_b4_001`) and **5 draft assessments** (`asm_r02_c1_b1`, `c2_b1`, `c4_b1`, `c5_b1`, `c6_b1`, 5 questions each). Preserved 34 old assessments, 233+ draft questions, attempt history, financial tables, and Gemini config.
- **Production Content Status**: **PENDING HUMAN REVIEW** — R02 remains open for content approval until Content Manager / owner reviews and publishes the 6 draft questions and 5 draft assessments directly on `http://127.0.0.1:5173/`.

## Task 06 — Final acceptance and deployment

- **Software Acceptance**: **VERIFIED PASS** (`ContextAiIntegrationTests` 6/6, Frontend `typecheck`, `lint` 0 errors, `build`, `vitest` 19/19).
- **Production Content Approval**: **PENDING HUMAN REVIEW** (do not close R02 until production has published, owner-approved assessments).
- **Main Website**: Running at `http://127.0.0.1:5173/` and `http://127.0.0.1:8000` (`Development` / `StudyAIDb`, Gemini `gemini-3.5-flash-lite` preserved).
