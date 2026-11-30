# Teacher UI Redesign Handoff

## Source and delivery

- **Repository:** `hthuyngan/STUDY_AI-`
- **Base:** `feature/content-role-vibe-redesign` at checkpoint `52b3bd9`
- **Implementation branch:** `feature/teacher-role-vibe-redesign`
- **Implementation commit:** `17d0df7e257b725209bf0022fd85628dcb562281`
- **PR base/head:** `feature/content-role-vibe-redesign` ← `feature/teacher-role-vibe-redesign`
- **PR URL:** creation API returned `Forbidden`; manual compare link: https://github.com/hthuyngan/STUDY_AI-/compare/feature/content-role-vibe-redesign...feature/teacher-role-vibe-redesign?expand=1

## Route inventory and status

All nine routes are rendered by the authenticated Teacher shell and retain their existing `/teacher/{view}` paths. Each is **Implemented; requires Local runtime verification**.

| Route | Main changes |
| --- | --- |
| `/teacher/overview` | Real class, roster, active assignment, submission, schedule, and alert data; KPI drill-downs and per-class roster bars. |
| `/teacher/schedule` | Day/week/month/list views, class filter, real due-date/exam events, corrected date navigation. Existing API is GET-only, so event creation/editing is unavailable. |
| `/teacher/classrooms` | Search/status filter, create/edit dialogs, four fixed tabs, scoped roster and academic detail, activities and announcements. No manual enrollment/transfer controls. |
| `/teacher/assignments` | Assignment create/edit/preview with math rendering; exam draft/publish/close flow, class selection, and valid published question-source selection. |
| `/teacher/materials` | Contract-compliant upload validation, authenticated download, confirmation before revoke, real file metadata and status. |
| `/teacher/grading` | Submission and scored-result lists, supported class/assignment/status query filters, MathRenderer answer and MathEditor feedback, zero-safe score entry with actual maximum. |
| `/teacher/analytics` | API metrics, mastery bars, difficult topics, scoped alerts and individual interventions. Bulk resolve is scoped to the selected class. |
| `/teacher/ai-assistant` | Existing authenticated AI endpoint and modes, class context, math rendering, human-review notice, explicit non-AI draft/unavailable labeling. |
| `/teacher/support` | Existing self-service ticket form/list/detail/reply, pagination, localized status/category and closed-ticket handling. |

There are no additional Teacher profile, notification, settings, or report routes in the current Teacher shell. `AuthGate` authorization and the existing route paths were preserved.

## Findings and corrections

- The old shell used its own layout treatment and had navigation overflow risks. The new shell uses the shared Admin/Content shell classes, scrollable left-aligned navigation, mobile drawer, breadcrumb, account menu, and Teacher-scoped responsive styles.
- Classroom/summary endpoints return different DTO shapes (`id`/`assignmentCount` versus `classroomId`/`activeAssignmentsCount`); each page now binds the DTO it actually requests.
- The old schedule flow attempted to merge unsupported assignment routes. It now consumes the actual scoped schedule DTO and does not offer CRUD without a backend contract.
- Announcement creation uses `body`; class roster and academic-detail views use the current backend field names and authorization endpoints.
- Exam creation requires a published assessment source, but the frontend had no source picker. A read-only authenticated endpoint now lists published assessments with questions; it accounts for both direct and composed question links and provides a safe title fallback. It adds no schema or migration.
- Submission results omitted assignment maximum score and returned unscored rows as grades. Backend DTO mapping now includes `AssignmentId`, actual `MaxScore`, status, and only scored grade rows; score `0` remains valid.
- Alert actions now resolve only alerts displayed for the selected class; status labels are localized across Teacher views.
- Material upload aligns client MIME/size checks with the existing server constraints. Downloads use the authenticated fetch helper.

No Admin, Content, Student, authorization gate, schema, migration, or database records were changed. Existing server-side ownership checks remain authoritative.

## Validation

- `git diff --check`: passed after final edits.
- Frontend: `bun run build` passed; Vite reports the existing large JavaScript chunk advisory (>500 kB).
- Backend: `dotnet build StudyAI.sln --no-restore` passed (0 errors, 16 nullable/obsolete warnings; warnings are in existing Teacher materials, Content, and Student code).
- No test suites, SQL Server checks, database integration tests, migrations, or runtime API smoke tests were run.

## Local runtime checks

1. Start the existing API and Vite frontend on Windows with the existing SQL Server configuration.
2. Sign in as Teacher and visit all nine routes directly, then use back/forward, mobile navigation, and account/logout controls.
3. Verify class/roster scope, student academic detail, assignment create/edit, exam source creation and lifecycle, grading including score zero, materials upload/download/revoke, alert resolution/intervention, AI response/unavailable handling, and support ticket reply against real records.
4. Confirm student-facing schedule/assignment state reflects teacher-side changes where existing workflows synchronize it.
5. Confirm Admin, Content, and Student screens remain unchanged.

## Remaining limitations

- Schedule exposes only `GET /api/v1/teacher/workspace/schedule`; schedule event CRUD is not implemented because the backend has no supported contract.
- SQL Server-backed runtime behavior and real-data authorization flows require Local validation; Cloud did not perform those checks.
- The Vite production build reports the existing large JavaScript chunk advisory (>500 kB).
