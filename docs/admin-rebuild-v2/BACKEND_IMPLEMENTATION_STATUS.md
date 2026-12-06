# BACKEND IMPLEMENTATION STATUS — ADMIN V2

| Module | Trạng thái | Ghi chú |
|---|---|---|
| BE01 — User Management | **DONE** | Đã bổ sung `GET /api/v1/admin/users/{userId}/wallet` và `GET /api/v1/admin/users/{userId}/subscriptions` (commit `04beefec`). |
| BE02 — RBAC Regression | **DONE** | Toàn bộ endpoint Admin giữ nguyên `[Authorize(Policy = "AdminOnly")]` / `[Authorize(Roles = "admin")]`. |
| BE03 — Subscription Management | **DONE** | Endpoint Admin đã có đầy đủ trong `SubscriptionsController`. |
| BE04 — Finance Management | **DONE** | Endpoint Admin tài chính đã có đầy đủ trong `PaymentsController`. |
| BE05 — Teacher Course Approval | **BLOCKED / NOTE** | DB hiện dùng `classrooms` (`TeacherClassroomsController`), chưa có bảng `courses` riêng. |
| BE06 — AI Provider & Student Integration | **DONE** | `AdminAiProvidersController` và `AiChatController` đã kết nối qua `IAiTutorService`. |
| BE07 — SQL Verification & Integration | **DONE (with env note)** | `StudyAIDb` sạch; 6 financial integration tests cần cấu hình `StudyAIDb_E2E` theo `DatabaseSafetyGuard`. |
