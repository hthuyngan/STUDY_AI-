# STUDY_AI — Tiến độ hiện hành (2026-11-29)

- **Baseline Git**: `cc1e75bc` (sau `68399e1f`).
- **Finalize Support Module**: Bổ sung `GET /api/v1/admin/support/tickets/stats` thống kê toàn bộ dữ liệu hỗ trợ (`total`, `openCount`, `repliedCount`) hiển thị trên cả `StatisticsManagement.tsx` và `SupportManagement.tsx`; chuẩn hóa thông báo lỗi SMTP/email rõ ràng (không lộ cấu hình nhạy cảm, giữ nguyên nội dung soạn thảo khi retry); giữ nguyên `SupportRequestForm.tsx`.
- **Simplify Support Module**: Tối giản `SupportManagement.tsx` (Tổng yêu cầu / Chưa phản hồi / Đã phản hồi, tìm kiếm, lọc trạng thái, phân trang, gửi email phản hồi); bổ sung `SupportRequestForm.tsx` dùng chung cho các role; tích hợp `SmtpSupportEmailService` ở Backend (chỉ đánh dấu đã phản hồi sau khi SMTP chấp nhận gửi, giữ `clientMessageId` chống gửi trùng).
- **Admin Final Remediation (`docs/handoff/REVIEW.md`)**: Đã sửa đủ 5 findings (2 P1, 3 P2): `roleDistribution` DTO (`name/key/count/percentage/color`), phân công & lọc `assignedTo` trong Support, bỏ fallback `activeUsers` ở biểu đồ hoạt động, giữ `clientMessageId` ổn định khi retry, và bổ sung runtime response validation cho các API Admin mới.
- **Admin đã xong (giữ nguyên)**:
  - Authentication (`auth.ts`, `AuthGate.tsx`), Dashboard (`App.tsx`), Quản lý người dùng (`UserManagement.tsx`), Phân quyền Read-only RBAC (`PermissionsManagement.tsx`, `?view=permissions`).
- **Admin mới triển khai theo `ROLE_MASTER_PLAN.md`**:
  - **Nhóm A**: Thống kê (`StatisticsManagement.tsx`, `?view=statistics`), API & Model AI (`AiManagement.tsx`, `?view=ai`), mở rộng 9 mục menu & deep-link routing (`App.tsx`).
  - **Nhóm B**: Hỗ trợ (`SupportManagement.tsx`, `?view=support`), Nhật ký (`AuditLogsManagement.tsx`, `?view=audit`), Cài đặt (`SystemSettingsManagement.tsx`, `?view=settings` với optimistic concurrency `version` / `409 Conflict`).
  - **Nhóm C (Proposal-only)**: Gói đăng ký (`SubscriptionsManagement.tsx`, `?view=subscriptions` — chỉ hiển thị bố cục đề xuất, không tạo dữ liệu/giá/giao dịch giả).
- **Kiểm tra gần nhất**: `cd frontend; bun run build` **PASS** (0 lỗi).
- **Bước tiếp theo**: Kiểm tra trực quan trên trình duyệt và gửi phương án Backend Gói đăng ký để duyệt riêng khi cần.
- **Lưu trữ lịch sử**: `docs/archive/PROGRESS_HISTORY_20261129.md`.
