# Admin Frontend Coding Style

Tài liệu tham chiếu cho Antigravity sau bàn giao UI/UX. Giữ React 19, TypeScript, CSS thuần, Lucide React, Be Vietnam Pro và token hiện có trong `frontend/src/styles.css`.

## Component và pattern

- Giữ `AdminShell`, routing theo query `view`, `PageHeader` và deep link hiện tại.
- Tái sử dụng `um-toolbar`, `um-table`, pagination, detail drawer, modal/form, toast và các component `StatusBadge`, `DataState`, `MetricGroup` khi có từ hai trang dùng chung.
- Mọi trang phải có loading, empty, error và success state rõ ràng; lỗi có Retry, thao tác ghi có pending và toast.
- Drawer dùng cho chi tiết; modal/form dùng cho thao tác ngắn. Không dùng `window.prompt` hoặc `window.confirm`.

## TypeScript và dữ liệu

- Mỗi endpoint có DTO/type rõ ràng; tránh `any`, ép kiểu mù hoặc dữ liệu fallback giả.
- Chỉ gọi API của route đang active; hủy/ignore response khi component unmount nếu cần.
- Bảo toàn Authentication, authorization và bốn trang đã hoàn thành.
- Settings phải gửi `version`, xử lý `409 Conflict` bằng banner tải bản mới/xem lại thay đổi, không ghi đè âm thầm.
- Subscription chỉ là proposal khi backend chưa được duyệt: không tạo CRUD, giá, giao dịch hay doanh thu giả.
- AI provider/model chỉ đọc; feature toggle là in-memory và cost phải ghi rõ estimated/observed theo API.

## CSS và responsive

- Dùng token từ `frontend/src/styles.css`, không tạo màu/radius/shadow tuỳ tiện.
- Ivory + Sage Green, flat surface, border tiết chế, bảng gọn và nút đơn giản; ưu tiên một khung chỉ số chung.
- Không gradient, glassmorphism, emoji, icon ảnh hoặc quá nhiều card.
- Giữ breakpoint desktop và 375px: bảng có overflow có chủ đích, toolbar xuống dòng, không cuộn ngang toàn trang.
- JSX/CSS rõ dòng, selector có phạm vi và không viết dòng quá dài.

Antigravity phụ trách API integration, backend được duyệt riêng, debug, build và kiểm tra trực quan sau khi nhận bàn giao. Không sửa Backend/Database ngoài phạm vi được duyệt và không dùng `StudyAIDb` cho test tự động.
