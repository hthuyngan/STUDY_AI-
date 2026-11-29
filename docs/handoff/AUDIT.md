# AI Tutor — Backend Admin Audit & Handoff cho Codex

> Ngày: 2026-11-29 | Phạm vi: Phần Admin còn lại trên Backend (`StudyAI.Api`), giữ nguyên Dashboard, Auth, Quản lý người dùng và Phân quyền đã triển khai ở Frontend mới.

## 1. Danh sách chức năng thực tế

### Đã hoàn thành (giữ nguyên)
- **Authentication**: Login, Refresh, Logout, Me (`AuthGate.tsx`, `auth.ts`).
- **Tổng quan (Dashboard)**: `GET /api/v1/admin/dashboard`, `GET /api/v1/admin/analytics` (`App.tsx`).
- **Quản lý người dùng**: CRUD, đổi role/status, reset password, revoke sessions (`UserManagement.tsx`).
- **Phân quyền (Read-only RBAC)**: `GET /api/v1/admin/roles` (`PermissionsManagement.tsx`).

### Chức năng Admin còn lại (theo yêu cầu & thực tế Backend)
| Nhóm | Trạng thái Backend | Ghi chú thực tế |
|---|---|---|
| **1. API & Model AI** | Có một phần | Xem cấu hình provider/model hiện tại, thống kê usage/cost, log gọi AI, bật/tắt 4 feature AI (`tutor`, `hints`, `error_analysis`, `learning_path`), xem chi phí & tối ưu (`ai-cost`), chạy/xem benchmark (`benchmark/run`, `benchmark/latest`). **Không có CRUD API key hay đổi model runtime.** |
| **2. Gói đăng ký (Subscriptions)** | **Chưa có** | `AdminMetricsDto.SubscriptionsModuleAvailable = false`; không có controller/model/service quản lý gói đăng ký. |
| **3. Giao dịch (Transactions / Billing)** | **Chưa có** | Không có controller/model/service giao dịch, thanh toán hay hóa đơn. |
| **4. Hỗ trợ người dùng (Support Tickets)** | **Đầy đủ** | Danh sách ticket (lọc status, category, priority, search, assignedTo, phân trang), chi tiết ticket + hội thoại, cập nhật status/priority/category/assignee, phản hồi ticket (`AdminSupportController`). |
| **5. Nhật ký hệ thống (Audit Logs)** | **Đầy đủ** | `GET /api/v1/admin/audit-logs` (lọc `action`, `targetId`, phân trang) và `GET /api/v1/admin/operations/audit-logs` (lọc `action`, `targetType`, phân trang). |
| **6. Cấu hình hệ thống (System Settings)** | **Đầy đủ** | Đọc & cập nhật `OperationalSettingsDto` lưu DB `SystemSettings` (`id="global"`), có optimistic concurrency qua `version` và tự ghi `StaffAuditLog`. |
| **7. Chức năng Admin khác** | **Có sẵn** | (a) **Thông báo hệ thống** (`AdminAnnouncementsController`: CRUD + lọc status/audience/search); (b) **Quản lý Giáo viên** (`AdminTeachersController`: CRUD + KPIs); (c) **Vận hành & Sức khỏe hệ thống** (`AdminSystemController`: `/system/health`; `AdminOperationsController`: `/operations/health`, `/content-quality`, `/data-consistency`, `/data-consistency/repair`); (d) **Báo cáo học tập** (`AdminDashboardController`: `GET /api/v1/admin/reports`). |

---

## 2. API Contract (Tóm tắt chính xác theo Backend)

Tất cả endpoint dưới đây yêu cầu Bearer JWT với role `admin` (`AdminOnly` hoặc `Roles = "admin"`).

### A. API & Model AI (`AdminAiController`, `AdminOperationsController`)
- `GET /api/v1/admin/ai/status` -> `{ enableTutor, enableHints, enableErrorAnalysis, enableLearningPath, providerName, modelName, reasoningModelName, fallbackModelName, isConfigured }`
- `POST /api/v1/admin/ai/feature-toggle` body `{ feature: "tutor"|"hints"|"error_analysis"|"learning_path", enabled: boolean }` -> `{ message, config }`
- `GET /api/v1/admin/ai/usage-stats?userId=&from=&to=` -> `{ totalRequests, totalInputTokens, totalOutputTokens, estimatedTotalCostUsd, averageLatencyMs, successCount, errorCount, fallbackCount, rateLimitCount, timeoutCount, dailyBudgetUsd, budgetWarning, featureBreakdown, modelBreakdown, dailyCostBreakdown }`
- `GET /api/v1/admin/ai/logs?limit=50` (clamp 1..200) -> `AiUsageLogItemDto[]` (`id, userId, feature, provider, model, inputTokens, outputTokens, estimatedCostUsd, latencyMs, status, errorMessage, createdAt`)
- `GET /api/v1/admin/operations/ai-cost?days=30` -> `{ period, totalTokens, promptTokens, completionTokens, estimatedCostUsd, averageLatencyMs, totalAiRequests, successRate, usageByFeature[], optimizationRecommendations[] }`
- `GET /api/v1/admin/operations/benchmark/latest` & `POST /api/v1/admin/operations/benchmark/run` -> `AiQualityBenchmarkReportDto`

### B. Hỗ trợ người dùng (`AdminSupportController` — `/api/v1/admin/support/tickets`)
- `GET /api/v1/admin/support/tickets?status=&category=&priority=&search=&assignedTo=&page=1&pageSize=20` -> `{ items: SupportTicketSummaryDto[], page, pageSize, total, totalPages }`
  - `category`: `ACCOUNT | TECHNICAL | AI_TUTOR | LEARNING_CONTENT | SUBSCRIPTION | OTHER`
  - `priority`: `LOW | MEDIUM | HIGH | URGENT`
  - `status`: `OPEN | IN_PROGRESS | WAITING_FOR_USER | RESOLVED | CLOSED`
- `GET /api/v1/admin/support/tickets/{ticketId}` -> `SupportTicketDetailDto` (kèm `messages[]`)
- `PATCH /api/v1/admin/support/tickets/{ticketId}` body `{ status?, priority?, category?, assignedToUserId? }` -> `SupportTicketDetailDto`
- `POST /api/v1/admin/support/tickets/{ticketId}/messages` body `{ body, nextStatus?, clientMessageId? }` -> `SupportTicketDetailDto`

### C. Nhật ký hệ thống (`AdminAuditLogsController`, `AdminOperationsController`)
- `GET /api/v1/admin/audit-logs?action=&targetId=&page=1&pageSize=20` (max `pageSize=100`) -> `{ items: [{ id, action, actor, targetType, targetId, payload, timestamp }], page, pageSize, total }`
- `GET /api/v1/admin/operations/audit-logs?action=&targetType=&page=1&pageSize=20` -> `{ totalCount, logs: StaffAuditLogItemDto[] }`

### D. Cấu hình hệ thống (`AdminSettingsController`)
- `GET /api/v1/admin/settings` -> `OperationalSettingsDto` (`systemName, systemDescription, language, passingScoreThreshold, lowScoreAlertThreshold, attentionProgressThreshold, requireApprovalBeforePublish, allowRevisionRequests, showArchivedContent, notificationDisplayDays, enableDemoAlerts, updatedAt, updatedBy, version`)
- `PUT /api/v1/admin/settings` body `OperationalSettingsDto` (bắt buộc giữ đúng `version` hiện tại; sai version trả `409 Conflict`).

### E. Chức năng Admin khác
- **Thông báo** (`AdminAnnouncementsController` — `/api/v1/admin/announcements`):
  - `GET ?status=all&audience=all&search=` -> `AnnouncementDto[]`
  - `POST` (`201`), `PUT /{id}`, `DELETE /{id}` (`204`) — body `SaveAnnouncementRequestDto` (`title, content, audience, targetClassId?, targetClassName?, severity, status`).
- **Giáo viên** (`AdminTeachersController` — `/api/v1/admin/teachers`):
  - `GET ?search=&status=&subject=`, `GET /kpis`, `POST` (`201`), `PATCH|PUT /{id}`, `DELETE /{id}` (soft-disable).
- **Sức khỏe & Vận hành** (`AdminSystemController`, `AdminOperationsController`):
  - `GET /api/v1/admin/system/health` -> `AdminSystemStatusDto` (`apiStatus, database: { status, latencyMs, databaseName?, dataSource? }, environment, timestamp`)
  - `GET /api/v1/admin/operations/health` -> `SystemHealthReportDto` (components, API metrics 24h, DB entity counts)
  - `GET /api/v1/admin/operations/content-quality` -> `ContentQualityAuditReportDto`
  - `GET /api/v1/admin/operations/data-consistency` & `POST /api/v1/admin/operations/data-consistency/repair`
- **Báo cáo học tập** (`AdminDashboardController`):
  - `GET /api/v1/admin/reports?timeframe=30d&subjectId=&classId=` -> `LearningReportsResponseDto`.

---

## 3. Component Map (Frontend mới)

Tái sử dụng shell & primitives hiện có (không cài thêm UI library, giữ Sage Green / ivory flat tokens trong `frontend/src/styles.css`):
- **Shell & Routing**: `frontend/src/App.tsx` mở rộng `activePage` theo query `?view=...` (hiện có `dashboard`, `users`, `permissions`) và gắn vào sidebar (`AI & API`, `Hỗ trợ`, `Nhật ký`, `Cài đặt`, `Thông báo`, `Giáo viên`, `Vận hành`).
- **API Client**: `frontend/src/api.ts` dùng chung `apiFetch`, `ApiError`, auto-refresh token.
- **Patterns tái sử dụng từ `UserManagement.tsx` & `PermissionsManagement.tsx`**:
  - Bảng + search/filter + pagination (`um-toolbar`, `um-table-wrap`, `um-table`).
  - Drawer chi tiết trượt phải (`um-detail`, `role-detail-drawer`) cho xem chi tiết AI log, Audit payload, Support ticket thread.
  - Modal xác nhận / form (`um-modal-backdrop`, `um-modal`, `um-form`) cho sửa Settings, tạo/sửa Announcement, tạo/sửa Teacher, repair data consistency.
- **Module mới đề xuất**:
  - `frontend/src/AiManagement.tsx` (`?view=ai`)
  - `frontend/src/SupportManagement.tsx` (`?view=support`)
  - `frontend/src/AuditLogsManagement.tsx` (`?view=audit`)
  - `frontend/src/SystemSettingsManagement.tsx` (`?view=settings`)
  - `frontend/src/AnnouncementsManagement.tsx` (`?view=announcements`)
  - `frontend/src/TeachersManagement.tsx` (`?view=teachers`)
  - `frontend/src/OperationsManagement.tsx` (`?view=operations` — system health, content quality, data consistency)
  - (Nếu hiển thị Gói đăng ký / Giao dịch: chỉ render trạng thái "Chưa hỗ trợ trên Backend" hoặc ẩn khỏi menu chính để tránh tạo tính năng giả.)

---

## 4. File tham chiếu cần thiết

- **Frontend hiện tại**: `FE_CONTEXT.md`, `COMPONENTS.md`, `frontend/src/App.tsx`, `frontend/src/api.ts`, `frontend/src/UserManagement.tsx`, `frontend/src/PermissionsManagement.tsx`, `frontend/src/styles.css`.
- **Backend Controllers & Services**:
  - `backend/src/StudyAI.Api/Features/Admin/AdminAiController.cs`, `Features/AI/AiUsageService.cs`
  - `backend/src/StudyAI.Api/Features/Support/AdminSupportController.cs`, `SupportDTOs.cs`, `SupportService.cs`
  - `backend/src/StudyAI.Api/Features/Admin/AdminAuditLogsController.cs`, `AdminAuditService.cs`
  - `backend/src/StudyAI.Api/Features/Admin/AdminSettingsController.cs`, `AdminSettingsService.cs`
  - `backend/src/StudyAI.Api/Features/Admin/AdminOperationsController.cs`, `AdminOperationsService.cs`, `LearningOperationsDTOs.cs`
  - `backend/src/StudyAI.Api/Features/Admin/AdminAnnouncementsController.cs`, `AdminTeachersController.cs`, `AdminSystemController.cs`, `AdminDashboardController.cs`, `AdminDTOs.cs`

---

## 5. Giới hạn Backend (Bắt buộc lưu ý khi thiết kế UI/UX)

1. **Gói đăng ký & Giao dịch không tồn tại**: Không có API, không có bảng DB; không được dựng mock data hay form giả cho 2 mục này.
2. **AI Feature Toggles là In-Memory**: `AiUsageService.FeatureToggles` lưu bằng `ConcurrentDictionary` tĩnh trong RAM — sẽ reset về `true` khi restart Backend. Không có endpoint đổi model/provider hoặc nhập API key từ UI (cấu hình qua env/appsettings).
3. **Settings dùng Optimistic Concurrency**: `PUT /api/v1/admin/settings` yêu cầu gửi kèm `version` khớp với DB; nếu có người khác cập nhật trước sẽ trả `409 Conflict` -> UI cần báo lỗi rõ và có nút tải lại cấu hình mới.
4. **Hai endpoint Audit Logs khác nhau nhẹ**: `/api/v1/admin/audit-logs` lọc theo `targetId`, còn `/api/v1/admin/operations/audit-logs` lọc theo `targetType` và trả `totalCount`/`logs`. Cần chọn 1 hoặc gộp rõ ràng, tránh gọi trùng.
5. **AdminTeachersController**: `DELETE /api/v1/admin/teachers/{id}` là vô hiệu hóa tài khoản (soft-disable), cần cảnh báo/confirm rõ ràng. Một số chức năng quản lý user giáo viên trùng nhẹ với `UserManagement` nên cần phân biệt rõ (Teachers có thêm `subject`, `classes`, `qualifications`, `experienceYears`, `kpis`).

---

## 6. Đề xuất nhóm triển khai (Cho Codex lập kế hoạch + Evondev UI/UX Skill)

Đề xuất chia thành **3 đợt (batches)** theo mức độ ưu tiên vận hành và tái sử dụng layout:

- **Nhóm 1 — Vận hành cốt lõi (Core Ops)**:
  1. **API & Model AI** (`?view=ai`): Trạng thái provider/model (read-only), 4 feature toggles (kèm ghi chú lưu tạm trong phiên server), usage stats + daily budget warning, bảng AI logs + chi phí/benchmark.
  2. **Cấu hình hệ thống** (`?view=settings`): Form chia nhóm (Chung, Ngưỡng học tập, Quy trình xuất bản, Thông báo), xử lý `409 Conflict` khi `version` cũ.
  3. **Nhật ký hệ thống** (`?view=audit`): Bảng audit logs, lọc `action`/`targetType`/`targetId`, drawer xem JSON `payload` định dạng đẹp.
- **Nhóm 2 — Tương tác & Hỗ trợ (Support & Comms)**:
  4. **Hỗ trợ người dùng** (`?view=support`): Danh sách ticket + filter (`status`, `priority`, `category`, `search`), drawer chi tiết dạng thread hội thoại + đổi trạng thái/độ ưu tiên + gửi phản hồi.
  5. **Thông báo hệ thống** (`?view=announcements`): Danh sách + tạo/sửa/xóa thông báo theo `audience` (`all`, `learners`, `teachers`, `class`) và `severity`.
- **Nhóm 3 — Mở rộng & Giám sát (Teachers, Operations, Reports)**:
  6. **Giáo viên** (`?view=teachers`): KPIs + bảng giáo viên + modal tạo/sửa chuyên môn (`subject`, `qualifications`, `experienceYears`).
  7. **Vận hành & Sức khỏe hệ thống** (`?view=operations`): System health, DB latency, Content quality scan, Data consistency scan & repair (có confirm chặt chẽ).
  8. **Ghi nhận khoảng trống**: Gói đăng ký & Giao dịch giữ ở trạng thái chờ Backend (hoặc hiển thị notice "Chưa hỗ trợ" nếu cần giữ mục menu).
