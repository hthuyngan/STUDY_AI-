# Codex Local Final Fix

## Findings

- Merge integrity review of `4f28d28f` found no lost Admin route contract, Toan 12 Content Manager behavior, migration/API implementation, or newly added tests requiring source restoration.
- The AI provider routing test previously accepted `502 Bad Gateway`, never issued an AI request as a Student, and did not verify that a blank API key preserved the saved secret. It therefore did not prove the configured model was used.
- `StudyAIDbContextModelSnapshot` did not include the `TeacherCourse` entity introduced by `AddTeacherCoursesApproval`.
- The route discovery baseline did not enumerate several already registered Admin and related routes, including AI provider routes.
- Approved teacher courses could be edited without a new review cycle. The existing controller rejects this transition; regression coverage was missing.

## Root Cause

The routing test substituted `FakeLlmProvider`, bypassing provider resolution and the runtime `IAiTutorService` path. The model snapshot and route allowlist were not updated alongside their corresponding backend changes. Approved-course immutability lacked a targeted assertion.

## Changed Files

- `backend/tests/StudyAI.IntegrationTests/AdminAiProviderRoutingIntegrationTests.cs`: exercises Admin save, secret redaction, blank-key preservation, and two Student chat requests through the runtime provider path; asserts exact models and mock provider authorization.
- `backend/tests/StudyAI.IntegrationTests/StudyAIApiFixture.cs`: allows the routing fixture to opt into runtime provider registration while retaining the fake provider for other tests.
- `backend/src/StudyAI.Api/Migrations/StudyAIDbContextModelSnapshot.cs`: adds the `TeacherCourse` model matching the approval migration.
- `backend/tests/StudyAI.IntegrationTests/AdminCoursesIntegrationTests.cs`: verifies editing an approved course returns `409 Conflict`.
- `backend/tests/StudyAI.UnitTests/ControllerRouteDiscoveryTests.cs`: records the current registered route extensions.
- `docs/admin-rebuild-v2/API_CONTRACT.md`: corrects AI provider routes to `/api/v1/admin/ai/providers`.

## Verification

- Backend build: `dotnet build backend/StudyAI.sln --no-restore` passed with 0 errors.
- AI routing: targeted integration test passed, 1/1.
- Admin course, user, subscription, and finance tests: targeted run passed, 50/50.
- Route discovery: targeted unit tests passed, 4/4.
- Finance schema/concurrency tests could not run because `DatabaseSafetyGuard` requires an explicit isolated test connection string. No attempt was made to bypass the guard or use `StudyAIDb`.
- Live AI smoke test remains blocked without a valid provider key; no real key is stored in source or tests.
- EF snapshot CLI verification was unavailable because installed `dotnet-ef` requires a .NET 10 runtime unavailable to that tool. The backend solution build passed.

## Antigravity Follow-up

- Run the full backend regression suite using only an isolated `StudyAIDb_Clean_{GUID}` connection string.
- Run finance schema/concurrency tests with that isolated connection.
- Run live AI smoke coverage only in an approved environment with a valid key supplied through secret configuration.
- Confirm the branch CI run after push.

## API Contract Changes

Documented AI provider endpoints now use `/api/v1/admin/ai/providers` (including list, update, model discovery, test, activate, and enabled state), matching the registered controller routes. No runtime API behavior was changed in this fix.

## Commit

`d21ace19` (will be updated if the report itself is amended).
