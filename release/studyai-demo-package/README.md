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
