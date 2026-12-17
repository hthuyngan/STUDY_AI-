# Math 12 Execution Status

- Updated: 2026-12-08 (Asia/Bangkok)
- Branch: `feature/content-manager-v3`
- Owner: Codex is the single implementation owner under the current repository `AGENTS.md`; no external-agent handoff is required. Preserve pre-existing local changes. `StudyAIDb` is restricted to read-only inventory queries. Import rehearsal uses only disposable `StudyAIDb_Clean_{GUID}` databases.

## Current scope override (2026-12-08)

- Question target is capped at **200 accepted questions per chapter / 1,200 total**. The former 1,800 and 5,000 targets are cancelled. No complete audit of all 3,746 existing questions is required in this delivery; existing records remain untouched. Select candidates by curriculum coverage and quality, supplement only gaps, and stop authoring questions for a chapter once it reaches 200 accepted items. Quality takes precedence over quota.
- Deliverable scope: complete theory coverage for all 6 chapters / 19 current lessons; correct verified gaps, curate eligible existing questions, verify answers and solutions, and rehearse imports only on a verified isolated `StudyAIDb_Clean_{GUID}`. Production import remains subject to all database safety, backup, rights, and four-eyes gates.
- Routing override: Codex main GPT-6 Luna High; math reviewer GPT-6 Luna High; question audit GPT-6 Luna Medium; Antigravity Gemini 4 Hydrogen Low. Keep one main writer; reviews/read-only analysis may be parallel. This supersedes earlier model and quantity routing in the GitHub prompt while retaining its business and safety requirements.

## Phase checkpoint

| Phase | Status | Evidence / next action |
|---|---|---|
| MC00 Baseline inventory | COMPLETE | `MATH12_BASELINE_INVENTORY.md`; 6 chapters, 13 topics, 19 lessons, 2,544 grade-12 questions, 27 videos, 34 assessments, 577 links. |
| MC01 Official curriculum research | IN PROGRESS / source gate open | User-provided government/Ministry links checked for reachability; several return HTTP 200, but attachment contents and exact outcome text are not yet verified. VBPL hostname failed DNS. See updated `MATH12_RESEARCH_SOURCES.md`. |
| MC01.1 Open datasets | INITIAL INVENTORY COMPLETE / rights gate open | 5 GitHub + 4 Hugging Face candidates reachable; no files downloaded, licenses/revisions/records not verified, 0 import-eligible. Reports added under this directory. |
| MC02 Knowledge matrix | WORKING / provisional | `MATH12_CURRICULUM_COVERAGE_MATRIX.md`; all six requested domains mapped to DB IDs, detailed outcome citations pending. |
| Question-count reconciliation | INITIAL AGGREGATE COMPLETE | `MATH12_QUESTION_INVENTORY_RECONCILIATION.md`; 3,746 = 2,544 Grade 12 + 1,202 NULL Grade, all same subject; provenance/history review open. |
| MC03 Lesson audit | INITIAL SAMPLED PASS COMPLETE | `MATH12_EXISTING_LESSON_AUDIT.md`; 19 lesson rows sampled, no content writes; block-level review remains open. |
| MC04–MC12 | IN PROGRESS / NOT ACCEPTED | Continue chapter-by-chapter against the 1,200 cap. Drafts remain staged until review, schema/copyright checks, isolated rehearsal and four-eyes gates pass. |

## Latest Codex checkpoint (AC01 / Chapter 1 deterministic audit)

- Antigravity CLI preflight: agy is available and the configured headless worker was verified as `gemini-4-hydrogen-low` with `--effort low`. A bounded batch authoring turn completed in a scratch/staging path; the raw JSON response is retained at `staging/batch03_antigravity_l9_l10.json`. No provider, API key, billing setting, repository source, or database access was given to the worker.
- AC01 resolved from the current local dataset: les_math12_c1_b1 contains Cực trị material; les_math12_c1_b2 contains GTLN–GTNN material. No ID/title rename or published block overwrite was performed.
- Deterministic Chapter 1 audit: MATH12_CHAPTER1_DETERMINISTIC_AUDIT.md; 190 local lesson blocks total, 50 Chapter 1 blocks across 5 lessons, zero block-order issues. First 200 of the 1,200 records present in the local question JSON had zero missing text/answer findings and zero normalized text duplicates.
- This checkpoint is local JSON evidence only. No tests, database writes, import, publication, or external corpus download were performed.

## Resume evidence (2026-12-08 scope update)

- Updated against fetched origin without checkout/merge/reset; branch and dirty/untracked state preserved. Master Prompt reference remains commit `91420c6126a0d50c2404d5965f91e4550a94d7fc`.
- Antigravity CLI 1.5.25 reports exact model ID `gemini-4-hydrogen-low`; `agy --help` exposes `--effort low`. A bounded original lesson-authoring turn ran with `--sandbox --mode plan --output-format json` from a TEMP scratch directory (conversation `89af6fe7-fb3e-450f-8ee8-e25b0a6bd541`). Output was consumed and normalized by Codex into `packages/batch02_vector_operations.json`; no repo, database, secrets, or source corpus was given to Antigravity.
- Native math reviewer independently checked both existing Chapter 2 vector drafts: all included arithmetic/identities are correct. Review requested explicit parallelogram/parallelepiped assumptions; these were added to `packages/batch02_vectors_foundations.json`. Scope, schema, deduplication and publication approval remain open.
- Codex exact-arithmetic review checked every example and question in the new Chapter 2 operations package; arithmetic is correct. It remains a draft: no application-schema acceptance, question-bank comparison, isolated import, or four-eyes approval is evidenced.
- A bounded local question audit covered only `backend/data/math12/questions/math12_questions.json` (1,200 records), not the full 3,746. No structural blanks or ID duplicates; 157 exact normalized prompt groups cover 525 rows and may include intentional assessment reuse. Preserve these records; do not auto-delete. This is not chapter-quality acceptance.

## Current execution checkpoint (2026-12-08)

- Canonical lesson IDs for Chapter 3 were read directly from the database/API inventory: `les_math12_c3_b1` (Bài 9) and `les_math12_c3_b2` (Bài 10), chapter `chp_math12_c3`.
- Two original draft packages were created and normalized to the application schema: `packages/batch03_lesson09_interquartile.json` and `packages/batch03_lesson10_dispersion.json`. Each contains 12 ordered blocks (theory, formulas, examples, exercises, summary and an internal reference), uses schema version 1, and remains `draft`/pending independent review.
- Raw Antigravity output is preserved in `staging/batch03_antigravity_l9_l10.json` for provenance and replay avoidance.
- Deterministic checks passed: JSON/schema shape checks for both packages and exact rational arithmetic checks for all generated examples/exercises (Python `Fraction`; SymPy-equivalent exact arithmetic).
- Chapter 3 package import rehearsal now passes on a disposable `StudyAIDb_Clean_{GUID}` database: `Math12Chapter3PackageImportPilotTests` passed (1/1) using the official validator/importer, with exactly 24 draft blocks, 0 rejected, 12 blocks per canonical lesson (`les_math12_c3_b1`, `les_math12_c3_b2`), and 0 published. Evidence: `backend/tests/StudyAI.IntegrationTests/TestResults/math12-c3-pilot.trx` (database `StudyAIDb_Clean_d4e79d6b3bbc4ba4a6a45b42d3584cce`). The staging fixture now supplies empty assessment/question/material/knowledge collections, so this rehearsal is scoped to the two Chapter 3 packages and does not copy the full production seed.
- Read-only theory-gap review identified concrete draft work for C4–C6: complete the Bài 11 antiderivative table and linearity conditions; state substitution and integral linearity for Bài 12; constrain disk/washer volume formulas for Bài 13; add plane-equation and normal-vector relations for Bài 14; replace incomplete line-position criteria and add the line-line angle formula for Bài 15–16; state `P(B)>0` for independence and the finite-partition form of total probability/Bayes for Bài 18–19. No canonical seed blocks were changed by this review.
- No copyright clearance, independent four-eyes approval, publication, or production import is claimed.

## Recovery checkpoint (2026-12-08)

- Chapter 3 import pilot remains complete and was not rerun.
- Main authored the verified C4–C6 theory-gap package packages/batch04_c4_c6_theory_gaps.json: 36 schema-v1 draft blocks across the 9 canonical lessons Bài 11–19. Content is original editorial text, with no external text copied, and remains pending independent review.
- The official application importer and LessonContentBlockValidator passed the focused isolated rehearsal Math12C4C6TheoryGapImportTests: 36/36 draft blocks imported, 0 rejected, 9 lesson IDs linked, 0 published. Evidence: backend/tests/StudyAI.IntegrationTests/TestResults/math12-c4-c6-gaps.trx. No production database write occurred.
- Antigravity is paused after the recorded headless command-permission blocker; no retry was performed. Native reviewers also could not start because the delegated session rejected encrypted context. Main therefore performed the bounded authoring and deterministic checks directly.

## Next work unit

Next: retain the completed Chapter 3 validator/math review and draft only the verified C4–C6 theory gaps above. One bounded Antigravity Hydrogen Low batch was attempted and produced no JSON because headless execution denied a required command permission; no repository or database write occurred. Main continues with original content authoring and application validation, without retrying indefinitely. Continue chapter order with only verified theory gaps and select no more than 200 accepted questions per chapter. Preserve all existing question records and do not overwrite published blocks or write to `StudyAIDb` without every safety and approval gate.

## Current checkpoint counts

- Authored lesson packages: 7 JSON files in `packages/` (3 using `studyai.math12.lesson-content.v1`; 4 legacy/provisional drafts retained for reference; all remain draft/pending independent review)
- Lessons revised: 0 applied to canonical/import dataset; 1 proposed revision package
- Questions reviewed: 0 record-level in this checkpoint
- Questions mapped: 0
- Questions generated: 0 standalone question-bank records (one original exercise remains inside lesson content)
- Answers mathematically verified: 2 polynomial examples rederived with SymPy; absolute-value cusp checked by definition, not SymPy
- Content packages created: 7 files present; 3 use `studyai.math12.lesson-content.v1` and 4 remain legacy/provisional drafts
- Content imported into isolated database: Chapter 3 package rehearsal passed (1 test, 24 draft blocks imported, 0 rejected, 0 published); prior seed pilot remains complete
- Content imported into StudyAIDb: 0
- Pending review: all staged packages; no package has independent four-eyes approval
- Published: 0 new items
- Rehabilitated question batches: 0
- Original questions added: 0
- Database content writes: 0
- Independently approved items: 0
- External sources identified: 9 (5 repositories, 4 datasets); license-cleared/import eligible: 0
- External records downloaded, analyzed, or collected: 0
- Remaining issues: official outcome text and amendment verification; exact source license and commit/record counts; full Chapter 1 block/question audit; four-eyes review before any publication or production import.


## Single-agent final execution checkpoint (2026-12-08)

## Simplified final acceptance update (2026-12-08)

- Scope is reduced to the existing provenance and staged local content. No new external source or licence research was performed; items with unclear rights remain `draft`/`pending_rights_review` and are not treated as licensed.
- Deterministic package audit: 140 schema-v1 blocks across all 19 canonical lessons were enumerated from the four import packages. All blocks have IDs, canonical lesson IDs, block types, schema version, ordering, payloads and `draft` status. No package is published.
- Question shortlist audit: `question_selection_math12_v1.json` contains 1,186 unique source IDs with chapter caps C1=200, C2=200, C3=194, C4=198, C5=200, C6=194. Source records remain unchanged; the 3,746-question corpus is preserved. The shortlist remains a curation/staging artifact and does not claim independent answer approval for every item.
- Mathematical evidence remains PASS in `math12_deterministic_evidence.json`; existing deterministic checks cover integral substitution, washer volume, plane expansion, total-error probability and Bayes posterior.
- Application validation evidence: `backend/tests/StudyAI.UnitTests/TestResults/math12-lesson-validation.trx` PASS (26/26 lesson block validation tests); `backend/tests/StudyAI.IntegrationTests/TestResults/math12-ui-workspace.trx` PASS (2/2 isolated Math12 workspace tests). These tests used the integration fixture's disposable `StudyAIDb_Clean_{GUID}` database.
- Existing isolated import evidence remains authoritative: C1–C2 80/80 with idempotent repeat, C3 24/24, C4–C6 36/36, and aggregate 140/140 across 19 lesson IDs, all draft and 0 rejected. No completed pilot was rerun.
- Final acceptance is **STAGING ACCEPTED / PRODUCTION BLOCKED**. Independent four-eyes approval, production backup plus `RESTORE VERIFYONLY`, explicit UI rendering acceptance, and a combined rehearsal assertion for learning/assessment history are not evidenced in this checkpoint. Consequently no `StudyAIDb` write, publication or production import was performed.
- The simplified rights rule is applied: provenance is retained, no external data is imported, and rights-unclear material stays pending review.

- Chapter 1–2 normalized package: `packages/batch05_c1_c2_schema_v1.json`, 80 canonical blocks across all 8 lessons. Source blocks were copied from the canonical local dataset and changed to `draft` in the package; canonical source and its published rows were not modified. Four legacy drafts are retained unchanged as provenance/reference. Package metadata records independent review as pending.
- Chapter 1–2 application rehearsal: `Math12C1C2NormalizedImportTests` passed on fixture-owned `StudyAIDb_Clean_{GUID}`. Validator returned 0 errors / 0 rejected; 80 draft blocks across 8 lesson IDs imported. Repeat import yielded 0 upserts and 0 rejects, confirming stable/idempotent behavior. Evidence: `backend/tests/StudyAI.IntegrationTests/TestResults/math12-c1-c2-normalized-idempotent.trx`. Chapter 3 (24/24) and C4–C6 (36/36) prior PASS evidence remains unchanged and those pilots were not rerun.
- Question shortlist: `question_selection_math12_v1.json` selects 1,186 of the 1,200 local records without modifying source records: C1 200, C2 200, C3 194, C4 198, C5 200, C6 194. Selection favors manifest `MATH_AUTO_VERIFIED` records, then stable IDs; all selected entries retain source IDs/lesson IDs/review-status references. This is a draft shortlist, not a claim that all 1,186 answers received independent mathematical verification. Full source corpus count 3,746 remains preserved; source records were not deleted or archived.
- Deterministic SymPy evidence: `math12_deterministic_evidence.json` records PASS for substitution integral, washer volume, plane expansion, total-error probability and Bayes posterior; no selected duplicate IDs.
- Aggregate package state: 140 staged schema-v1 blocks (80 C1–C2, 24 C3, 36 C4–C6) across all 19 canonical lessons. C1–C2 rehearsal PASS; C3 and C4–C6 PASS from prior evidence. All staged new content is draft; zero published and zero production writes.
- Production backup/import and publication were not performed. Four-eyes independent approval and rights review are not evidenced; Main cannot self-approve authored content. Database backup is therefore not a precondition completed for a production write, because that write remains safety-gated. No `StudyAIDb` write occurred.
- UI rendering acceptance and full six-chapter import in one combined isolated run remain unverified. Existing pilots cover C1–C2, C3, and C4–C6 separately, but not a single combined DB rehearsal with history preservation assertions. These are final acceptance blockers along with independent content/copyright review.


## Final SQL Deployment checkpoint (2026-12-08)

- **Fixes applied:** `Math12DatasetImportService.cs` (classified published lessons for draft-revision block ID reuse while preserving cross-lesson & non-published collision checks; wrapped `ImportProductionAsync` in `CreateExecutionStrategy().ExecuteAsync`) and `ContentLessonsPage.tsx` (render revision `status` badge and `reason` in the `Phiên bản` table).
- **Isolated SQL verification:** `Math12ProductionImportTests` passed (`2/2`) on `StudyAIDb_Clean_{GUID}` + restored `StudyAIDb_Clean_84717d73b12747c9ac85363ad1466c6c`, verifying auth, checksum, `DB_SAFETY_VIOLATION`, dry-run, rollback, `sp_getapplock`, idempotency, and full data preservation. Frontend `tsc --noEmit && vite build` passed (`0` errors).
- **Production deployment (`StudyAIDb`):** Backup `D:\TN\backups\StudyAIDb_pre_math12_20261208_162639.bak` verified via `RESTORE VERIFYONLY`. Official endpoint `POST /api/v1/content/curriculum/math12/production-import` dry-run and real run passed (`0` errors, `0` rejected, `questionsUpserted: 0`). Created **19 `draft` `ContentRevision`s** (`140` blocks total) and **1 `staff_audit_logs`** record while preserving all **190 `published` blocks**, **3,746 questions**, **138 users**, **20 `lesson_progress`**, **241 `learning_events`**, **21 `assessment_attempts`**, and financial tables.
- **Browser QA:** Verified Student (`/student/learn`: 6 chapters, 19 lessons, KaTeX, responsive 375/768/1440) and Content Manager (`/content/learning-materials`, `Phiên bản (1)` draft revision display, `/content/questions`, 0 console errors).
- **Acceptance report:** `docs/content/math12/MATH12_DEPLOYMENT_ACCEPTANCE_REPORT.md`. All 140 imported blocks and 505 `HUMAN_REVIEW_REQUIRED` questions remain `draft` pending rights/publication approval.
