# Role workflow coverage report

Date: 2026-12-04 UTC  
Status: SOURCE REVIEW PARTIAL — route and UI surfaces exist; .NET/API/browser execution is blocked here.

| Role | Frontend surface | Backend/API surface | Evidence and remaining review |
|---|---|---|---|
| Learner | `frontend/src/student/StudentShell.tsx`, `StudentWorkspace.tsx`, learning/practice/exam/AI/profile/support/subscription/wallet pages | `Features/Student/*`, learner subscription/wallet/payment routes | Page/API links are present. Payment UIs added in PAY04–05. Existing integration tests include guest/ownership cases; new payment IDOR tests are pending .NET execution. |
| Teacher | `frontend/src/teacher/TeacherShell.tsx` and pages for classes, assignments, grading, exams/results, analytics, materials, schedule, AI and support | `Features/Teacher/*`, classrooms, assignment/submission and grading APIs | Class/teacher ownership and learner enrollment tests exist in `ClassroomAssignmentIntegrationTests.cs`. Full workflow/browser run remains pending. No paid earnings/withdrawal domain found (PAY06 N/A). |
| Content | `frontend/src/content/ContentShell.tsx`, curriculum, lessons, questions, assessments, knowledge/import/review pages | `Features/Content/*`, `ContentAuthor`/`ContentAdminOnly` policies | Content workflow tests exercise review, independent approval and roles. Separate question publish path needs review against the approved-state gate. Runtime tests are unavailable. |
| Admin | `frontend/src/App.tsx`, management components including AI, users, roles, subscriptions, support, audit, settings, finance | `Features/Admin/*`, payment endpoints requiring admin role | Finance UI calls `/payments/admin/*`; management routes have admin policies. Role metadata tests added; runtime auth checks remain pending. |

## Cross-role evidence found

- Frontend role shells and API services are present for all four roles; `AuthGate.tsx` and the existing auth session state provide the application boundary.
- API role metadata is present on major controller surfaces: learner wallet and subscriptions, teacher workspace, content author/admin policies, admin management and finance.
- Controllers using `/users/{userId}` routes delegate target-user access to service ownership checks; examples include `StudentEventsController` and `StudentProgressController`.
- Existing test files include `ClassroomAssignmentIntegrationTests.cs`, `ContentManagementIntegrationTests.cs`, `LearnerDataIntegrationTests.cs`, and `ZeroMockPersistenceAndRbacIntegrationTests.cs`.

## Open gaps

- Execute integration suites on an isolated SQL Server database and cover every route's actual policy; source attributes are not an authorization test.
- Perform browser walkthroughs for each role at 375, 768 and 1440 px; verify navigation, empty/loading/error paths and keyboard accessibility.
- Fixed the direct question-publication bypass: `PublishQuestionAsync` now requires `approved` status, with regression tests for rejected drafts and successful approved publication. C# tests still need to run in .NET 10.
- Review all mixed-role teacher/admin and learner/admin route exceptions, IDOR, uploads and audit behavior in SEC01.

## Execution limitations

The .NET 10 SDK is missing in this environment, so no C# tests or API role flows ran. No live app, test database or production `StudyAIDb` was accessed. This report is a route/source inventory, not final role acceptance.
