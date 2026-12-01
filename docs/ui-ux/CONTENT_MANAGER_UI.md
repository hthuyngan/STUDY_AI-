# CONTENT_MANAGER_UI.md — Content Manager Portal UI/UX Specification

Tài liệu thiết kế chi tiết cổng Biên tập viên Học liệu (**Content Manager Portal** — `/content`).

## 1. Mục tiêu & Phạm vi nghiệp vụ
Chuyên trách quản lý toàn diện nội dung học tập **Môn Toán Lớp 12** theo chương trình GDPT 2018: 6 chương, 19 bài học, ngân hàng 3.746 câu hỏi, tài liệu lý thuyết, công thức và kho tri thức AI.

## 2. Các trang chức năng chính

### A. Dashboard Học liệu (`/content`)
- **4 Thẻ thống kê chính**:
  1. Tổng số câu hỏi Toán 12 (`3.746` câu).
  2. Số bài học chuẩn hóa (`19` bài học thuộc 6 chương).
  3. Đề kiểm tra & thi thử trong hệ thống.
  4. Câu hỏi cần kiểm duyệt / chờ cập nhật lời giải.
- **Tiến độ hoàn thiện học liệu theo chương**: Biểu đồ thanh tiến độ thể hiện tỷ lệ bao phủ câu hỏi và bài học của từng chương Toán 12.

### B. Cấu trúc Chương trình Toán 12 (`/content/curriculum`, `/content/subjects`)
- Hiển thị cây phân cấp: Môn Toán 12 → 6 Chương → 19 Bài học → Mục kiến thức (Định nghĩa, Định lý, Công thức, Dạng bài).
- Thao tác thêm, sửa tên chương, sắp xếp thứ tự hiển thị, quản lý thời lượng bài học.

### C. Ngân hàng Câu hỏi (`/content/question-bank`, `/content/questions`)
- **Bộ lọc đa chiều**: Lọc theo Chương, theo Bài học, theo Mức độ nhận thức (Nhận biết, Thông hiểu, Vận dụng, Vận dụng cao), theo Định dạng (Trắc nghiệm 4 lựa chọn, Trắc nghiệm Đúng/Sai, Trắc nghiệm Trả lời ngắn).
- **Xem trước câu hỏi (Question Preview)**: Render công thức Toán học bằng KaTeX mượt mà, hiển thị 4 phương án, đáp án đúng và lời giải chi tiết.

### D. Ngân hàng Đề thi (`/content/assessments`)
- Danh sách đề thi học kỳ, đề ôn thi tốt nghiệp THPT Toán 12, đề kiểm tra 15 phút / 45 phút.
- Xem ma trận đề thi (số lượng câu theo từng mức độ nhận thức).

### E. Nhập & Xuất dữ liệu (`/content/curriculum`)
- Giao diện nhập file Excel/CSV/JSON chuẩn hóa, hiển thị bảng kiểm tra trước (Preview validation), báo lỗi chi tiết từng dòng nếu thiếu dữ liệu, nút xác nhận nhập an toàn.
