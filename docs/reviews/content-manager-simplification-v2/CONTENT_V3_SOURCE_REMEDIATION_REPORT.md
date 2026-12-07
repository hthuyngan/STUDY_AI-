# Content Manager V3 source remediation

Branch `feature/content-manager-v3`. The historical QA baseline is `8f89b10dec50335bb20cab8e08cbfca49f4cad30`. Work started from Cloud checkpoint `c5a7004`. History inspection confirmed that `6df348f`, `e4cf53fe`, `8f89b10d`, and `c5a7004` are ancestors of the final implementation SHA `16181e8529c0c4e0e854ffbf291d2429278ab973`.

| Finding | Status | Root cause, correction and regression coverage |
|---|---|---|
| CM-F01 | SOURCE_FIXED_RUNTIME_UNVERIFIED | `CurriculumLifecycleIntegrationTests.EditionAwareLearnerProjection_RejectsUnsupportedAuthoring_AndEnforcesPublishedChain` now expects authoring under the History edition to return 400 and creates positive fixtures under a dedicated Math 12 edition. It tests published-only projection, optional video, edition isolation and loss of learner visibility after edition archive. |
| CM-F02 | SOURCE_FIXED_RUNTIME_UNVERIFIED | `Management_ToSql_ToLearner_PublishedChain_IsRealAndEditionScoped` reused chapter code `CH01` in a shared edition. The new code includes the case suffix. The full reorder case owns its edition because the endpoint requires all active chapter IDs. Existing duplicate chapter-code and lesson-slug cases still assert 409. |
| CM-F03 | SOURCE_FIXED_RUNTIME_UNVERIFIED | `StudyAIApiFixture.CreateHost` seeded the catalog subject and edition but did not guarantee the separate canonical content subject required by the failing non-optional lookup. Fixture initialization now seeds the product subject before tests use it. The dual-linked learner visibility test retains its required lookup. |
| CM-F04 | SOURCE_FIXED_RUNTIME_UNVERIFIED | `ContentQuestionsService.CreateQuestionAsync` normalizes omitted scope to the product subject and checks for that row. Central fixture setup now supplies it for standalone and linked questions across the classes. The workflow and dedup cases assert that initial creation succeeds before using its ID or count. Existing question types, workflow, RBAC, soft-delete and dedup assertions remain. |
| CM-F05 | SOURCE_FIXED_RUNTIME_UNVERIFIED | Edition-backed lesson lifecycle calls in `ContentManagementIntegrationTests` require row versions and a published chapter before lesson publication. They now supply concurrency tokens and independently review and publish their chapters. In `LessonCompositionIntegrationTests`, the positive objective, knowledge unit and skill now belong to the lesson's Math 12 curriculum. Biology remains a negative case. |
| Chapter/topic association and lesson moves | SOURCE_FIXED_RUNTIME_UNVERIFIED | `ContentLessonsService.CreateLessonAsync` and `UpdateLessonAsync` share destination chapter scope checks and validate topic membership. Unrelated updates to historical rows continue without revalidating an untouched relationship. Regression assertions cover mismatched topics on create and update. |
| Frontend selection and review | SOURCE_FIXED_RUNTIME_UNVERIFIED | `ContentCurriculumPage` submits a selected chapter ID and uses versioned chapter transitions. `ContentLessonsPage` filters topics by chapter and clears stale selection. Both pickers load all chapter pages. `ContentImportReviewPage` routes by API `contentId` and `contentType` to entity actions. `ContentReviewService.GetApprovalsAsync` supplies lesson row versions, covered by the existing lesson review integration case. `ContentShell` matches role-based actions, including reserving question approval and publication for content roles. `contentApi` displays backend problem details. |

The backend retains its authorization, four-eyes, scope and publication checks. The change set includes no migration and Cloud made no database connection.

## Files

- Backend source under `backend/src/StudyAI.Api/Features/Content/` includes `ContentLessonsService.cs` and `ContentReviewService.cs`.
- Backend tests under `backend/tests/StudyAI.IntegrationTests/` include `StudyAIApiFixture.cs`, `ContentManagementIntegrationTests.cs`, `CurriculumLifecycleIntegrationTests.cs`, `LessonCompositionIntegrationTests.cs`, and `QuestionBankIntegrationTests.cs`.
- Frontend source under `frontend/src/content/` includes `ContentCurriculumPage.tsx`, `ContentImportReviewPage.tsx`, `ContentLessonsPage.tsx`, `ContentShell.tsx`, and `contentApi.ts`.

## Verification

- The .NET solution built with 26 warnings and no errors. Backend unit tests passed 405/407. The unchanged YouTube oEmbed and Khan Academy verification tests failed on `IsValid`. They mock HTTP while the service still resolves external DNS, and Cloud restricts those provider hosts.
- Test discovery found all 23 targeted SQL integration cases across the four classes.
- Frontend lint passed with 8 warnings and no errors. TypeScript, Vite build, and 19 frontend tests passed. Vite reported large chunks.
- `git diff --check` passed.
- Targeted SQL and authenticated browser QA are BLOCKED in Cloud. The latest executed SQL evidence remains 10/23 passing on `e4cf53fe`. The frontend tests do not establish authenticated browser behavior.

## Local verification

Follow [the Local handoff](CONTENT_V3_LOCAL_REVIEW_HANDOFF.md). If a question or lesson case still fails after the fixture correction, classify that residual symptom as OPEN_NEEDS_RUNTIME_EVIDENCE and capture the HTTP status, response body and serialized payload. For question failures, also record the resolved product subject, chapter/lesson IDs and database query results for the asserted counts or duplicates. For lesson failures, record the current row version, author/reviewer, chapter/edition state and curriculum IDs of referenced composition nodes. Confirm selector behavior against actual catalog data, including more than one page of chapters.
