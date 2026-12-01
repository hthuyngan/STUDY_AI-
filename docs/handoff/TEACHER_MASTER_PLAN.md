# TEACHER MASTER PLAN

**Workspace:** `D:\TN\`  
**Baseline:** `ac90d6fe`  
**Phạm vi:** Thiết kế và kế hoạch triển khai role Giáo viên cho Antigravity. Codex không triển khai source, không build/test và không thao tác dữ liệu.

## 1. Nguyên tắc và menu đã duyệt

### Menu chính

1. Tổng quan
2. Lịch giảng dạy
3. Lớp học
4. Bài tập & Đề kiểm tra
5. Học liệu
6. Chấm điểm & Kết quả
7. Phân tích học tập
8. Trợ lý AI
9. Hỗ trợ

Không tạo menu Học sinh riêng và không tạo Cài đặt. Mọi dữ liệu giáo viên nhìn thấy phải nằm trong phạm vi lớp/học sinh được phân công.

### Nghiệp vụ bất biến

- Lớp học có đúng bốn tab: **Tổng quan, Học sinh, Bài tập, Thông báo**.
- Chỉnh sửa thông tin lớp bằng dialog; không chuyển lớp và không thêm học sinh thủ công từ UI.
- Học sinh chỉ vào lớp sau khi đăng ký và thanh toán học phí lớp. Học phí lớp độc lập với gói đăng ký hệ thống.
- Một học sinh chỉ được tham gia một lớp tại một thời điểm.
- Lịch hỗ trợ ngày/tuần/tháng/danh sách, lọc theo lớp, thêm/sửa/xóa, lịch kiểm tra và hạn nộp bài; lịch phải đồng bộ với role Học sinh.
- Tái sử dụng `MathEditor`, `MathRenderer` và `SupportRequestForm.tsx` nếu đã có trong codebase.
- Không hard-code tên môn (đặc biệt “Toán 12”) trong branding, menu hoặc nội dung mặc định.

## 2. Thiết kế hệ thống

- Màu chủ đạo: Sage Green `#52634B`; nền ivory `#F4F5F0`.
- Font: Be Vietnam Pro. Icon: Lucide React. Styling: CSS thuần, ưu tiên token dùng chung.
- Phong cách: tối giản, chuyên nghiệp, tương phản rõ, responsive desktop/tablet/mobile.
- Cấm gradient, glassmorphism, emoji và icon dạng ảnh.
- Shell gồm sidebar menu đã duyệt, topbar (tài khoản/quyền/trạng thái đồng bộ), vùng nội dung và breadcrumb. Trên mobile sidebar chuyển thành drawer.
- Mọi trang phải có loading skeleton, empty state có hướng dẫn, error state có retry, permission-denied state và pending state cho thao tác đang chờ backend.

## 3. Wireframe và đặc tả 9 trang

### 3.1 Tổng quan

**Bố cục:** header chào mừng + bộ lọc kỳ/lớp; hàng KPI (lớp đang phụ trách, học sinh đang hoạt động, bài cần chấm, sự kiện sắp tới); hai cột gồm lịch gần nhất và việc cần xử lý; cuối trang là cảnh báo/hoạt động gần đây.

**Chức năng:** drill-down KPI về lớp, bài tập hoặc kết quả; bộ lọc không làm mất phạm vi quyền; liên kết nhanh tạo lịch, tạo bài, mở hàng đợi chấm.

**API/DTO theo Audit:** dùng các workspace/teacher classroom và analytics contract đã có trong Audit; Anti phải map tên route, query và DTO thực tế trước code. Không tự tạo endpoint tổng hợp.

**Trạng thái/component:** `TeacherOverviewPage`, KPI cards, `UpcomingSchedule`, `ActionQueue`, `AlertList`; loading từng khối, empty khi chưa có lớp/dữ liệu, error theo khối, permission khi không có phạm vi.

### 3.2 Lịch giảng dạy

**Bố cục:** toolbar chuyển chế độ Ngày/Tuần/Tháng/Danh sách, nút thêm lịch, bộ lọc lớp; vùng lịch chính; panel chi tiết sự kiện khi chọn; legend phân biệt buổi học, kiểm tra, hạn nộp.

**Chức năng:** thêm/sửa/xóa lịch qua dialog; kiểm tra xung đột; lọc lớp; mở bài kiểm tra/bài tập liên quan; hiển thị read-only sự kiện đồng bộ từ học sinh.

**API/DTO:** Audit xác nhận `GET /api/v1/teacher/workspace/schedule`; CRUD lịch chưa được xác nhận. Anti phải xác minh contract create/update/delete, recurrence, timezone, class scope và DTO event trước khi code. Nếu thiếu đánh dấu `NEED_BACKEND`.

**Trạng thái/component:** `TeacherSchedulePage`, calendar/list adapters, `ScheduleDialog`, `EventDetailDrawer`, conflict/pending/error banners; empty theo bộ lọc và permission-denied nếu ngoài phạm vi.

### 3.3 Lớp học

**Bố cục:** danh sách/thẻ lớp với lọc trạng thái; trang chi tiết lớp có đúng bốn tab: Tổng quan, Học sinh, Bài tập, Thông báo; dialog chỉnh sửa thông tin lớp.

**Chức năng:** xem sĩ số, tiến độ, thông báo; tab Học sinh chỉ quản lý học sinh đã được backend ghi nhận; không có nút thêm thủ công, chuyển lớp hoặc menu học sinh độc lập.

**API/DTO theo Audit:** classroom CRUD; danh sách học sinh trong lớp; announcements `GET/POST`; các route teacher classroom/analytics liên quan. Anti phải xác minh ownership/scope, DTO update và quy tắc xóa lớp có học sinh.

**NEED_BACKEND:** kiểm tra/triển khai riêng enrollment đã thanh toán, ràng buộc một lớp đang học mỗi học sinh và cơ chế đồng bộ membership; không giả lập ở FE.

**Trạng thái/component:** `TeacherClassroomsPage`, `ClassDetailPage`, `ClassTabs`, `ClassEditDialog`, `StudentTable`, `AnnouncementComposer`; loading per tab, empty roster, pending payment/enrollment, permission-denied.

### 3.4 Bài tập & Đề kiểm tra

**Bố cục:** segmented filter Bài tập/Đề kiểm tra, bộ lọc lớp/trạng thái/thời hạn, bảng danh sách; drawer xem chi tiết; dialog tạo/chỉnh sửa/publish.

**Chức năng:** tạo, lưu nháp, publish/đóng, gắn lớp, hạn nộp; hiển thị số bài nộp và trạng thái chấm; dùng `MathEditor` cho nội dung công thức và `MathRenderer` khi đọc.

**API/DTO theo Audit:** exams có `GET/POST` và `PATCH .../status`; materials và workspace routes liên quan đã thấy trong Audit. Anti phải đối chiếu chính xác DTO câu hỏi, rubric, publish status, class IDs và submission summary trước code.

**Trạng thái/component:** `AssignmentsExamsPage`, `AssignmentTable`, `ExamEditor`, `PublishDialog`, status badges; loading/empty/error/pending publish và permission.

### 3.5 Học liệu

**Bố cục:** thư viện theo thư mục/tag/lớp, tìm kiếm và bộ lọc loại; bảng file với preview metadata; dialog upload; menu tải xuống/xóa theo quyền.

**API/DTO theo Audit:** materials `GET/POST`, upload, download, delete. Anti phải xác minh multipart contract, kích thước/loại file, ownership và DTO pagination.

**Trạng thái/component:** `TeacherMaterialsPage`, `MaterialFilters`, `MaterialTable`, `UploadMaterialDialog`, `MaterialPreview`; upload pending/progress, empty library, error retry, permission-denied.

### 3.6 Chấm điểm & Kết quả

**Bố cục:** chọn lớp/bài/đợt; bảng submissions có trạng thái; panel chấm gồm đề, bài làm, rubric, điểm và nhận xét; khu vực kết quả tổng hợp với phân phối điểm.

**Chức năng:** chấm/sửa điểm theo quyền, lưu nháp, submit kết quả; lọc chưa chấm/quá hạn; xuất dữ liệu chỉ khi contract cho phép.

**API/DTO:** Audit có các route workspace/exam và analytics nhưng chưa đủ xác nhận endpoint grading/result. Anti bắt buộc xác minh route, DTO submission, grade mutation, feedback, pagination và optimistic-concurrency trước code; phần chưa có đánh dấu `NEED_BACKEND`.

**Trạng thái/component:** `GradingResultsPage`, `SubmissionQueue`, `GradingWorkspace`, `ScoreDistribution`; pending save, conflict, empty, error và permission.

### 3.7 Phân tích học tập

**Bố cục:** bộ lọc lớp/thời gian; KPI tiến độ; biểu đồ điểm/hoàn thành; bảng học sinh cần chú ý; panel khuyến nghị/can thiệp.

**API/DTO theo Audit:** teacher classrooms, class analytics/recommendations/interventions, alerts và student academic detail. Anti phải xác minh tên route, filter schema, metric definitions và quyền xem dữ liệu cá nhân.

**Trạng thái/component:** `TeacherAnalyticsPage`, metric cards, chart components CSS/SVG phù hợp, `AtRiskTable`, `InterventionPanel`; skeleton biểu đồ, no-data, stale/pending, error và permission.

### 3.8 Trợ lý AI

**Bố cục:** khung hội thoại chính; context selector lớp/bài; composer; cột gợi ý hành động và lịch sử phiên.

**Chức năng:** hỏi về kế hoạch giảng dạy/phân tích trong phạm vi quyền; đính kèm context đã chọn; hiển thị nguồn hoặc cảnh báo không đủ dữ liệu; không để AI tự thay đổi điểm/membership.

**API/DTO theo Audit:** AI assistant `POST`; Anti phải xác minh request/response streaming hay non-streaming, conversation ID, context IDs, rate limit và redaction policy.

**Trạng thái/component:** `TeacherAIAssistantPage`, `ChatThread`, `ContextPicker`, `PromptSuggestions`; generating, rate-limited, empty, error retry, permission.

### 3.9 Hỗ trợ

**Bố cục:** FAQ/search ở đầu; form tạo yêu cầu; danh sách yêu cầu của giáo viên với trạng thái và chi tiết drawer.

**Chức năng:** tái sử dụng `SupportRequestForm.tsx`; tạo, xem, bổ sung thông tin theo contract; hiển thị pending và SLA nếu backend cung cấp.

**API/DTO:** Anti phải đối chiếu support request contract và DTO hiện có; không tự suy đoán endpoint hoặc trạng thái.

**Trạng thái/component:** `TeacherSupportPage`, `SupportSearch`, `SupportRequestForm`, `RequestTable`, `RequestDetailDrawer`; submitting, pending, empty, error và permission.

## 4. Khoảng trống Backend cần duyệt (`NEED_BACKEND`)

1. Enrollment lớp gắn với thanh toán học phí lớp, tách khỏi subscription hệ thống.
2. Ràng buộc một học sinh chỉ có một lớp active tại một thời điểm (transaction/unique constraint và hành vi khi thanh toán hoặc rời lớp).
3. CRUD lịch giảng dạy hoàn chỉnh và event schema dùng chung với role Học sinh; gồm recurrence, timezone, conflict và event source (class/exam/due date).
4. Contract grading/results nếu Audit chưa cung cấp mutation và submission detail đủ để triển khai.
5. Các DTO/endpoint support và AI assistant chưa có schema đầy đủ phải được chốt trước FE.

Mỗi mục phải có API contract, DTO, authorization scope, migration/DB impact, error codes và acceptance criteria riêng. Không mock hoặc hiển thị dữ liệu giả như dữ liệu thật.

## 5. Kế hoạch triển khai cho Antigravity

### Nhóm A — AuthGate, TeacherShell, routing

- **Files:** route registry, `AuthGate`, `TeacherShell`, sidebar/topbar, design tokens/CSS dùng chung.
- **API/DTO:** auth/session và teacher-scope contract; Anti xác minh role/permission claims.
- **Nghiệp vụ:** chỉ teacher được vào shell; menu đúng 9 mục; không Cài đặt/Học sinh riêng.
- **Hoàn thành:** deep-link hoạt động, 403/401 và loading đúng, responsive shell.
- **Giới hạn:** không sửa backend auth và không xây trang nghiệp vụ.

### Nhóm B — Tổng quan, Lịch giảng dạy

- **Files:** overview page/components; schedule page, adapters, dialog, event detail.
- **API/DTO:** overview/class analytics theo Audit; schedule GET đã xác nhận, CRUD phải verify/`NEED_BACKEND`.
- **Nghiệp vụ:** bốn chế độ lịch, lọc lớp, CRUD khi được contract cho phép, đồng bộ học sinh.
- **Hoàn thành:** wireframe và mọi trạng thái; không tạo event giả.
- **Giới hạn:** không tự định nghĩa recurrence/endpoint.

### Nhóm C — Lớp học và học sinh thuộc lớp

- **Files:** classroom list/detail, bốn tab, edit dialog, roster/announcement components.
- **API/DTO:** classroom CRUD, roster, announcements theo Audit; verify scope và enrollment/payment.
- **Nghiệp vụ:** chỉ học sinh backend đã ghi nhận; cấm thêm/chuyển thủ công.
- **Hoàn thành:** bốn tab cố định, permission/pending enrollment rõ ràng.
- **Giới hạn:** enrollment/payment/one-class chỉ làm sau khi BE duyệt.

### Nhóm D — Bài tập, đề kiểm tra, học liệu

- **Files:** assignment/exam list/editor/publish; material library/upload/preview.
- **API/DTO:** exams GET/POST/status; materials GET/POST/upload/download/delete; verify DTO.
- **Nghiệp vụ:** draft/publish/deadline, gắn lớp, MathEditor/Renderer.
- **Hoàn thành:** validation, pending publish/upload, quyền thao tác.
- **Giới hạn:** không hard-code môn học, không tự thêm rubric/submission endpoint.

### Nhóm E — Chấm điểm, kết quả, phân tích

- **Files:** grading workspace, result tables/charts, analytics dashboard/intervention panels.
- **API/DTO:** analytics routes theo Audit; grading/result phải verify hoặc `NEED_BACKEND`.
- **Nghiệp vụ:** chấm trong phạm vi phụ trách, conflict-safe save, phân tích có định nghĩa metric.
- **Hoàn thành:** empty/error/permission/pending và bảo vệ dữ liệu học sinh.
- **Giới hạn:** không dùng dữ liệu mẫu để thay contract thiếu.

### Nhóm F — Trợ lý AI, Hỗ trợ

- **Files:** AI chat/context/history; support page dùng `SupportRequestForm.tsx`.
- **API/DTO:** AI POST và support contract phải verify schema, scope, rate limit.
- **Nghiệp vụ:** AI chỉ tư vấn, không mutate điểm/membership; support có trạng thái pending.
- **Hoàn thành:** lỗi rate limit, retry, redaction, permission.
- **Giới hạn:** không dựng API giả hoặc gửi dữ liệu ngoài scope.

### Nhóm G — Build, kiểm tra trực quan, bàn giao

- **Files:** chỉ chỉnh cấu hình/test artifact cần thiết sau khi A–F hoàn tất; không mở rộng scope.
- **Kiểm tra:** build FE, kiểm tra trực quan responsive, route/permission smoke theo môi trường cô lập được phê duyệt; không chạy trên `StudyAIDb`.
- **Hoàn thành:** report route, known gaps, screenshots/checklist và bàn giao thay đổi cho owner.
- **Giới hạn:** không tự sửa backend/DB hoặc đóng các `NEED_BACKEND` khi chưa có phê duyệt.

## 6. Gate trước khi Antigravity code

Anti phải lập bảng mapping **route → request DTO → response DTO → permission → error states** từ Audit/contract thực tế cho từng nhóm. Mọi ô chưa chứng minh được phải ghi `NEED_BACKEND` hoặc `VERIFY_CONTRACT`, kèm owner và tiêu chí nghiệm thu. Chỉ sau khi mapping được duyệt mới triển khai nhóm tương ứng; không suy đoán endpoint, không mock nghiệp vụ và không mở rộng menu đã duyệt.
