# TEACHER_UI.md — Teacher Portal UI/UX Specification

Tài liệu thiết kế chi tiết cổng Giáo viên (**Teacher Portal** — `/teacher`).

## 1. Mục tiêu & Luồng nghiệp vụ
Giúp giáo viên quản lý lớp học, theo dõi tiến độ của học sinh, giao bài tập về nhà, tổ chức kỳ thi thử môn Toán 12 và khai thác trợ lý AI hỗ trợ sư phạm.

## 2. Các trang chức năng chính

### A. Dashboard Giảng dạy (`/teacher`)
- **4 Thẻ thống kê**:
  1. Số lớp học phụ trách.
  2. Tổng số học sinh đang theo học.
  3. Tỷ lệ hoàn thành bài tập trung bình tuần.
  4. Điểm trung bình môn Toán 12 của các lớp.
- **Lịch biểu & Bài tập cần chấm**: Danh sách bài tập sắp đến hạn nộp, danh sách học sinh cần hỗ trợ bổ trợ kiến thức.

### B. Quản lý Lớp học & Học sinh (`/teacher/classes`)
- Thẻ danh thiếp từng lớp học (Sĩ số, Mã lớp, Trưởng lớp, Tiến độ học tập).
- Màn hình chi tiết lớp học: Danh sách học sinh, bảng điểm quá trình, biểu đồ phân bổ học lực Toán 12.

### C. Giao bài tập & Đề thi (`/teacher/assignments`, `/teacher/exams`)
- Quy trình tạo bài tập 3 bước tinh gọn:
  1. Đặt tên, chọn lớp, chọn hạn nộp.
  2. Chọn câu hỏi từ ngân hàng Toán 12 (lọc theo bài, theo độ khó) hoặc tự chọn ngẫu nhiên theo ma trận.
  3. Xem trước và xuất bản cho lớp.

### D. Sổ điểm & Báo cáo năng lực (`/teacher/grades`)
- Bảng điểm trực quan với mã màu phân loại điểm số:
  - Giỏi (`>= 8.0`): Xanh rêu `#397554`.
  - Khá (`6.5 - 7.9`): Xanh nhạt `#52634B`.
  - Trung bình (`5.0 - 6.4`): Vàng nâu `#B58A40`.
  - Yếu (`< 5.0`): Đỏ đất `#B44949`.

### E. Trợ lý AI Giảng dạy (`/teacher/ai-assistant`)
- Công cụ sinh gợi ý phương pháp giảng dạy cho các phần khó (như Hình học không gian Oxyz, Tích phân ứng dụng).
- Tự động sinh đề kiểm tra nhanh 5 phút củng cố bài học.
