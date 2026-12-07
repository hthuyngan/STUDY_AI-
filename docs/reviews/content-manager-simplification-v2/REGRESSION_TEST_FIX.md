# Content Manager targeted regression fix

## Status

CM00 is complete on `feature/content-manager-v3`. The five in-progress Content Manager test/fixture files were carried forward from `90797c74`; integration execution remains blocked because no `ConnectionStrings__DefaultConnection` is available.

## Findings so far

- Runtime validation is enforcing the intended Math 12 GDPT 2018 scope in `ContentQuestionsService`; no runtime validation change was made.
- The integration fixture now provides a canonical Math 12 GDPT 2018 edition, and positive chapter lifecycle scenarios were redirected to it.
- Question-bank requests without chapter or lesson association still require an in-scope subject and grade. The initial test output only exposed HTTP 400, so the response body must be captured before classifying every question failure as a legacy payload issue.
- One composition test creates History/Biology curricula but now attempts to create a chapter under the Math 12 edition. Its test setup and scope expectations need to be reconciled while retaining negative cross-curriculum assertions.
- Latest targeted run compiled, then reported failures including question create/import/workflow cases and `LessonCompositionIntegrationTests.Composition_EndToEnd_Validation_CyclePrevention_RowVersion_Rollback_And_LearnerProjection`. Full targeted PASS/FAIL totals were not captured.
- The Admin QA RBAC case is within the existing QuestionBank regression surface and was not separately verified because no isolated database was available. No RBAC relaxation was made.

## Test changes

The working tree contains in-progress edits to the four requested test classes and `StudyAIApiFixture.cs`. The pre-existing runtime/API/Admin/payment changes and user data were left untouched. The fixture seeds/fetches canonical grade 12, MATH12 and GDPT 2018 entities for positive Content Manager paths.

## Verification

`dotnet build backend/StudyAI.sln --no-restore`: PASS.

`dotnet test backend/tests/StudyAI.UnitTests/StudyAI.UnitTests.csproj --no-build --no-restore`: PASS (407/407).

The four targeted integration classes were not run in this turn. The fixture requires an isolated `StudyAIDb_Clean_{GUID}` connection; the environment variable is absent, so no database was provisioned or touched.

## Remaining blockers

- Provide an approved isolated SQL connection, run the four targeted classes, capture failure bodies, then run all four classes once as the final gate.
- Push remains pending until integration verification and push authorization are available.
