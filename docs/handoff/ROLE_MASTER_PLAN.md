# Admin Frontend — Role Master Plan

Ngày: 2026-11-29  
Phạm vi: sáu trang Admin còn lại; không thay đổi Authentication, Tổng quan, Người dùng, Phân quyền.

## 1. Sitemap chính thức

```text
TỔNG QUAN
├─ Tổng quan
└─ Thống kê
QUẢN LÝ
├─ Người dùng
├─ Phân quyền
└─ Gói đăng ký
VẬN HÀNH
├─ API & Model AI
└─ Hỗ trợ
HỆ THỐNG
├─ Nhật ký
└─ Cài đặt
```

Không thêm menu Thông báo, Giáo viên, Vận hành hay Billing.

## 2. Wireframe duyệt một lần

Các khung dưới đây dùng shell hiện tại (sidebar 240px, topbar, heading) và token trong `frontend/src/styles.css`. Ký hiệu trạng thái: `[L]` loading skeleton, `[E]` empty có giải thích, `[X]` lỗi có Retry, `[S]` success/toast.

### A. Thống kê — `/admin?view=statistics`

```text
[Heading] Thống kê                         [30 ngày v] [Môn học v] [Lớp v]
[Metrics surface: Người dùng | Hoạt động | Bài học hoàn tất | Tỷ lệ đạt]
[Chart surface] Hoạt động theo ngày (bar chart)     [Chart] Phân bổ vai trò (bar/donut CSS)
[Report surface] Kết quả học tập theo môn/lớp (compact table + bar)
[Activity surface] Hoạt động gần đây / top thay đổi (table)
```

Nguồn: `GET /admin/analytics`, `GET /admin/reports`. Chỉ dùng timeframe/subject/class khi API hỗ trợ; không thêm bộ lọc hoặc chỉ số AI. Chỉ hiển thị số liệu trả về; `[L]`, `[E]`, `[X]` ở từng surface.

### B. Gói đăng ký — `/admin?view=subscriptions`

```text
[Heading] Gói đăng ký       [Banner: Backend chưa hỗ trợ — đề xuất chờ duyệt]
[Tabs] Gói dịch vụ | Đăng ký | Giao dịch

Gói dịch vụ:
[Free — đề xuất] [Plus — đề xuất] [Premium — đề xuất]
Mỗi khung: mục tiêu/quyền lợi dự kiến, badge “Chờ duyệt”, không giá, không CTA ghi dữ liệu.

Đăng ký / Giao dịch:
[E] Chưa có API/backend cho đăng ký hoặc giao dịch; chỉ hiển thị bố cục và trạng thái chờ backend, không tạo dữ liệu giả.

Phương án Backend riêng (chỉ triển khai sau khi được duyệt): đề xuất các thực thể `SubscriptionPlan`, `Subscription`, `Transaction`, trạng thái và quyền truy cập; hợp đồng list/detail/pagination cho ba tab; webhook/idempotency cho giao dịch; phân quyền admin, audit và bảo vệ PII. Antigravity gửi thiết kế API, migration và threat review để duyệt riêng. Frontend hiện proposal-only, không CRUD, không giá/doanh thu/transaction giả.
```

Không gọi API giả, không số liệu doanh thu, không form tạo gói.

### C. API & Model AI — `/admin?view=ai`

```text
[Heading] API & Model AI                         [Khoảng thời gian v]
[Status surface] Provider | Model | Reasoning model | Fallback | Configured
[Metrics surface] Requests | Tokens | Cost USD | Avg latency | Success rate | Budget warning
[Feature surface] Tutor [toggle] Hints [toggle] Error analysis [toggle] Learning path [toggle]
                 (ghi chú: toggle lưu trong bộ nhớ server, reset khi restart)
[Cost/chart surface] Chi phí ước tính/được API ghi nhận theo ngày + breakdown theo feature/model
[Table] AI logs: time, feature, provider/model, tokens, cost, latency, status
[Drawer] log detail + errorMessage (nếu có)
```

Provider/model là read-only. Chi phí phải gắn nhãn estimated/observed theo dữ liệu API, không tự suy diễn đơn giá. Feature Toggle lưu in-memory trên server và reset khi restart; không API-key CRUD, không đổi model runtime. Toggle thành công `[S]`, lỗi `[X]`.

### D. Hỗ trợ — `/admin?view=support`

```text
[Heading] Hỗ trợ                              [Bố cục đã duyệt]
[Toolbar] Search | Status v | Priority v | Category v | Assignee v | Reset
[Table] Ticket | Người gửi | Chủ đề | Priority | Status | Assignee | Updated | …
[Drawer] Ticket title + metadata
         Conversation thread (messages)
         [Reply textarea] [Send]
         Status/Priority/Category/Assignee controls + [Save]
```

Nguồn list/detail/patch/messages theo ticket API. Loading/empty/error ở bảng; gửi phản hồi có pending/success/error.

### E. Nhật ký — `/admin?view=audit`

```text
[Heading] Nhật ký                                  [Export — không có]
[Toolbar] Action | Target type | Target ID | Date (nếu API hỗ trợ) | Reset
[Table] Timestamp | Actor | Action | Target type | Target ID | Result
[Drawer] Audit detail: metadata + payload JSON đã redact; không hiển thị secret/token/password và không copy/export nhạy cảm
```

Chọn presentation thống nhất từ `/api/v1/admin/audit-logs` (chỉ lọc `action`, `targetId`, phân trang và các trường API hỗ trợ); không gọi trùng endpoint operations. Redact payload nhạy cảm trước khi render. `[E]` nêu chưa có log, `[X]` Retry.

### F. Cài đặt — `/admin?view=settings`

```text
[Heading] Cài đặt                              [Bố cục đã duyệt] [Unsaved changes indicator]
[Form surface] Chung: systemName, description, language
[Form surface] Ngưỡng học tập: passing, low-score alert, attention progress
[Form surface] Quy trình: approval before publish, revision requests, archived content
[Form surface] Thông báo: display days, demo alerts
[Actions] [Hủy] [Lưu thay đổi]
[Health surface] API status | Database status/latency | Environment | Updated at
```

GET settings + system health khi trang active; PUT giữ `version`. Thành công `[S]`; `409 Conflict` hiển thị banner “Cấu hình đã thay đổi” với [Tải lại bản mới] và [Xem lại thay đổi], không ghi đè âm thầm. Health lỗi độc lập với form.

## 3. Component map

- `AdminShell`/routing: mở rộng query `view` từ ba trang hiện tại lên chín mục, giữ deep link.
- Dùng lại `PageHeader`, metric surface, `um-toolbar`, `um-table`, pagination, detail drawer, modal/form, toast và token CSS.
- Module mới đề xuất: `StatisticsManagement`, `SubscriptionsManagement`, `AiManagement`, `SupportManagement`, `AuditLogsManagement`, `SystemSettingsManagement`.
- Tách component chỉ khi dùng lại từ hai trang trở lên: `FilterBar`, `StatusBadge`, `DataState`, `DetailDrawer`, `MetricGroup`.

## 4. API mapping

| Trang | API | Ghi chú |
|---|---|---|
| Thống kê | `GET /api/v1/admin/analytics`; `GET /api/v1/admin/reports` | timeframe/subject/class filters |
| Gói đăng ký | Không có | đủ 3 tab proposal-only; backend plan riêng chờ duyệt, không mock |
| API & Model AI | Existing usage/feature APIs plus `GET /api/v1/admin/ai/providers`, `PUT /api/v1/admin/ai/providers/{id}`, `POST /api/v1/admin/ai/providers/{id}/models`, `POST /api/v1/admin/ai/providers/{id}/test`, `POST /api/v1/admin/ai/providers/{id}/activate`, `PATCH /api/v1/admin/ai/providers/{id}/enabled` | API keys encrypted at rest; no key in response/audit; activation requires live generation verification |
| Hỗ trợ | tickets list/detail; PATCH ticket; POST messages | query filters + pagination |
| Nhật ký | `GET /api/v1/admin/audit-logs` | action/targetId/pagination |
| Cài đặt | `GET/PUT /api/v1/admin/settings`; `GET /api/v1/admin/system/health` | optimistic concurrency/version |

## 5. Kế hoạch triển khai

1. Codex: implement shell routes, shared states, then Statistics and AI using real APIs.
2. Codex: implement Support, Audit, Settings; keep each page API-lazy and preserve existing four pages.
3. Codex: giữ wireframe đầy đủ cho Subscriptions nhưng không triển khai chức năng/dữ liệu trước khi backend plan được duyệt.
4. Antigravity: API integration review, backend changes only if separately approved, debug/build/visual verification; thực hiện proposal Backend Gói đăng ký qua cổng duyệt riêng.
5. Only test affected functionality; never use `StudyAIDb` for automated tests.

## 6. Acceptance checklist

- Nine official menu entries only; existing auth/dashboard/users/permissions unchanged.
- Every new page has loading, empty, error, success states and no fabricated data.
- Subscription page clearly states unsupported backend; no fake prices/transactions.
- Statistics excludes AI metrics and uses only API-supported filters.
- Audit columns/filters match the API and sensitive values are redacted.
- Support and Settings layouts are approved; Settings handles stale `version` with explicit 409 recovery.
- AI page manages only implemented Google Gemini, OpenAI and OpenRouter providers; key never leaves encrypted storage in responses; no arbitrary base URL.
- Settings handles stale `version` with explicit 409 recovery.
- No backend/database edits in Codex UI phase.
