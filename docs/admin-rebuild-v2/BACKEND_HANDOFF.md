# BACKEND HANDOFF — ADMIN V2

- **Branch:** `feature/admin-v2-backend`
- **Base Commit:** `9f843ee4f9f47e741be5e952a41e37527fa13751`
- **BE01 Commit:** `04beefec` (`feat(be01): add admin user wallet and subscription detail endpoints`)

## Tóm tắt triển khai
- **BE01 (User Management):** Bổ sung `GET /api/v1/admin/users/{userId}/wallet` (không tự tạo ví khi GET) và `GET /api/v1/admin/users/{userId}/subscriptions` (trả về gói active + lịch sử mua phân trang). `UpdateUserStatusAsync` đã có bảo vệ không tự khóa, không khóa admin cuối, thu hồi session và ghi audit log.
- **BE02 (RBAC Regression):** Giữ nguyên toàn bộ `[Authorize(Policy = "AdminOnly")]` / `[Authorize(Roles = "admin")]` trên các controller Admin.
- **BE03 (Subscription Management):** `SubscriptionsController` đã có đầy đủ `GET /api/v1/subscriptions/admin`, `PUT /api/v1/subscriptions/admin/plans/{id}`, `POST /api/v1/subscriptions/admin/requests/{id}/review`, `POST /api/v1/subscriptions/admin/users/{userId}/subscription`.
- **BE04 (Finance Management):** `PaymentsController` đã có đầy đủ `admin/orders`, `admin/late-transfers`, `admin/orders/{id}/review`, `admin/audit`, `admin/bank-account`, `admin/reconciliation`.
- **BE05 (Teacher Course Approval):** Ghi nhận `StudyAIDb` hiện mô hình hóa lớp học giáo viên qua bảng `classrooms` (`TeacherClassroomsController`), chưa có bảng `courses` riêng.
- **BE06 (AI Provider & Student Integration):** `AdminAiProvidersController` và `AiChatController` đã kết nối qua `IAiTutorService` với xử lý 429/network error.
- **BE07 (SQL Verification & Integration):** `StudyAIDb` (`.\SQLEXPRESS`) có 71 bảng, migration mới nhất `20261205100000_AddRefundRequestsFoundation`.
