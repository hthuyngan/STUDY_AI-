# COMPONENT_SPEC.md — Shared UI Components Specification

Tài liệu quy định chi tiết cấu trúc, props và trạng thái của các Shared Component trong `STUDY_AI`.

## 1. Nút bấm (Button & IconButton)

### Button (`frontend/src/components/ui/Button.tsx`)
- **Chiều cao chuẩn**: `38px` (biên độ `36px` - `40px`).
- **Bo góc**: `8px` (`--ui-radius-sm`).
- **Biến thể (Variants)**:
  - `primary`: Nền `#52634B`, hover `#3F5038`, chữ `#FFFFFF`. Dùng cho hành động chính (Lưu, Nộp bài, Tạo mới).
  - `secondary`: Nền `#FFFFFF`, viền `#DDE1D8`, hover `#EEF2EA`, chữ `#252D25`. Dùng cho hành động phụ (Hủy, Quay lại).
  - `outline`: Nền trong suốt, viền `#52634B`, chữ `#52634B`, hover `#EEF2EA`.
  - `ghost`: Không viền, không nền, hover `#EEF2EA`. Dùng cho icon toolbar, đóng modal.
  - `danger`: Nền `#B44949`, hover `#9E3B3B`, chữ `#FFFFFF`. Dùng cho xóa, thu hồi quyền.
- **Trạng thái**:
  - `loading`: Hiển thị Spinner nhỏ `16px`, disabled click, giữ nguyên kích thước nút.
  - `disabled`: Mờ 45%, con trỏ `not-allowed`.

### IconButton (`frontend/src/components/ui/IconButton.tsx`)
- **Kích thước**: `34px` x `34px` (Small), `38px` x `38px` (Medium).
- **Quy tắc bắt buộc**: Phải có thuộc tính `title` hoặc `aria-label` để người khiếm thị đọc được, icon kích thước `18px`, stroke width `1.8`.

---

## 2. Form Controls (Input, Select, FormField)

### Input & Select
- **Chiều cao**: `38px`, padding ngang `12px`.
- **Nền**: `#FFFFFF`, viền `#DDE1D8`, bo góc `8px`.
- **Trạng thái focus**: Viền `#52634B`, viền ngoài mềm `box-shadow: 0 0 0 3px rgba(82, 99, 75, 0.22)`.
- **Trạng thái lỗi (`hasError`)**: Viền `#B44949`, dòng báo lỗi màu `#B44949` kích thước `12px` bên dưới.

---

## 3. Bảng dữ liệu (DataTable, FilterBar, Pagination)

### DataTable (`frontend/src/components/common/DataTable.tsx`)
- **Mật độ thông tin**: Gọn gàng (Compact), chiều cao hàng từ `44px` đến `48px`.
- **Header**: Nền `#EEF2EA`, chữ in hoa nhẹ `11px`, đậm `600`, màu `#697166`, border dưới `1px solid #DDE1D8`.
- **Hàng (Row)**: Viền ngăn cách `#DDE1D8`. Khi hover hàng, nền đổi thành `#F4F5F0`.
- **Empty State**: Khi không có dữ liệu, hiển thị icon tinh tế, thông điệp rõ ràng và nút tạo mới hoặc làm mới bộ lọc.

### FilterBar (`frontend/src/components/ui/FilterBar.tsx`)
- Tích hợp ô tìm kiếm (`SearchBar`), các dropdown chọn lọc (Chương, Mức độ, Trạng thái) và nút "Xóa bộ lọc".

### Pagination (`frontend/src/components/ui/Pagination.tsx`)
- Hiển thị rõ tổng số bản ghi (ví dụ: "Hiển thị 1 - 20 trong tổng số 3.746 câu hỏi").
- Nút chuyển trang kích thước `32px` x `32px`, nút trang hiện tại mang nền `#52634B`, chữ `#FFFFFF`.

---

## 4. Modal & Dialog (Dialog, ConfirmDialog)

### ConfirmDialog (`frontend/src/components/ui/ConfirmDialog.tsx`)
- Chiều rộng `420px` – `480px`, bo góc `12px`, nền `#FFFFFF`, viền mờ `#DDE1D8`.
- Tiêu đề ngắn gọn, nội dung nêu rõ tác động (ví dụ: "Bạn có chắc chắn muốn xuất bản 120 câu hỏi vào ngân hàng chính thức?").
- Nút hành động: 1 nút hủy (secondary), 1 nút xác nhận (primary hoặc danger).

---

## 5. Thẻ thống kê & Trạng thái (StatCard, StatusBadge)

### StatCard (`frontend/src/components/dashboard/StatCard.tsx`)
- Nền `#FFFFFF`, bo góc `12px`, viền `#DDE1D8`.
- Icon minh họa trong container tròn nhỏ màu `#EEF2EA`, icon màu `#52634B`.
- Giá trị thống kê lớn `24px` (`700`), nhãn giải thích `13px` (`#697166`), chỉ số biến động `+12%` (màu xanh `#397554` hoặc đỏ `#B44949`).

### StatusBadge (`frontend/src/components/ui/StatusBadge.tsx`)
- Chiều cao `22px` – `24px`, padding `2px 8px`, bo góc `6px` (`--radius-sm`).
- `published` / `active` / `passed`: Nền `#DCE5D6`, chữ `#397554`.
- `pending` / `draft`: Nền `#FDF8EE`, chữ `#B58A40`.
- `rejected` / `failed` / `locked`: Nền `#FDF2F2`, chữ `#B44949`.
