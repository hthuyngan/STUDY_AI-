# Student V2 — Implementation & Verification Report (SV03–SV04)

- **Branch**: `feature/content-manager-v3`
- **Cloud Handoff Base**: `ab4432a388acb55ba60d6117d29db007515051d8`
- **Isolated Database**: `StudyAIDb_Clean_68c71cecc64b47449812b945f3f5431b` (`Testing` environment; `StudyAIDb` untouched)

## 1. SV03 Backend, API & SQL Remediation
- **SV03.01 (Math 12 Scope)**: Verified `GET /api/v1/curriculum/subjects?grade=12` and `StudentCurriculumController` / `StudentOverviewPage` scope to `sub_math12` and `published`-only content without deleting historical multi-subject records.
- **SV03.02 (Loại bỏ Ghi chú & Tách Bookmark)**:
  - Extracted `IStudentSectionBookmarksService` in `backend/src/StudyAI.Api/Features/Student/IStudentNotesService.cs`, registered in `Program.cs`, and injected into `StudentProfileController.cs` so section bookmarks no longer depend on `IStudentNotesService`.
  - Preserved `StudentNotesController` (`/api/v1/me/notes`), `user_study_notes` table, and content deletion guards for backward compatibility (`ControllerRouteDiscoveryTests` and `LearnerNotesAndBookmarksIntegrationTests`), while Student FE makes 0 calls to `/api/v1/me/notes`.
- **SV03.03 (Khóa học)**:
  - Added `GET /api/v1/student/courses/{id}` (`[Authorize(Roles = "learner")]`) in `TeacherCoursesController.cs` & `TeacherCoursesService.cs` returning `approved` course details (`404` otherwise).
  - Updated `frontend/src/student/StudentCoursesPage.tsx` with Student design system (`student-surface`, `PageHeader`, `EmptyState`, `ErrorState`) and detail modal; no fake enrollment/payment state added.
- **SV03.04–SV03.09**: Verified existing contracts for Classrooms (`/api/v1/learner/workspace/classrooms*`), Assignments & Exams (`/api/v1/assignments*`, `/api/v1/learner/classroom-exams`, `/api/v1/me/assessment-attempts*`), Practice & Learning Path (`/api/v1/practice/*`, `/api/v1/ai/learning-path`), AI Tutor (`/api/v1/ai/status` blocks unconfigured/fake provider), Wallet/Subscription (`/api/v1/wallet*`, `/api/v1/subscriptions/*`), and Account/Support (`/api/v1/me/*`, `/api/v1/support/tickets*`).

## 2. SV04 Verification Evidence
- **Frontend (`d:\TN\frontend`)**:
  - `npm run typecheck`: PASS (`0` errors)
  - `npm run lint`: PASS (`0` errors, `6` pre-existing warnings)
  - `npm test`: PASS (`2` files, `19/19` tests)
  - `npm run build`: PASS
  - `git diff --check`: PASS
- **Backend Unit Tests**: `dotnet test backend/tests/StudyAI.UnitTests --filter "FullyQualifiedName~Student|FullyQualifiedName~ControllerRouteDiscoveryTests" --no-restore --logger "trx;LogFileName=student-sv04-unit.trx"` -> **19/19 PASS**.
- **Backend SQL Integration Tests**: `dotnet test backend/tests/StudyAI.IntegrationTests --filter "FullyQualifiedName~LearnerNotesAndBookmarksIntegrationTests|FullyQualifiedName~AdminCoursesIntegrationTests" --no-restore --logger "trx;LogFileName=student-sv04-targeted.trx"` -> **4/4 PASS**.
- **API E2E (`sv04_api_e2e.ps1`)**: PASS — Math 12 scope, bookmarks, wallet/subscription, AI status (`unconfigured`, `ready=False`), student courses, and RBAC (`403` on Teacher/Admin endpoints). Evidence in `docs/reviews/student-v2/evidence/`.
- **Playwright Browser QA (`sv04_browser_qa.mjs`)**: **17/17 PASS** (exit code `0`) — 11-item sidebar, no `Ghi chú`, `/student/notes` redirect to `/student/learn`, all 5 merged workspaces & tabs, `Khóa học`, `Gia sư AI`, responsive `1440x900`/`768x1024`/`375x812` with 0 horizontal overflow, 0 `/api/v1/me/notes` requests, 0 unexpected console errors, 0 HTTP 5xx.
- **NOT RUN**: Real external LLM provider chat completion (no live API key in Testing environment; `ai/status` verified `ready=False` blocking).
