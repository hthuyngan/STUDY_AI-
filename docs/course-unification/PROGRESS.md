# Course unification and payment integration progress

Updated: 2026-12-13.
Branch: `feature/unified-course-content-management` (from `12d0d3283477be16db8124fb23cdf66a4b4bbd8c`).

## Completed by Antigravity (Single-Writer)

1. **Targeted Audit (`00_CURRENT_STATE_AUDIT.md`)**:
   - Inventoried `StudyAIDb` course/classroom row counts (`classrooms=15`, `classroom_students=30`, `teacher_courses=15`, `assignments=36`, `teacher_exams=11`, `classroom_materials=7`) via read-only SQL.
   - Mapped all backend/frontend `ClassroomId` consumers, Admin/Content Manager RBAC boundaries, and payment provider candidates.
2. **Unified Course Aggregate & Migration (`20261212173657_UnifyCourseAggregate`)**:
   - Extended `TeacherCourse` (`LearningObjectives`, `MaxStudents`, `StartDate`, `EndDate`, `ScheduleJson`, `LegacyClassroomId`) and added `CourseId` FK/indexes on `Assignment`, `TeacherExam`, `ClassroomMaterial`, `ClassroomAnnouncement`, and `ClassroomAlert`.
   - Added idempotent SQL backfill in `UnifyCourseAggregate.Up()` mapping legacy classrooms, enrollments, assignments, exams, materials, announcements, and alerts to `TeacherCourse` / `CourseEnrollment`.
   - Updated `CourseFinanceService.EnrollAsync` (capacity check, no `ClassroomStudent` creation), `ClassroomExamsService`, `StudentPracticeService`, `TeacherAssignmentsService`, `TeacherWorkspaceService`, and retired `POST /api/v1/learner/workspace/classrooms/join` (`410 Gone`).
3. **Content Manager Moderation & RBAC**:
   - Created `ContentCoursesController` (`/api/v1/content/courses`, `[Authorize(Roles = "content")]`) and `ContentTeachersController` (`/api/v1/content/teachers`, `[Authorize(Roles = "content")]`).
   - Removed Admin course approval access (`AdminCoursesController` restricted to `content` role) and blocked Teacher self-publish bypass.
4. **SePay Incoming Payment Integration**:
   - Implemented `SePayWebhookPayload`, `SePayWebhookSecurity` (constant-time `Apikey` verification + `TransferReference` extraction), `FinancialService.ProcessSePayWebhookAsync` (idempotent, serializable, amount/account/expiry/late-transfer safe), `POST /api/v1/payments/webhooks/sepay`, `GET /api/v1/payments/admin/withdrawals` (masked PII), and `GET /api/v1/payments/admin/provider-status`.
   - Live teacher payouts remain disabled (`livePayoutEnabled = false`); Demo mode remains gated to `Demo`/`Testing` on isolated DBs.
5. **Frontend Updates**:
   - Removed Admin course moderation from `App.tsx`, mounted `AdminCoursesManagement` (`/api/v1/content/courses`) in `ContentShell.tsx`, removed standalone `Lớp học` from `TeacherShell.tsx`, updated `TeacherCoursesPage.tsx` (removed classroom link, added `maxStudents` & `learningObjectives`, submit to Content Manager), added wallet shortfall link in `StudentCoursesPage.tsx`, and added 5s order polling in `StudentWalletPage.tsx`.
6. **Isolated Clean DB Validation**:
   - Migration rehearsal + `DBCC CHECKDB` / `DBCC CHECKCONSTRAINTS`: passed on `StudyAIDb_Clean_06dae3c3468445be981eccea875eb26b`.
   - Backend unit tests: **48/48 passed**.
   - Backend SQL integration tests: **9/9 passed** on `StudyAIDb_Clean_8cfb31ffefbc4720aedb999f7cfafff2`.
   - Frontend `typecheck`, `lint` (0 errors), `vitest` (**23/23 passed**), `vite build`: all passed.

## Production Rollout Gates
- Configure `PaymentProviders:SePay:Enabled=true`, `PaymentProviders:SePay:ApiKey`, and `PaymentProviders:SePay:ExpectedAccountNumber` in secure environment/secret store before enabling live webhook settlement.
- Apply `20261212173657_UnifyCourseAggregate` via controlled EF CLI after a verified backup of `StudyAIDb`.
- Live teacher payouts remain disabled (`LIVE NOT VERIFIED`).
