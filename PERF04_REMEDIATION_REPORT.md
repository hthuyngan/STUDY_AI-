# PERF04 — REMEDIATION REPORT

- **Workspace:** `E:\AI_tutor`
- **Branch:** `fix/simple-system-performance`
- **Baseline:** `8ab8c729072a05e20bbe3c647fc0d610c9db4cb5`
- **Prior Commit (PERF02):** `7af438807566dc02ea0814bf92e1c4c258c92764`
- **Architecture:** Static Import React, REST API, ASP.NET Core .NET 10, EF Core, SQL Server (`Where`, `Select`, `Count`, `GroupBy`, `Skip`, `Take`, `AsNoTracking`). Zero `React.lazy`, zero EF Core lazy loading proxies, zero Redis/queues/NOLOCK.

## Implemented Remediations (FIX01–FIX11)

1. **FIX01 & FIX02 — Teacher Assignments & Exams Server-Side Pagination (`R03-01`)**
   - [TeacherAssignmentsPage.tsx](file:///E:/AI_tutor/frontend/src/teacher/TeacherAssignmentsPage.tsx): Switched from unpaged full-list fetch + client filtering to server-side pagination (`page=1&pageSize=20`), 300ms debounced `search`, backend `classroomId` & `status` filtering (`status=non-archived` when `statusFilter === 'all'`), tab counts from `assignmentTotal`/`examTotal`, filter-change reset to `page=1`, and pagination controls below both tables.
   - [TeacherAssignmentsService.cs](file:///E:/AI_tutor/backend/src/StudyAI.Api/Features/Teacher/TeacherAssignmentsService.cs): Added `status == "non-archived"` support in `BuildAssignmentsQuery`.
   - [TeacherExamResultsPage.tsx](file:///E:/AI_tutor/frontend/src/teacher/TeacherExamResultsPage.tsx): Updated to consume `/api/v1/teacher/workspace/exams?page=1&pageSize=100` via `expectPaged`.
   - [TeacherWorkspaceService.cs](file:///E:/AI_tutor/backend/src/StudyAI.Api/Features/Teacher/TeacherWorkspaceService.cs): Replaced 7-chain `QueryAssessmentsWithFullGraph()` in `GetPublishedAssessmentSourcesAsync` with a single SQL `Select(...)` projection omitting large text blobs (`Prompt`, `Explanation`, `MetadataJson`, `ContentMarkdown`), cutting `Teacher.AssessmentSources` P95 from `1050.97ms` to `172.28ms`.

2. **FIX03 — Student Assignments Server-Side Pagination (`R03-01`)**
   - [studentApi.ts](file:///E:/AI_tutor/frontend/src/student/studentApi.ts): Added `getAssignmentsPaged({ page, pageSize }, signal)` while preserving `getAssignments` for backward compatibility.
   - [StudentSelfServicePages.tsx](file:///E:/AI_tutor/frontend/src/student/StudentSelfServicePages.tsx): Updated `Assignments` to use `getAssignmentsPaged({ page, pageSize: 20 }, signal)`, preserving `MySubmission` / grading / deadline status and adding pagination controls (`Trang trước` / `Trang sau`) + empty-page clamping.

3. **FIX04 — Empty Page Handling After CRUD (`R03-02`)**
   - [ContentAssessmentsPage.tsx](file:///E:/AI_tutor/frontend/src/content/ContentAssessmentsPage.tsx), [TeacherAssignmentsPage.tsx](file:///E:/AI_tutor/frontend/src/teacher/TeacherAssignmentsPage.tsx), [StudentSelfServicePages.tsx](file:///E:/AI_tutor/frontend/src/student/StudentSelfServicePages.tsx): When `items.length === 0 && page > 1`, automatically clamps `page` to `Math.max(1, Math.ceil(total / pageSize))` without infinite reload loops.

4. **FIX05 — Stable Deterministic Pagination Ordering (`R03-03`)**
   - [ContentAssessmentsService.cs](file:///E:/AI_tutor/backend/src/StudyAI.Api/Features/Content/ContentAssessmentsService.cs): Added `.ThenBy(a => a.Id)` after `.OrderByDescending(a => a.UpdatedAt)`.
   - [TeacherAssignmentsService.cs](file:///E:/AI_tutor/backend/src/StudyAI.Api/Features/Teacher/TeacherAssignmentsService.cs): Added `.ThenBy(a => a.Id)` after `.OrderByDescending(a => a.CreatedAt)` in `ListAssignmentsAsync`, `ListAssignmentsPagedAsync`, and `GetClassroomAssignmentsAsync`.
   - [ContentQuestionsService.cs](file:///E:/AI_tutor/backend/src/StudyAI.Api/Features/Content/ContentQuestionsService.cs): Added `.ThenBy(q => q.Id)` after `.OrderBy(q => q.OrderIndex).ThenByDescending(q => q.CreatedAt)`.

5. **FIX06 & R03-07 — SQL Statistics Parity & Curriculum Projection**
   - [StudentCurriculumService.cs](file:///E:/AI_tutor/backend/src/StudyAI.Api/Features/Student/StudentCurriculumService.cs): Replaced multi-collection `.Include(Chapters.Topics).Include(Chapters.Lessons.Videos)` in `GetSubjectDetailAsync` with a direct `.AsNoTracking().Select(...)` SQL projection filtering active chapters and published lessons in SQL.
   - Verified 100% SQL Server parity (`artifacts/performance/sql_stats_parity.json`) on 3,752 questions in `StudyAIDb_Clean_02268602d6d24d6b8b0047555de25390`.
