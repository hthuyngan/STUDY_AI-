# STUDY_AI — GRADUATION RELEASE PACKAGE (DEMO)

## Yêu cầu môi trường
- .NET 10 SDK
- Bun 1.4+
- SQL Server Express (`localhost\SQLEXPRESS`) với database `StudyAIDb_Demo` (restore từ `backups/StudyAIDb_Demo_Source.bak` và chạy `dotnet ef database update`).

## Cấu hình
1. Sao chép `appsettings.Demo.template.json` thành `backend/src/StudyAI.Api/appsettings.Demo.json` (không commit file chứa key thật).
2. Điền `ConnectionStrings:DefaultConnection`, `Jwt:SecretKey` (>= 32 ký tự) và `Gemini:ApiKey` (nếu demo AI thật).

## Khởi chạy
```powershell
.\start-demo.ps1
```
- Frontend Demo: `http://127.0.0.1:5175/`
- Backend Demo: `http://127.0.0.1:8012/`

## Cấu hình Gemini AI thật
Thiết lập biến môi trường trước khi chạy `start-demo.ps1` (hoặc nhập khi script hỏi):
```powershell
$env:Llm__Provider = "gemini"
$env:Llm__Model    = "gemini-3.5-flash-lite"
$env:Llm__ApiKey   = "<YOUR_GEMINI_API_KEY>"
```

## Hướng dẫn cấu hình AI Provider trên máy mới (qua giao diện Admin)
1. Khởi động website bằng `.\start-demo.ps1`.
2. Đăng nhập bằng tài khoản **Admin**.
3. Mở mục **API & Model AI** (`/admin?view=ai`).
4. Chọn **Provider** (`Google Gemini`, `OpenAI` hoặc `OpenRouter`).
5. Nhập **API key** thật vào ô cấu hình.
6. Bấm **Tải model** và chọn model hỗ trợ sinh nội dung.
7. Bấm **Kiểm tra & sinh thử** để xác nhận kết nối.
8. Bấm **Kích hoạt** để áp dụng ngay cho toàn hệ thống.
9. Đăng nhập **Student** và sử dụng **Gia sư AI** (`/student/ai-tutor`).
