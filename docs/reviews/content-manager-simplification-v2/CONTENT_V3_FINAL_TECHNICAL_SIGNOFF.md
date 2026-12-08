# Content Manager V3 — Final Technical Sign-off

Date: 2026-12-08 (Asia/Bangkok)

## Reviewed revision and scope

- Repository: `hthuyngan/STUDY_AI-`
- Branch: `feature/content-manager-v3`
- Requested delta baseline: `d3cfb2165a72df2a31ea6b3fb0eec0e3f3e1e31f`
- Requested target / reviewed branch HEAD: `c5593dec56874396f77a2d0b8ded86bf5f2dfd1f`
- Local HEAD and fetched `origin/feature/content-manager-v3` matched at review start.
- Review was limited to the delta, named integration fixes, assessment publication/runtime scope safety, and remaining acceptance evidence. It was not a whole-project re-review.

## DR01 — Git and regression evidence

- **PASS** — `git fetch origin feature/content-manager-v3`; local and remote target SHA matched.
- **PASS** — Delta inspection found the startup canonical-subject expectation, canonical fixture usage in assessment/resource integration tests, and the assessment scope comparison adjustment. The fixed integration tests retain the durable key/fingerprint, skill mapping, pinned snapshot, immutable finalize, answer leakage, and lesson resource projection assertions. No acceptance assertions were removed in this delta review.
- **PASS (historical evidence, SHA association via regression report)** — `output/rf07-unit/rf07_unit.trx` parses to 407 total/executed/passed, 0 failed, 0 skipped. `output/rf07-integration/rf07_integration.trx` parses to 297 total/executed/passed, 0 failed, 0 skipped. The TRX files do not themselves encode a Git SHA; the accompanying `CONTENT_V3_FRESH_REGRESSION_REPORT.md` records these artifacts and results. They are baseline evidence for the reported fresh regression, not evidence for the additional changes made during this sign-off.
- **PASS** — Frontend 19/19, fresh solution build, and EF result are recorded in the same fresh regression report. The build and EF checks were independently repeated after this review’s source changes (see DR05).

## DR02 — Fixed integration failures

- **PASS** — Empty startup contract: the normal fixture test now asserts exactly one canonical `ContentSubject` with `Id = sub_math12` and `Code = MATH12`; it also asserts zero chapters, lessons, questions, videos and progress. The explicit `BootstrapTestAccounts=false` path remains a separate empty-database contract and asserts zero subject rows.
- **PASS** — Canonical Math 12 is resolved through the catalog subject code, not by conflating `CatalogSubject.Id` / `Curriculum.SubjectId` with `ContentSubject.Id`. No duplicate catalog Math 12 subject is added by the revised fixture setup.
- **PASS** — Lesson resource integration coverage still exercises learner resource/video projection, archive exclusion, authorization, URL safety, provenance, audit, and row-version workflow.
- **PASS** — Assessment mapping test continues to assert durable keys/fingerprints, skill mapping, pinned snapshot behavior, immutable finalize, and no answer leakage. Targeted integration filter passed after the changes in this sign-off.

## DR03 — Assessment scope safety

`AssessmentPublicationReadiness.ResolveAssessmentSubjectId` prioritizes an explicit `Chapter.SubjectId` (content-domain ID). If absent, it resolves through `CurriculumEdition → Curriculum → CatalogSubject.Code`; canonical `MATH12` maps to `sub_math12`. It never treats the opaque catalog subject ID as a content subject ID. Missing catalog code remains unresolved and unsupported codes remain unsupported (fail closed). Publication readiness still validates curriculum/edition publication and archive state, question subject and grade, lesson/chapter association, and pinned version/fingerprint.

The same resolver is used by composition eligibility, student mapped-attempt creation, and practice runtime filtering. Thus a canonical curriculum chapter whose `Chapter.SubjectId` is null accepts a valid Math 12 question without allowing a question from another subject, grade, lesson or chapter through the runtime path.

Targeted unit coverage: canonical edition with null chapter subject and valid Math 12 question; wrong subject; wrong grade; wrong lesson/chapter; invalid curriculum subject; missing catalog code; archived catalog dependency; stale pinned version and fingerprint; and catalog ID not mistaken for canonical content subject. **PASS: 8/8** `AssessmentPublicationReadinessScopeTests`.

No publication rule was relaxed. Unsupported or missing scope continues to block publication/runtime.

## DR04 — Remaining acceptance evidence

- **RowVersion — PASS (covered)**: missing version is rejected on resource reorder and catalog archive/reactivate; valid versions complete update/reorder/archive flows; stale versions return conflict in resource, catalog, chapter and lesson lifecycle tests.
- **Teacher learning-material authorization — PASS (targeted integration assertion)**: `Math12TeacherWorkspaceTests` asserts teacher upload and authorized download, enrolled learner download success, and outsider learner download `403`. A teacher overview `200` is not used as authorization evidence.
- **Import preview-to-confirm — PASS (targeted integration assertions)**: `CurriculumImportConfirmIntegrationTests` exercises preview token generation and confirmation, actor mismatch denial, duplicate/concurrent confirm behavior, rollback and persisted entity counts.
- **Pagination boundaries — PASS**: catalog integration test asserts page 1 count/total and page 2 total, one remaining item, and no overlap. The page 2 assertion was added in this sign-off and passed in the affected integration run.
- **Archive and learning history — PASS (targeted integration assertions)**: resource archive removes the resource from learner projection; curriculum lifecycle covers archive/reactivation; `AdminUserManagementIntegrationTests.Admin_SoftDelete_SetsIsDeletedAndPreservesLearningHistory` verifies progress and assessment attempt records remain after soft deletion.
- **Browser QA — PARTIAL / not rerun**: previously recorded browser and direct cross-role lifecycle gaps remain as recorded in `CONTENT_V3_CROSS_ROLE_REPORT.md`. These are not represented as passed browser evidence. The specific required technical authorization, import, lifecycle, projection and history assertions above are covered by isolated-database integration tests.

## DR05 — Regression policy and actual results

All write-capable integration runs used `StudyAIDb_Clean_{GUID}` fixtures; no `StudyAIDb` writes or production migrations were run.

- Targeted assessment scope unit tests: **PASS 8/8** after final resolver adjustment.
- Affected integration filter (`EmptyDatabaseStartupTests`, `QuestionMappingAndAssessmentIntegrityTests`, `LessonResourceIntegrationTests`, `ContentCatalogIntegrationTests`): **PASS 23/23**, 0 failed, 0 skipped. An initial run caught an incorrect expectation in the explicitly empty bootstrap-disabled scenario; that assertion was corrected to preserve the intended empty-database contract, then the complete filter passed.
- Fresh Release solution build after final source/test changes: **PASS**, 0 warnings, 0 errors.
- EF pending model changes after final source/test changes: **PASS**, “No changes have been made to the model since the last migration.”
- Full historical backend regression: **PASS 407/407 unit, 297/297 integration**, as recorded in the fresh regression report and TRX artifacts. Not rerun because targeted changes were followed by affected tests and build; the TRX artifacts predate this sign-off’s code changes.
- Frontend: **PASS 19/19** in recorded regression evidence; no frontend source changed in this delta review.
- Browser QA: **SKIP** in this sign-off; existing partial status retained.

## Findings and verdicts

- Remaining technical blockers: **None identified** within this delta and acceptance scope.
- Technical acceptance: **APPROVED**. Content Manager V3 is technically closed at the reviewed baseline, with this sign-off’s targeted regression changes and evidence recorded here.
- Learning content quality: **NOT APPROVED / separate backlog remains**. `les_math12_c1_b2` has an incorrect topic, and 15 lessons have not had detailed content review. No learning material was modified in this task; these quality items remain separate from technical acceptance.
