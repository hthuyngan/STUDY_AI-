# BACKEND FINDINGS TRACEABILITY — ADMIN V2 (ROUND 01)

| RF | Root Cause / Gap | File & Vị trí | Commit SHA | API Liên quan | Test Case | Kết quả | Trạng thái |
|---|---|---|---|---|---|---|---|
| RF01 | Thiếu test riêng cho 2 endpoint mới | `AdminUserManagementIntegrationTests.cs` | `91243c62` | `GET /api/v1/admin/users/{id}/wallet`, `/subscriptions` | 4 tests mới | 4/4 PASS | **PASS** |
| RF02 | Thiếu `POST admin/plans` & sửa `Name` | `SubscriptionsController.cs`, `SubscriptionsService.cs` | `619cd27e` | `POST /api/v1/subscriptions/admin/plans`, `PUT .../plans/{id}` | `AdminSubscriptionsIntegrationTests` | 1/1 PASS | **PASS** |
| RF03 | Chưa kiểm thử end-to-end luồng tài chính | `PaymentsController.cs`, `AdminPaymentsIntegrationTests.cs` | `096da175` | `PUT .../bank-account`, `POST .../orders`, `.../review` | `AdminPaymentsIntegrationTests` | 1/1 PASS | **PASS** |
| RF04 | Chưa có entity & workflow duyệt khóa học | `TeacherCourse.cs`, `AdminCoursesController.cs`, `TeacherCoursesController.cs` | `4df05cb3` | `GET/POST/PUT /api/v1/teacher/courses`, `GET/POST /api/v1/admin/courses/*`, `GET /api/v1/student/courses` | `AdminCoursesIntegrationTests` | 1/1 PASS | **PASS** |
| RF05 | Route thực tế là `api/v1/admin/ai/providers` | `AdminAiProvidersController.cs`, `AiChatController.cs` | `f8b160be` | `GET/PUT/POST /api/v1/admin/ai/providers/*` | `AiProvider*`, `AiChat*` | 13/13 PASS (Mock) | **PASS (Mock) / BLOCKED (Live)** |
| RF06 | `dotnet-ef` cần `DOTNET_ROOT`; guard yêu cầu `StudyAIDb_Clean_{GUID}` | `DatabaseSafetyGuard.cs` | `4df05cb3` | N/A | `FinancialConcurrencyIntegrationTests`, `FinancialSchemaIntegrationTests` | 6/6 PASS | **PASS** |
