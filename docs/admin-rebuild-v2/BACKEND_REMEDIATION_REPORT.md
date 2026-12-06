# BACKEND REMEDIATION REPORT — ADMIN V2 (ROUND 01)

- **Branch:** `feature/admin-v2-backend`
- **Verdict:** **BACKEND READY FOR CLOUD** (Live AI smoke test ghi nhận **BLOCKED** do thiếu API Key thật).

## Tóm tắt kết quả theo từng RF
1. **RF01 (User Management):** Bổ sung 4 integration tests cho `GET /api/v1/admin/users/{userId}/wallet` (không tạo ví khi GET, phân trang ledger) và `GET /api/v1/admin/users/{userId}/subscriptions` (4/4 PASS, commit `91243c62`).
2. **RF02 (Subscription Management):** Đối chiếu `SubscriptionsManagement.tsx` & `subscriptionApi.ts` với `SubscriptionsController`. Bổ sung `POST /api/v1/subscriptions/admin/plans` (tạo gói mới) và `Name` trong `PUT /api/v1/subscriptions/admin/plans/{id}` (commit `619cd27e`).
3. **RF03 (Finance Management):** Đối chiếu `PaymentsManagement.tsx` với `PaymentsController`. Kiểm thử end-to-end bank config, tạo đơn nạp ví, VietQR, báo chuyển khoản, Admin confirm, idempotency, đối soát và audit (commit `096da175`).
4. **RF04 (Teacher Course Approval):** Tạo entity `TeacherCourse`, migration `20261206155921_AddTeacherCoursesApproval`, `TeacherCoursesController`, `StudentCoursesController`, `AdminCoursesController` (list, detail, approve, reject có lý do, audit log, concurrency, RBAC) + `AdminCoursesIntegrationTests` (commit `4df05cb3`).
5. **RF05 (AI Provider & Student Integration):** Xác minh route thực tế là `/api/v1/admin/ai/providers` (`AdminAiProvidersController`). 13/13 integration tests AI Provider & AI Chat PASS với mock provider. **LIVE AI TEST BLOCKED** do không có API Key thật.
6. **RF06 (SQL Test Environment):** Khắc phục `dotnet-ef` bằng `DOTNET_ROOT="C:\Program Files\dotnet"`. Chạy 6/6 `FinancialConcurrencyIntegrationTests` & `FinancialSchemaIntegrationTests` trên `StudyAIDb_Clean_{GUID}` PASS.
