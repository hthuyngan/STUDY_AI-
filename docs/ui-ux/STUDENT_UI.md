# STUDENT_UI.md — Student Portal UI/UX Specification

Tài liệu thiết kế chi tiết cổng Học sinh (**Student Portal** — `/dashboard`, `/subjects/math`, `/practice`, `/ai-tutor`, `/learning-path`).

## 1. Mục tiêu & Trải nghiệm người dùng
Tạo không gian học tập thân thiện, tập trung, dễ hiểu, thúc đẩy động lực học môn Toán lớp 12 phục vụ ôn thi tốt nghiệp THPT theo chuẩn GDPT 2018.

## 2. Các trang chức năng chính

### A. Dashboard Học tập (`/dashboard`)
- **Lời chào & Trạng thái**: Lời chào thân thiện kèm câu trích dẫn truyền cảm hứng học tập mỗi ngày.
- **Thẻ tóm tắt tiến độ**:
  1. Số bài học Toán 12 đã hoàn thành.
  2. Số câu hỏi đã luyện tập thành công.
  3. Chuỗi ngày học liên tục (Streak).
  4. Điểm dự kiến kỳ thi tốt nghiệp THPT.
- **Lối tắt bài học đang học dở**: Card lớn hiển thị tên bài học gần nhất kèm nút "Tiếp tục học".
- **Biểu đồ thời gian học tập & Năng lực theo chương**: Radar chart hoặc bar chart thể hiện độ thuần thục 6 chương Toán 12.

### B. Cấu trúc Chương & Bài học Toán 12 (`/subjects/math`, `/lessons/:lessonId`)
- Danh sách 6 chương lớn môn Toán 12:
  1. Chương 1: Ứng dụng đạo hàm để khảo sát và vẽ đồ thị của hàm số.
  2. Chương 2: Toạ độ của vectơ trong không gian.
  3. Chương 3: Các số đặc trưng đo mức độ phân tán cho mẫu số liệu ghép nhóm.
  4. Chương 4: Nguyên hàm và Tích phân.
  5. Chương 5: Phương pháp toạ độ trong không gian.
  6. Chương 6: Xác suất có điều kiện.
- **Giao diện bài học (`LessonView`)**:
  - Cột trái: Mục lục nội dung bài (Lý thuyết, Công thức trọng tâm, Ví dụ mẫu có lời giải, Bài tập củng cố).
  - Cột giữa: Nội dung bài học render LaTeX (KaTeX) chuẩn nét, công thức to rõ, hình vẽ trực quan.
  - Cột phải: Ghi chú cá nhân và trợ lý AI giải thích nhanh từng khái niệm.

### C. Luyện tập & Đề thi thử (`/practice`, `/exam-preparation`)
- Luyện tập theo chương, bài học hoặc ngẫu nhiên.
- Bộ đếm thời gian thi chuẩn, bảng điều hướng 50 câu hỏi, cờ đánh dấu câu hỏi chưa chắc chắn.
- Kết quả làm bài: Bảng điểm, tỷ lệ đúng/sai, phân tích chi tiết từng câu kèm lời giải từng bước.

### D. Trợ lý AI Gia sư (`/ai-tutor`)
- Giao diện hội thoại 2 cột: Danh sách cuộc trò chuyện bên trái, khung chat chính bên phải.
- Hỗ trợ nhập công thức Toán, giải thích từng bước giải (Step-by-step reasoning), gợi ý phương pháp giải thay vì đưa ngay đáp án cuối cùng.

### E. Lớp học, Sổ tay & Gói đăng ký (`/classes`, `/notes`, `/subscriptions`)
- Xem danh sách lớp học được giáo viên thêm vào, nộp bài tập về nhà đúng hạn.
- Sổ tay lưu trữ công thức yêu thích và các câu hỏi làm sai cần ôn tập lại.
- Trang gói học với 3 gói rõ ràng, tính năng minh bạch.
