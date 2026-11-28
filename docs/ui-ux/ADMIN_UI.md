# ADMIN_UI.md — Admin Portal UI/UX Specification

Tài liệu thiết kế chi tiết cổng Quản trị viên (**Admin Portal** — `/admin`).

## 1. Mục tiêu & Luồng nghiệp vụ
Cổng Admin phục vụ quản lý người dùng, kiểm soát mô hình AI, hạ tầng API, gói đăng ký, doanh thu và an toàn hệ thống.

## 2. Các trang chức năng chính

### A. Dashboard Quản trị (`/admin`)
- **Header**: Tiêu đề "Trung tâm Quản trị Hệ thống", nhãn trạng thái hệ thống `Hoạt động bình thường`.
- **4 Thẻ thống kê đầu trang**:
  1. Tổng người dùng hoạt động (Số lượng thực tế, phân bổ theo vai trò).
  2. Số lượng câu hỏi Toán 12 trong ngân hàng (`3.746` câu).
  3. Lượt gọi AI Tutor trong tuần.
  4. Doanh thu gói đăng ký trong tháng.
- **Biểu đồ cột chính (BarChart)**: Biểu đồ cột phân bổ người dùng học tập và truy vấn AI theo từng ngày trong tuần bằng thư viện `recharts`, dùng màu `#52634B` (cột chính) và `#829478` (cột phụ).
- **Danh sách thao tác nhanh**: Quản lý tài khoản, Kiểm duyệt học liệu, Cấu hình API, Xem nhật ký lỗi.

### B. Quản lý Người dùng & Phân quyền (`/admin/users`, `/admin/roles`)
- **Bộ lọc**: Tìm kiếm theo tên/email/SĐT, lọc theo vai trò (Học viên, Giáo viên, Biên tập viên, Quản trị viên), lọc theo trạng thái tài khoản.
- **Bảng dữ liệu**: Avatar, Tên người dùng, Email, Vai trò (kèm StatusBadge), Ngày tạo, Trạng thái (Hoạt động/Khóa), Thao tác (Chỉnh sửa, Đặt lại mật khẩu, Khóa/Mở khóa).

### C. Quản lý API & Mô hình AI (`/admin/api-management`, `/admin/operations`)
- Danh sách API Key, nhà cung cấp AI, quota sử dụng, thời gian phản hồi trung bình, tỷ lệ lỗi.
- Trình kiểm tra kết nối AI với phản hồi thời gian thực.

### D. Gói đăng ký & Giao dịch (`/admin/subscriptions`)
- Quản lý 3 gói đăng ký chính: Cơ bản (Miễn phí), Tiêu chuẩn (Học tập chuyên sâu), Nâng cao (Gia sư AI không giới hạn).
- Bảng lịch sử giao dịch: Mã thanh toán, Học sinh, Gói học, Số tiền, Thời gian, Trạng thái thành công.

### E. Hỗ trợ, Nhật ký & Cài đặt (`/admin/tickets`, `/admin/audit-logs`, `/admin/settings`)
- Danh sách yêu cầu hỗ trợ từ học sinh và giáo viên, phân loại theo mức độ ưu tiên.
- Nhật ký bảo mật ghi lại các thao tác thay đổi dữ liệu nhạy cảm.
