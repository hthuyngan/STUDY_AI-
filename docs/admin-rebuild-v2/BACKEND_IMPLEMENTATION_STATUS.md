# BACKEND IMPLEMENTATION STATUS — ADMIN V2

| Module | Trạng thái | Ghi chú |
|---|---|---|
| RF01 (BE01) — User Management | **PASS** | `GET /api/v1/admin/users/{userId}/wallet` và `subscriptions` đã có integration tests riêng (4/4 PASS, commit `91243c62`). |
| RF02 (BE03) — Subscription Management | **PASS** | Đã bổ sung `POST /api/v1/subscriptions/admin/plans` và sửa tên gói trong `PUT /api/v1/subscriptions/admin/plans/{id}` (`619cd27e`). |
| RF03 (BE04) — Finance Management | **PASS** | Đã kiểm thử end-to-end cấu hình ngân hàng, VietQR, nạp ví, xác nhận, idempotency, đối soát và audit (`096da175`). |
| RF04 (BE05) — Teacher Course Approval | **PASS** | Đã triển khai `TeacherCourse`, migration `AddTeacherCoursesApproval`, `TeacherCoursesController`, `StudentCoursesController`, `AdminCoursesController` (`4df05cb3`). |
| RF05 (BE06) — AI Provider & Student Integration | **PASS (Mock) / BLOCKED (Live)** | 13/13 integration tests AI Provider & AI Chat PASS với mock provider. Live AI test BLOCKED do thiếu API Key thật. |
| RF06 (BE07) — SQL Verification & Integration | **PASS** | Đã khắc phục `dotnet-ef` (`DOTNET_ROOT="C:\Program Files\dotnet"`) và chạy 6/6 Financial tests trên `StudyAIDb_Clean_{GUID}` PASS. |
