# Current state audit (historical baseline; prior findings preserved)

> This file records the initial/baseline investigation and retains its historical findings. Its `IN PROGRESS` statements describe that earlier audit snapshot, not current source completion. The current P00–P06/P12 source status and Local verification boundary are recorded in [`PROGRESS.md`](PROGRESS.md) and [`CLOUD_FINAL_HANDOFF.md`](CLOUD_FINAL_HANDOFF.md).

Date: 2026-12-13. Branch: `feature/unified-course-content-management`, baseline `12d0d3283477be16db8124fb23cdf66a4b4bbd8c`.

## 1. Prior Workspace Database Inventory (unverified)
- `classrooms`: 15 | `classroom_students`: 30
- `teacher_courses`: 15 (`ClassroomId IS NOT NULL`: 4) | `course_enrollments`: 1
- `assignments`: 36 | `assignment_submissions`: 30 | `teacher_exams`: 11
- `classroom_materials`: 7 | `classroom_announcements`: 0 | `classroom_alerts`: 0

## 2. Backend Consumers & Authorization Findings
- **Course & Classroom Models:** `TeacherCourse` (`Models/TeacherCourse.cs`), `Classroom`, `ClassroomStudent`, `Assignment`, `AssignmentSubmission`, `ClassroomAlert` (`Models/ClassroomEntities.cs`), `TeacherExam`, `ClassroomMaterial`, `ClassroomAnnouncement` (`Models/TeacherWorkspaceEntities.cs`).
- **Course Moderation & Teacher Expertise:**
  - At baseline, `AdminCoursesController` (`Features/Admin/AdminCoursesController.cs`) duplicated course review at `/api/v1/admin/courses`; this endpoint has since been retired in favor of `/api/v1/content/courses`.
  - `AdminTeachersController` (`Features/Admin/AdminTeachersController.cs`) is `[Authorize(Policy = "AdminOnly")]` and manages `TeacherProfile` + Teacher account CRUD.
  - `TeacherCoursesController` (`Features/Teacher/TeacherCoursesController.cs`) currently allows `[HttpPost("{id}/publish")]` (`PublishAsync`) directly by Teacher, bypassing moderation.
- **Teaching & Student Workspace Consumers of `ClassroomId` / `ClassroomStudents`:**
  - `CourseFinanceService.cs`, `TeacherClassroomsService.cs`, `TeacherStudentsService.cs`, `TeacherAssignmentsService.cs`, `TeacherSubmissionsService.cs`, `TeacherAnalyticsService.cs`, `TeacherWorkspaceService.cs`, `TeachingRecommendationService.cs`, `ClassroomExamsService.cs`, `StudentPracticeService.cs`, `StudentWorkspaceService.cs`, `AdminDashboardService.cs`, `AdminTeachersService.cs`.
- **Frontend Consumers:**
  - `App.tsx` + `AdminCoursesManagement.tsx` (Admin course moderation), `TeacherShell.tsx` + `TeacherClassroomsPage.tsx` + `TeacherCoursesPage.tsx` (separate Classroom & Course flows), `StudentShell.tsx` + `StudentWorkspace.tsx` + `StudentSelfServicePages.tsx` + `StudentCoursesPage.tsx` (class code join + separate course catalog).
- Additional targeted search found direct Classroom references in `Data/StudyAIDbContext.cs`, `Common/Authorization/Permissions.cs`, `RolePermissionMap.cs`, `IApplicationDbContext.cs`, `TeacherSubmissionsService.cs`, `TeacherAnalyticsController.cs`, `TeacherManagementService.cs`, `StudentAssessmentService.cs`, and `StudentWorkspaceController.cs`. Treat this as an inventory to expand, not an exhaustive proof.
- Migration history includes `20261111072919_AddClassroomsAndAssignments` and `20261210065038_AddTeacherCourseClassroomLink`; add new forward migrations only, never edit historical migrations already applied elsewhere.
- Existing FE test `frontend/src/admin-rebuild-v2.test.tsx` asserts Admin course approval; update the test and coverage for manager-only review.
- Math 12 self-study uses independent content/curriculum surfaces and must continue without course enrollment requirements.

## 3. Official payment-provider comparison (research as of 2026-12-13)

| Provider | Personal account and onboarding | Safe sandbox | Cost evidence | Fit for AITutor now |
|---|---|---|---|---|
| **SePay** | Its official pricing FAQ says it connects personal and business bank accounts. | Isolated Test Mode supports simulated transactions and webhook delivery without affecting live balances. | Official pricing page has a Free tier with 50 incoming transactions/month and webhook/API; overage terms and the applicable account plan must be confirmed in-account. A separate eShop pricing section also exists, so do not assume it is the relevant integration price. | **Preferred provisional provider** for bank-transfer collection and webhook confirmation, if onboarding confirms the documented free tier and account terms. It is a bank notification/collection flow, not a card/e-wallet checkout gateway. |
| **payOS** | Official docs allow an individual/household account after identity verification. | No isolated sandbox; their integration test instructions use the production API and real small transfers. | Official pricing pages advertise free quotas and per-order plans; verify current account quotation. | Good future option if a gateway checkout UX is needed, but sandbox restriction conflicts with this task's no-live-money requirement. |
| **VietQR API** | Account creation, bank linking, merchant/API configuration and provider-issued credentials are required. | Official workflow supports Test Callback to simulate payment; GoLive follows acceptance. | No verified applicable price in retrieved official docs. | Viable alternative pending written eligibility, cost and callback-signature details. QR image alone is not proof of payment. |
| **MoMo** | M4B sign-up asks for legal/business details; production keys require a verified company account and technical approval. | Official sandbox/testing credentials are available after registration. | No verified applicable price in retrieved official docs. | Sandbox is useful, but production account requirement is a mismatch if AITutor needs an individual account. |
| **VNPAY** | Its official merchant FAQ requires legal service and registration documentation for organizations/households. | Official sandbox merchant self-registration and test payment flow are documented. | No verified applicable price in retrieved official docs. | Technically testable; production onboarding and fees need merchant confirmation. |

Sources (official): [SePay pricing](https://sepay.vn/bang-gia.html), [SePay sandbox](https://docs.sepay.vn/test-mode.html), [SePay webhooks](https://docs.sepay.vn/tich-hop-webhooks.html), [payOS test environment](https://payos.vn/docs/moi-truong-test/), [payOS account verification](https://payos.vn/docs/huong-dan-su-dung/xac-thuc-to-chuc/), [VietQR workflow](https://api.vietqr.vn/en), [VietQR callback](https://api.vietqr.vn/vi/api-vietqr-callback), [MoMo merchant profile](https://developers.momo.vn/v3/vi/docs/payment/onboarding/merchant-profile/), [MoMo integration steps](https://developers.momo.vn/v3/docs/payment/onboarding/integration-process/), [VNPAY merchant FAQ](https://doitac.vnpay.vn/hdsd/pages/hdsd-merchant-omni/faq.html), [VNPAY sandbox integration](https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html).

**Decision:** implement a provider-neutral webhook and adapter, with SePay as the first supported provider only after checking the exact account configuration and subscription price. Do not initiate a live transfer for validation. Payment status is driven only by an authenticated and validated provider event (not browser redirect, QR generation, or learner-submitted evidence). Deduplicate provider transaction IDs and credit the existing wallet/ledger once in a DB transaction. Teacher withdrawals and payouts remain disabled. Do not change settlement/refund policy.

## 4. Safety and inheritance notes
- The row counts above are historical notes only: query, timestamp, connection target and DB identity evidence were not available for Codex verification. Treat them as planning hints, not facts.
- The uncommitted migration was revised in this run and remains unapplied: each legacy Classroom without a linked Course is represented by a draft Course requiring Content Manager review; original rosters remain in `classroom_students` and are not copied into financially meaningful `CourseEnrollment`; teaching-content references move only where exactly one Course is linked. Ambiguous rows retain their original Classroom reference for audited resolution. Validate counts and history in an isolated database before rollout; never apply to `StudyAIDb` without authorization.
- Several source files and the model snapshot were already dirty when Codex resumed. Preserve those edits; establish focused compile and migration-model evidence before accepting them.

## 4. Specification Truncation Note
Both supplied specification attachments end mid-sentence (`...` in SQL Server migration testing and `Production phải từ ch...`). Missing criteria were not fabricated; implementation follows all explicit rules in the available text.

## 5. P00 Verification Status — historical baseline
At the time of this baseline note, route, FK, index, schedule/exam/assessment, PERF01–PERF05 and frontend-consumer mapping were still listed as audit actions. The current source checkpoint supersedes that interim status for P00–P06/P12. Historical database counts above remain unverified. Actual migration, SQL integration and production-account verification still require Local execution against the explicitly authorized targets described in `CLOUD_FINAL_HANDOFF.md`; do not modify production data.

## 6. Execution-order resume source findings (2026-12-13)

Verified against current source at `5abaf37e`:

| Surface | Current source | Finding / disposition |
|---|---|---|
| Teacher course authoring | `Features/Teacher/TeacherCoursesController.cs`, `TeacherCoursesService.cs` | Draft/create/update/submit exist. `/publish` is an exposed route but service always returns Conflict; remove the misleading bypass route in P03 and update route contract. Course validation and stored lifecycle currently use string states. |
| Course moderation | `Features/Content/ContentCoursesController.cs`; baseline duplicate `Features/Admin/AdminCoursesController.cs` | Content API is role `content`; duplicate `/admin/courses` was also role `content` and has been retired. Service audit events were renamed to `content_approve_course` / `content_reject_course`. |
| Professional teacher oversight | `Features/Content/ContentTeachersController.cs` | Dedicated Content API uses role `content` and read/update only. `Features/Admin/AdminTeachersController.cs` retains admin account/profile CRUD. Separate business oversight from account lifecycle in later P04/P07/P08; exact service side effects need review. |
| Content staff policies | `Program.cs` | `ContentAdminOnly` permits `admin`, `content_admin`, `content`; moderation controllers currently use explicit `content`, avoiding implicit Admin-only approval. Confirm role naming/claim mapping and preserve least privilege. |
| FE moderation | `frontend/src/AdminCoursesManagement.tsx`, `frontend/src/content/ContentShell.tsx` | Component is mounted in Content Manager shell and calls `/api/v1/content/courses`; despite stale component name, no current Admin shell usage was found in targeted search. |
| Route contract | `ControllerRouteDiscoveryTests.cs` | Updated to expect Content Manager routes and no teacher `/publish` or `/admin/courses` review endpoints. |
| Historical integration failures | `DATABASE_REGRESSION_REPORT.md`; `full-remediation-integration-final.trx` | The PRE00 report says 289/313 with 24 failures, but the currently preserved full-remediation TRX is a different run (305/312, 7 failed). All seven failures are `FinancialConcurrencyIntegrationTests` (5), `FinancialSchemaIntegrationTests` (1), and `StudentWalletEntitlementIntegrationTests` (1); each stopped at `EnsureSafeTestDatabase` because the explicit test connection setting was missing and still names the obsolete `StudyAIDb_E2E` contract. The seven-test isolated financial TRX is 7/7. Other preserved targeted TRX files include separate historical assertion/data drift: legacy context expected a retired “published content” phrase; Math12 dataset expected chapter counts 1594 vs 1694 across two different runs. These artifacts do not supply the test-level list for the reported 24/313 run, so the exact 24 remain unclassified until its original TRX/log is located. Current moderation integration test passes 1/1 using the fixture-owned ephemeral Clean GUID DB. |

Historical baseline status (superseded): P00 remained IN PROGRESS at this point in the original audit. Subsequent source work and the current checkpoint are tracked in `PROGRESS.md`; this historical matrix is not a current blocker. No database was queried or changed in this source audit.
