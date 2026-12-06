# Final QA Remediation — FIX06–FIX08

## QA-F01 — Controller architecture violation

- **Root cause:** Teacher, student, and admin course controllers injected `StudyAIDbContext` and performed persistence, ownership, state-transition, and review operations directly.
- **Changes:** Added `ITeacherCoursesService` / `TeacherCoursesService`, registered it in DI, and moved teacher CRUD/submission, student approved-course listing, admin list/detail/review, validation, concurrency handling, and staff audit writes into the service. Controllers retain routes, authorization attributes, actor identity extraction, DTOs, and HTTP response mapping.
- **Changed files:** `Features/Teacher/TeacherCoursesService.cs`, `Features/Teacher/TeacherCoursesController.cs`, `Features/Admin/AdminCoursesController.cs`, `Data/IApplicationDbContext.cs`, `Program.cs`.
- **API contract:** No route, method, request/response DTO, authorization policy, or status code changes intended.

## QA-F02 — EF Core migration consistency

- **Root cause:** `AddTeacherCoursesApproval` migration SQL already creates nullable `TeacherCourse.PublishedAt`, but its generated designer target model and model snapshot omitted that property; the migration designer also omitted `TeacherCourse` entirely.
- **Changes:** Updated the model snapshot with nullable `PublishedAt` and regenerated the migration designer target model from the corrected snapshot. The migration `Up()` already includes `PublishedAt datetime2 NULL`, so its SQL was not changed. No new migration or database operation was performed.
- **SQL inspection:** Generated SQL from `20261205100000_AddRefundRequestsFoundation` through `20261206155921_AddTeacherCoursesApproval`; it creates `teacher_courses` with `PublishedAt datetime2 NULL`, expected primary key, and `Status` / `TeacherId` indexes. SQL was inspected only; no database was contacted.
- **EF check:** `dotnet ef migrations has-pending-model-changes --project backend/src/StudyAI.Api/StudyAI.Api.csproj --no-build` reports no changes.

## Targeted verification

- `dotnet build backend/StudyAI.sln --no-restore` — PASS, 0 errors, 26 existing warnings.
- Architecture and route discovery tests — PASS, 8/8.
- `AdminCoursesIntegrationTests` — PASS, 1/1 using the integration fixture's isolated test database.
- EF pending model changes — PASS.
- No SQL Server application run was performed.

## Handoff

- **Commit SHA:** Pending commit.
- **Antigravity follow-up:** Verify migration application state against the intended deployment database and run the isolated backend regression suite after this commit.
- **Blockers:** Live AI remains outside this fix and requires an approved real provider key. No API contract change was made.
