# AITutor — Tài Liệu Bàn Giao Cuối Cùng (Final Handover)

- **Branch**: `feature/aitutor-payment-wallet-vietqr`
- **Checkpoint**: `12bbe6b0`
- **Database chính**: `localhost\SQLEXPRESS` / `StudyAIDb` (30/30 EF Core migrations)
- **Backup trước nâng cấp**: `D:\SQLBackups\StudyAIDb_pre_upgrade_20261205_1524.bak`

## 1. Hướng dẫn khởi động hệ thống

### SQL Server
- Instance: `localhost\SQLEXPRESS`
- Database: `StudyAIDb` (Windows Authentication / `Trusted_Connection=True;TrustServerCertificate=True;`)

### Backend (`StudyAI.Api`)
```powershell
$env:ASPNETCORE_ENVIRONMENT="Development"
$env:ConnectionStrings__DefaultConnection="Server=localhost\SQLEXPRESS;Database=StudyAIDb;Trusted_Connection=True;TrustServerCertificate=True;"
$env:ASPNETCORE_URLS="http://127.0.0.1:5000"
dotnet run --project D:\TN\backend\src\StudyAI.Api\StudyAI.Api.csproj --no-launch-profile
```

### Frontend (`ai-tutor-frontend`)
```powershell
cd D:\TN\frontend
$env:AI_TUTOR_API_ORIGIN="http://127.0.0.1:5000"
npm run dev -- --port 5173
```
Truy cập: `http://127.0.0.1:5173/`

## 2. Chức năng đã triển khai & xác minh
- **Learner**: Đăng ký/đăng nhập, tổng quan học tập, lộ trình Toán 12, bài học, luyện tập, đánh giá, lớp học, nộp bài tập, AI Tutor (text), ví điện tử, nạp tiền VietQR, mua gói đăng ký bằng ví/VietQR, theo dõi quyền lợi & quota AI.
- **Teacher**: Quản lý lớp học, học sinh, giao bài tập, chấm điểm (KaTeX), thống kê tiến độ.
- **Content Manager**: Quản lý danh mục Toán 12 (`grd_12`, `sub_math12`), soạn bài học, ngân hàng câu hỏi, kiểm duyệt & xuất bản (`Phê duyệt`, `Từ chối`, `Xuất bản`).
- **Admin**: Dashboard & biểu đồ hoạt động, quản lý người dùng/phân quyền, gói đăng ký, cấu hình AI Provider, cấu hình ngân hàng VietQR, đối soát thanh toán, nhật ký kiểm toán, quản lý yêu cầu hoàn tiền (GATED).

## 3. Điều kiện còn lại (ngoài phạm vi code)
1. **Cấu hình AI Provider**: Chưa có API key hợp lệ được cấu hình trong môi trường chạy; cần Admin cấu hình tại `/admin?view=ai` để bật AI Tutor live.
2. **Kiểm duyệt nội dung Toán 12**: 519 câu hỏi đang ở trạng thái chờ người kiểm duyệt toán học rà soát thủ công.
3. **Chính sách hoàn tiền**: Hạ tầng `refund_requests` đã sẵn sàng và được bảo vệ idempotency/over-refund; thực thi hoàn tiền vẫn ở trạng thái **GATED** chờ chủ dự án phê duyệt quy định hoàn tiền.
