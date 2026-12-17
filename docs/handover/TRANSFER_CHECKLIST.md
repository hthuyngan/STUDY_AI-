# TRANSFER_CHECKLIST — Checklist bàn giao máy cũ -> máy mới

## 1. Đã đồng bộ qua GitHub
- [x] Toàn bộ mã nguồn dự án trên nhánh `codex/machine-transfer-20261217-wip` (bao gồm `codex/student-time-tracking` `b2283a79` + WIP `c67757ae` + `docs/handover/*`).
- [x] Nhánh `codex/student-time-tracking` (`b2283a79`).
- [x] Nhánh `backup/local-20261214` (`b2fed10d`).
- [x] Nhánh `origin/feature/unified-course-content-management` (`33c3650f`).
- [x] Nhánh `origin/codex/machine-transfer-20261217` (`9ae8bc54`).

## 2. Cần chuyển thủ công (nếu dùng cấu hình/dữ liệu local)
- [ ] `backend/src/StudyAI.Api/appsettings.Development.json` (connection string, JWT, cấu hình local — không chứa trong Git nếu có secret).
- [ ] .NET User Secrets (nếu có lưu API key Gemini/OpenAI/OpenRouter/SePay trên máy cũ).
- [ ] Thư mục `uploads/` hoặc file media/tài liệu local ngoài DB (nếu có).

## 3. Cần kiểm tra trên máy mới
- [ ] Cài đúng phiên bản `.NET SDK 10.0.x`, `Node.js v24.x`, `npm 11.x`.
- [ ] Chạy `dotnet restore backend/StudyAI.sln` và `cd frontend && npm install`.
- [ ] Kiểm tra bảng `__EFMigrationsHistory` trên CSDL máy mới so với 41 migrations trong repo (mới nhất: `20261216000000_AddOnlineCourseUrl`).
- [ ] Chạy `dotnet build backend/StudyAI.sln`, `npm run build`, `dotnet test`, `npm test -- --run`.

## 4. Không cần chuyển
- [x] Toàn bộ database `StudyAIDb` (máy mới đã có CSDL riêng).
- [x] `node_modules/`, `bin/`, `obj/`, `dist/` (tạo lại bằng `npm install` và `dotnet build`).

## 5. Chưa xác minh
- [ ] Browser E2E 4-role trên môi trường máy mới.
- [ ] Đo kiểm PERF01–PERF05 liên tục.
