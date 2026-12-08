# Student V2 — SV05 Closure Evidence Index

- **Branch**: `feature/content-manager-v3`
- **Target commit**: `258d862fc40657fab8c1392965641f6ecdff9cf0`
- **Latest pushed closure commit**: `2028eafb4b80033097703d3eedf9b6e9ed05488b`
- **Closure run database**: `StudyAIDb_Clean_95003111b3a643a08b2b99b464a13f09` (`Testing`, disposable fixture)
- **Production database**: not accessed

## Reused evidence reviewed

- `evidence/sv04_api_e2e.log`: SV05-01 RBAC status checks/negative control and assignment flow passed; exam attempt was explicitly skipped on HTTP 409 because the assessment had no valid questions.
- `evidence/assignment_graded.json`: learner submission graded at 9 and visible to learner.
- `evidence/course_detail_auth.json`: approved 200, draft 404, nonexistent 404, unauthenticated 401, teacher 403.
- `evidence/sv04_browser_qa.log`: 14/14 smoke/navigation/display checks. It does not prove mutation persistence.

## Codex remediation artifacts

- `evidence/sv04_api_e2e.ps1`: removed exam skip behavior; any non-201 start is fatal, and success requires finalize plus before/after result visibility JSON.
- `evidence/sv04_browser_qa.mjs`: removed broad console 401 suppression and classifies only a pre-login exact `/api/v1/auth/refresh` 401 as expected.
- `evidence/sv05_codex_targeted_tests.log`: explicit DB name, command, 9 passed / 0 failed / 0 skipped, exit code 0. Coverage: lesson progress, classroom join/member visibility, practice lifecycle/results, payment top-up flow/idempotency, support ownership/reply, profile read, assessment finalization, exam creation/publication.
- `backend/tests/StudyAI.IntegrationTests/TestResults/student-sv05-codex-targeted.trx`: detailed test case results.
- `evidence/sv05_codex_api_rerun.log`: updated API script rerun; fail closed for missing `TEST_LEARNER_EMAIL`, exit code 1.
- `evidence/sv05_codex_browser_rerun.log`: updated browser script rerun; fail closed for missing learner credentials, exit code 1.
- `evidence/sv05_notes_route_discovery.log`: current route discovery after Notes removal, 4/4 passed, exit code 0.
- `evidence/sv05_notes_api_build.log`: API build after Notes removal, 0 errors, exit code 0.
- `evidence/sv05_remove_notes_migration.sql`: isolated migration SQL; only `DROP TABLE [user_study_notes]` and migration-history insertion.

### Notes removal remediation executed by Codex

- Student Notes controller, CRUD service, entity, DbSet/model mapping, DI registration, DTOs and Notes-only deletion guard condition were removed.
- Bookmark service and interface were split into independent `StudentSectionBookmarksService` types; the legacy `/student/notes` route still redirects to `/student/learn`.
- Migration `20261208162226_RemoveStudentNotes` was applied only by the disposable clean-database fixture during the targeted bookmark test. EF reported no pending model changes, and bookmark persistence remained passing.
- Historical migrations were not edited. Production backup/`RESTORE VERIFYONLY`, production migration, and deletion of historical rows were not performed.

## Evidence not produced

- `exam_before_publish.json` and `exam_after_publish.json` do not exist because no valid seeded assessment and authenticated API environment were available. The old 409 is a failure to exercise the workflow, not a pass.
- No complete evidence in this run for wallet purchase/entitlement, profile update, standalone bookmark persistence, AI ownership/entitlement, or browser state persistence across the requested workflows.
- No authenticated browser verification of the corrected 401 exception; its rerun stopped at missing credentials.
- No production database gate evidence exists. The legacy Notes API is removed in source under the current owner authorization, but no production migration was applied.

No final acceptance file was created because the acceptance conditions are unmet. No bank or external LLM service was called.
