# STUDY_AI — Tiến độ hiện hành (2026-11-29)

- **Baseline Git**: `e66af215` (sau `4dc665bb` + `68d927a4`).
- **Admin đã xong (giữ nguyên)**:
  - Authentication (`auth.ts`, `AuthGate.tsx`), Dashboard (`App.tsx`), Quản lý người dùng (`UserManagement.tsx`), Phân quyền Read-only RBAC (`PermissionsManagement.tsx`, `?view=permissions`).
- **Admin mới triển khai theo `ROLE_MASTER_PLAN.md`**:
  - **Nhóm A**: Thống kê (`StatisticsManagement.tsx`, `?view=statistics`), API & Model AI (`AiManagement.tsx`, `?view=ai`), mở rộng 9 mục menu & deep-link routing (`App.tsx`).
  - **Nhóm B**: Hỗ trợ (`SupportManagement.tsx`, `?view=support`), Nhật ký (`AuditLogsManagement.tsx`, `?view=audit`), Cài đặt (`SystemSettingsManagement.tsx`, `?view=settings` với optimistic concurrency `version` / `409 Conflict`).
  - **Nhóm C (Proposal-only)**: Gói đăng ký (`SubscriptionsManagement.tsx`, `?view=subscriptions` — chỉ hiển thị bố cục đề xuất, không tạo dữ liệu/giá/giao dịch giả).
- **Kiểm tra gần nhất**: `cd frontend; bun run build` **PASS** (0 lỗi).
- **Bước tiếp theo**: Kiểm tra trực quan trên trình duyệt và gửi phương án Backend Gói đăng ký để duyệt riêng khi cần.
- **Lưu trữ lịch sử**: `docs/archive/PROGRESS_HISTORY_20261129.md`.
