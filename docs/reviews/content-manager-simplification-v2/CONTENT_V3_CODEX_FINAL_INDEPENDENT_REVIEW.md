# Content Manager V3 — Codex Final Independent Review

**Review date:** 2026-12-07 (Asia/Bangkok)
**Branch:** `feature/content-manager-v3`
**Exact reviewed source SHA:** `b6626e234b0793dfc358ab55214909c2ca894779`
**Review scope:** FR02 source review, FR03 read-only database verification, FR04 independent regression, FR05 targeted browser acceptance, FR06 documentation consistency, FR07 verdict.

## Final verdict: NOT APPROVED — CHANGES / ACCEPTANCE EVIDENCE REQUIRED

The reviewed commit is documentation-only; relevant production source at its parent is unchanged. The source patterns for optimistic concurrency and four-eyes review are present, and a fresh targeted integration run passed 23/23 against an isolated `StudyAIDb_Clean_{GUID}` database. Those results do not close release acceptance: no full regression at the exact reviewed SHA is available, browser acceptance at this SHA did not reach authenticated learner or teacher flows, and read-only inspection found canonical Math 12 content linked through legacy subject IDs with no curriculum-edition association. The student edition listing and edition chapter projection are edition-scoped, so those six chapters are not counted or returned via the canonical edition relationship. The extent of alternate legacy-route discoverability was not independently established.

This verdict is not a request for automatic remediation. No source code or database data was changed in this review.

## Findings

### P1 — Canonical Math 12 chapters are not attached to the published curriculum edition

**Evidence:** The authorized SELECT-only inspection of `StudyAIDb` identified one canonical subject (`sub_math12`, code `MATH12`, label Toán 12, Grade 12, active), one curriculum, one published edition, and six published chapters with `CurriculumEditionId = NULL` and legacy `sub_math12` linkage. The published edition therefore has no associated chapters through that key. In `StudentCurriculumService`, published-edition chapter counts require a non-null matching `CurriculumEditionId`, and edition chapter reads filter on `c.CurriculumEditionId == editionId` ([StudentCurriculumService.cs](../../backend/src/StudyAI.Api/Features/Student/StudentCurriculumService.cs)). This is a confirmed canonical catalog relationship gap and a likely incomplete canonical learner edition view. Direct learner browser confirmation was unavailable, so broader user impact remains unverified.

**Severity rationale:** P1 because the canonical product curriculum cannot enumerate its existing published chapters through the edition-scoped catalog projection; the legacy/subject-scoped route impact may be narrower and was not fully tested. This is a database/catalog finding, not evidence that the reviewed code introduced it. No data repair was performed.

### P2 — Historical learning records reference missing current lessons

The read-only query found four `learning_events` lesson references and ten `lesson_progress` references without a matching current `content_lessons` row; these tables do not enforce lesson foreign keys. No baseline snapshot or lineage establishes whether the records predate V3 or represent deleted content. Record as an unresolved historical integrity anomaly; do not attribute it to this release.

### P2 — Required browser acceptance gates remain open

Browser evidence at the reviewed SHA is insufficient for release acceptance. Historical authenticated author composition/responsive evidence is tied to SHA `13f95d0d1c23082db3b2b4fc4f2d50dfe260fb99`, not the reviewed SHA. A fresh Playwright run on 2026-12-07 confirmed the isolated Testing login UI rendered, but the learner fixture could not authenticate using the available credential; no password was guessed or changed. Existing isolated HTTP checks established anonymous 401, learner Content Manager 403, and author read 200, but these are not browser acceptance. Teacher credentials were unavailable. Four-eyes browser workflow, student published-vs-draft visibility, teacher access, archive/history, import, pagination, queue actions and legacy navigation remain unverified.

### P2 — Exact-source full regression provenance is incomplete

A fresh build attempt was blocked by file locks from already-running API processes, which were left untouched. A subsequent `dotnet test --no-build --no-restore` run passed 23/23 targeted SQL integration cases and produced `output/fr04-existing-build-b6626e/fr04-existing-build-b6626e.trx`. The integration fixture’s safety guard provisions and targets a disposable `StudyAIDb_Clean_{GUID}` database. Because the run used existing binaries, its TRX does not prove binary build provenance or record the Git SHA. Relevant backend source is unchanged in the reviewed commit versus its parent, but a full regression and exact binary provenance at SHA `b6626e234b0793dfc358ab55214909c2ca894779` are not established. Do not treat historical suite summaries as exact-SHA evidence.

### Informational — Documentation contains conflicting verdicts and time-scoped migration counts

The reviewed commit’s `CONTENT_V3_FINAL_RELEASE_REPORT.md` states APPROVED with 32 migrations. This independent review observed 32 rows in `__EFMigrationsHistory`, including `20261206155921_AddTeacherCoursesApproval` and `20261207023012_RM00_RefundTableConstraints`; prior reports documenting 30 migrations describe an earlier point in time and are reconciled by those two later applied migrations. The 30-to-32 difference is not itself a defect.

Other retained reports label acceptance conditional or blocked, and some state the protected database was not queried. Those are historical reports, not the current FR03 authorization/evidence. The latest release verdict’s unconditional APPROVED claim is not supported by this review’s incomplete browser/regression gates and the canonical relationship anomaly. Documentation should present the tested SHA, database observation date, and test provenance separately.

## FR02–FR07 evidence and status

| Checkpoint | Status | Independent evidence and limits |
|---|---|---|
| FR02 Source review | **PARTIAL PASS** | Reviewed the targeted lifecycle source. RowVersion is configured as SQL rowversion in EF; service code requires a Base64 token, compares it to the loaded value, sets EF OriginalValue, and maps DbUpdateConcurrencyException to conflict. Frontend composition save retains the returned RowVersion; lifecycle actions submit the current token. Approval paths enforce distinct author/reviewer identity and publishing requires approved state/ancestry. Student projections filter lesson status to published. No source change in reviewed SHA; commit diff only changed four release/migration documents. Source review does not replace runtime role acceptance. |
| FR03 Read-only database verification | **PASS WITH FINDINGS** | Connected using Windows Authentication to server `DESKTOP-CFII6FK\SQLEXPRESS`, database `StudyAIDb`; queried only metadata and aggregate/catalog records. Confirmed 32 applied migrations, canonical subject cardinality, teacher_courses schema/indexes, enabled/trusted refund checks and expected indexes/FK, table counts, duplicate/orphan checks, lesson association gap and historical missing lesson references. No personal data, credentials, hashes or tokens are included. No writes, app startup, migration, test or restore were run against `StudyAIDb`. Financial/payment/subscription and refund tables contained zero rows, so no ledger reconciliation or populated refund behavior could be assessed. `RESTORE VERIFYONLY` success and backup metadata are reported in pre-existing migration documentation; the backup file was not independently located and no restore or pre/post row-count comparison was performed in this review. |
| FR04 Independent regression | **PARTIAL PASS** | Fresh targeted isolated SQL integration: 23/23 passed, 0 failed, 2026-12-07, TRX at `output/fr04-existing-build-b6626e/fr04-existing-build-b6626e.trx`. Target DB safety guard and disposable naming verified from fixture. Build attempt blocked by process locks; no running process was stopped. Existing/historical frontend and broader suite results are not exact-SHA evidence. Full regression not established. |
| FR05 Targeted browser acceptance | **PARTIAL / BLOCKED** | Fresh Testing API/Vite health had been verified by the retained environment recovery record; API reported Testing and a verified isolated `StudyAIDb_Clean_{GUID}`. Historical author workspace/composition/responsive checks exist at SHA `13f95d0d1c23082db3b2b4fc4f2d50dfe260fb99`. This pass rendered the fresh login page but could not authenticate the learner fixture. No lifecycle writes were made. Teacher credential unavailable; publication/learner/teacher workflows remain open. |
| FR06 Documentation consistency | **FINDINGS** | Reconciled the 30-to-32 migration chronology. The latest APPROVED statement conflicts with retained conditional/blocked acceptance records and exceeds evidence available for browser/regression gates. Older no-live-read statements are superseded for this review only by the explicit FR03 authorization and current read-only evidence. |
| FR07 Final verdict | **NOT APPROVED** | P1 catalog relationship issue plus incomplete exact-SHA regression and required browser acceptance gates. No automatic remediation was requested or performed. |

## Database summary (read-only)

| Entity/check | Observed result |
|---|---:|
| Applied EF migrations | 32 |
| Canonical active Math 12 subject | 1 (`sub_math12`) |
| Curricula / chapters / topics / lessons | 1 / 6 / 13 / 19 |
| Published lessons | 19 |
| Questions | 3,746 |
| Teacher courses / refund requests | 0 / 0 |
| Duplicate canonical subject `(Code, Grade)` / duplicate curriculum per subject | 0 / 0 |
| Checked topic→chapter, lesson→chapter, block→lesson, learning-event→user and question→chapter orphans | 0 |
| Learning event lesson references without current lesson / lesson progress without current lesson | 4 / 10 |
| Published chapters without edition / with legacy Math 12 subject link | 6 |
| Financial ledger rows | 0 in inspected wallet/payment/subscription/refund tables |

Counts are observations at the time of this review, not a pre/post migration comparison. The earlier 30-migration reports are historical; current metadata contains the two additional migration IDs listed above. Data-preservation claims in the pre-existing post-migration report were not independently re-performed as a baseline comparison.

## Scope and safeguards

- Reviewed the exact repository HEAD listed above; no source files were edited.
- `StudyAIDb` was accessed only through authorized read-only SQL. No DML/DDL, stored procedures, application startup, fixture, test, migration, restore-overwrite, account change or permission change targeted it.
- FR04 and FR05 targeted only the existing isolated Testing database matching `StudyAIDb_Clean_{GUID}`. Browser actions were limited to page navigation and a failed authentication attempt; no write-capable workflow was invoked.
- No student-identifying records or secret material are reproduced.
- Existing modified reports and untracked user artifacts were preserved; only this review report is staged for publication.

## Final disposition

**Release acceptance: NOT APPROVED pending evidence and catalog disposition.** The current evidence supports the targeted concurrency/workflow tests and confirms database migration/schema state, but it does not support unconditional release approval. A future approver can close the open gates with exact-SHA build/regression provenance, authenticated cross-role browser acceptance on an isolated database, and a reviewed resolution/impact assessment for the canonical edition relationship. This report does not apply or request an automatic database or source remediation.
