# AITutor — Content V3 Targeted Closure Review

- **Review date:** 2026-12-07 (Asia/Bangkok)
- **Branch:** `feature/content-manager-v3`
- **Exact reviewed repository HEAD:** `bebd5650f7daaf74cd3bfc552a520d4a92dcde4d`
- **Scope:** CR01–CR04 targeted closure only. No source changes and no database writes.
- **Technical verdict:** **NOT APPROVED — acceptance incomplete; three unresolved integration-test failures plus required gates without current evidence.**
- **Learning content quality verdict:** **CHANGES REQUIRED**, tracked separately below.

## CR01 — Previous findings closure

| Finding / claim | Result | Evidence and limits |
|---|---|---|
| Canonical edition relationship | **PASS** | `CANONICAL_EDITION_PRODUCTION_REPAIR_REPORT.md` records transactional update of all six Math 12 chapters to edition `ced_5ca599bdf62544ad`, with 6 linked / 0 unlinked. Current authorized SELECT-only inspection during the prior review at this HEAD confirmed 6 chapters, 0 unlinked, one canonical published edition, 13 topics and 19 lessons; see `CONTENT_V3_CODEX_FINAL_INDEPENDENT_REVIEW.md`. No writes were performed in this review. |
| Canonical GradeLevel and CatalogSubject active | **PASS** | `PRODUCTION_CATALOG_STATUS_REPAIR_REPORT.md` records `grd_a04d096ae235479f` and `subj_a14560a4a42a47d` changed from archived to active on `StudyAIDb`; the prior SELECT-only current-state check recorded canonical `MATH12 / Toán 12` active. |
| Student API 19/19 | **PASS (reported isolated DB)** | `STUDENT_LESSON_VISIBILITY_REMEDIATION_REPORT.md` records 19/19 HTTP 200 on isolated `StudyAIDb_Clean_b3be5f8ef4a949cf9c951d93c3dd6800`. This is retained remediation evidence, not rerun here. Historical browser QA separately documents a published lesson detail 404 on an earlier isolated setup; see technical finding below. |
| KaTeX responsive at 1440/768/375 | **PASS (retained)** | `MATH_FORMULA_RESPONSIVE_QA_REPORT.md` records responsive verification at all three widths and associated screenshots. It does not record an exact HEAD provenance; no responsive browser test was rerun. |
| Historical learning records preserved | **PASS for preservation; origin unresolved** | `CONTENT_V3_INDEPENDENT_REVIEW_REMEDIATION_REPORT.md` reports 4 `learning_events` and 10 `lesson_progress` references identified as historical and retained. `POST_MIGRATION_DATA_INTEGRITY_REPORT.md` reports pre/post counts matched and 0 data loss. Current read-only review evidence also records 4/10 references without current lesson rows. Provenance/origin remains unverified; no records were changed. |

## CR02 — Technical gates

| Gate | Status | Evidence / result |
|---|---|---|
| Canonical catalog protection | **PASS (targeted)** | `CONTENT_V3_SQL_QA_REPORT.md` and targeted TRX show canonical-scope lifecycle/projection coverage; production read-only evidence shows the canonical grade/subject active. No destructive catalog protection test was run separately. |
| Chapter creation and edition association | **PASS (targeted)** | Fresh targeted SQL integration run below: lifecycle class passed; historical `CONTENT_V3_SQL_QA_REPORT.md` describes edition-aware lifecycle coverage. |
| Full integration suite | **FAIL / incomplete** | Fresh build/test attempt `dotnet test backend/StudyAI.sln --no-restore --logger "trx;LogFileName=closure-full.trx" --results-directory output/closure-full` did not complete because running `StudyAI.Api` processes PID 29288 and 40372 locked `backend/src/StudyAI.Api/bin/Debug/net10.0/StudyAI.Api.exe`; processes were left untouched. Existing binaries were then run with `dotnet test backend/tests/StudyAI.IntegrationTests/StudyAI.IntegrationTests.csproj --no-build --no-restore --logger "trx;LogFileName=closure-integration-nobuild.trx" --results-directory output/closure-integration-nobuild`: **294 PASS / 3 FAIL / 297 total**. TRX: `output/closure-integration-nobuild/closure-integration-nobuild.trx`. Binary timestamps predate this review SHA, so this is not exact-SHA build evidence. |
| Fresh targeted SQL integration | **PASS (no-build, 23/23)** | `dotnet test backend/tests/StudyAI.IntegrationTests/StudyAI.IntegrationTests.csproj --no-build --no-restore --filter "FullyQualifiedName~CurriculumLifecycleIntegrationTests|FullyQualifiedName~ContentManagementIntegrationTests|FullyQualifiedName~QuestionBankIntegrationTests|FullyQualifiedName~LessonCompositionIntegrationTests" --logger "trx;LogFileName=closure-targeted.trx" --results-directory output/closure-targeted`; **23/23 PASS, 0 FAIL, 0 skipped** on isolated `StudyAIDb_Clean_cae1d6773ed443278268412aec14abcf`. TRX: `output/closure-targeted/closure-targeted.trx`. Existing binaries; exact SHA provenance not established. |
| Author/reviewer publication | **PASS (targeted API integration); browser gate BLOCKED** | Targeted lifecycle tests passed, including distinct reviewer approval/publication. `CONTENT_V3_ANTIGRAVITY_FINAL_REMEDIATION_REPORT.md` also records author submit-review 200 and reviewer approve/publish 200. Current cross-role report states no fresh full browser workflow; do not treat HTTP/test evidence as browser acceptance. |
| Teacher learning-material access | **BLOCKED** | `CONTENT_V3_CROSS_ROLE_REPORT.md` and `CONTENT_V3_BROWSER_QA_REPORT.md`: teacher credential unavailable; no teacher material-access or management-denial workflow completed. |
| Valid / missing / stale RowVersion | **PARTIAL PASS** | Fresh targeted SQL lifecycle suite passed stale-token conflict coverage and valid-token lifecycle actions. Missing-token behavior has source/report evidence but no isolated fresh runtime test specifically proving the missing-token response in this pass. Mark gate incomplete. |
| Import confirmation | **SKIP / BLOCKED** | Existing evidence covers import pipeline/deduplication in historical targeted tests, but no current exact-HEAD import preview-to-confirm UI/API evidence; no such action run in this review. |
| Pagination | **SKIP / BLOCKED** | No sufficient retained evidence of pagination boundary behavior; not run in this pass. |
| Archive behavior | **PASS (targeted integration)** | Fresh targeted suite includes archive/reactivation lifecycle tests and passed. Learner archive visibility plus history behavior is not established by that pass. |
| Learning history preservation | **PASS (retained data evidence)** | Pre/post report records matching counts and 0 data loss; historical references intentionally preserved. Origin remains unresolved, so no claim is made that every orphan reference is attributable to a particular release. |

### Full-suite failures inspected

The 3 failing test names and observed errors are retained from the TRX:

1. `EmptyDatabaseStartup_CreatesZeroCurriculumOrLearningData` — expected 0 `ContentSubjects`, actual 1. This test exercises startup/fixture behavior; not established as a production defect.
2. `P05_DurableKey_FingerprintDuplicate_SkillMapping_AssessmentCompose_ZeroLeak_And_ImmutableFinalize` — unique-index violation inserting duplicate `catalog_subjects.Code = MATH12`; consistent with a fixture assuming no canonical row, but not proven beyond the test output.
3. `Resources_EndToEnd_Auth_Validation_RowVersion_Workflow_Reorder_Archive_And_LearnerProjection` — `KeyNotFoundException` at `LessonResourceIntegrationTests.cs:80`, where test setup expects learner response property `resources`; the reported TRX lacks that property. This is a concrete endpoint/test contract discrepancy requiring diagnosis, not a fully isolated user-visible finding.

Historical browser evidence `CANONICAL_EDITION_BROWSER_VERIFICATION_REPORT.md` records `/api/v1/curriculum/lessons/{id}` returning 404 for four published lessons on isolated DB `StudyAIDb_Clean_b3be5f8ef4a949cf9c951d93c3dd6800`; subsequent `STUDENT_LESSON_VISIBILITY_REMEDIATION_REPORT.md` reports 19/19 HTTP 200 after canonical grade/subject activation on that DB. The retained reports do not establish that the earlier 404 is still reproducible after remediation. It is not called a current confirmed defect.

## CR03 — Separate learning content backlog

**Learning content quality: CHANGES REQUIRED.** This remains separate from technical acceptance. `MATH12_CONTENT_QUALITY_BACKLOG.md` records:

- `les_math12_c1_b2`: content is on the wrong topic (sections concern GTLN–GTNN rather than the lesson topic).
- 15 other lessons have not been checked in detail.

No learning content or `StudyAIDb` data was edited.

## Evidence and safeguards

- Reviewed repository HEAD exactly: `bebd5650f7daaf74cd3bfc552a520d4a92dcde4d` on `feature/content-manager-v3`.
- The prior authorized inspection of `StudyAIDb` was SELECT/metadata only. This closure review performed no database write, migration, seed, reset, or restore.
- Both test runs in this pass targeted isolated databases matching `StudyAIDb_Clean_{GUID}`.
- No source file was changed. Existing modifications and untracked artifacts were preserved.
- Exact-SHA test/build provenance is incomplete because build was blocked and the integration tests used pre-existing binaries.

## Remaining technical risks and verdict

- Full integration suite is not green (294/297 in no-build run); three failures are unresolved, though two appear fixture/setup-related and one reveals an endpoint/test response-shape mismatch.
- Fresh full build/regression at exact reviewed SHA is unavailable due to active process file locks.
- Teacher learning-material authorization, complete browser publication/learner flow, import confirmation and pagination remain unverified. Missing RowVersion response behavior also lacks a fresh targeted runtime result.
- The published lesson-detail 404 appears in historical browser evidence and was followed by a reported 19/19 API remediation; present-day exact-HEAD closure is not independently established.
- Historical learning references are preserved, but their original lineage is unknown.

**Technical acceptance verdict: NOT APPROVED — acceptance evidence incomplete.** The targeted SQL lifecycle suite passes, and the previous catalog relationship/status findings have closure evidence. However, the full integration result is not green, exact-SHA regression is blocked, and several specified role/API gates remain unverified.

**Learning content quality verdict: CHANGES REQUIRED**, with the backlog listed above.
