# STUDY_AI — Tài liệu bàn giao chuyển máy (Machine Transfer Handover)

- **Ngày bàn giao:** 2026-12-17
- **Repository:** `https://github.com/hthuyngan/STUDY_AI-.git` (`hthuyngan/STUDY_AI-`)
- **Workspace máy cũ:** `D:\TN`
- **Branch bàn giao:** `codex/machine-transfer-20261217-wip`
- **Branch gốc đang phát triển:** `codex/student-time-tracking` (`b2283a79`)
- **Commit WIP bảo toàn thay đổi chưa commit:** `c67757ae` (`chore(wip): preserve uncommitted local changes for machine transfer`)

> **Lưu ý quan trọng về nhánh:** Trên remote đã có sẵn nhánh `origin/codex/machine-transfer-20261217` (commit `9ae8bc54` — *feat: refine personalized learning and student experience*). Để không ghi đè hoặc mất dữ liệu trên nhánh đó, toàn bộ trạng thái hiện tại của máy cũ (nhánh `codex/student-time-tracking` + 7 file WIP) được bảo toàn trên nhánh `codex/machine-transfer-20261217-wip`.

---

## 1. Tổng quan dự án & Kiến trúc hiện tại
- **Backend:** ASP.NET Core (.NET 10.0) Modular Monolith (`backend/StudyAI.sln`), sử dụng Entity Framework Core + SQL Server, ASP.NET Data Protection cho secret AI provider, `DatabaseSafetyGuard` (fail-closed nếu thiếu `ConnectionStrings:DefaultConnection`, bảo vệ `StudyAIDb`).
- **Frontend:** React + TypeScript + Vite (`frontend/`), Vitest cho unit/component tests, ESLint + `tsc --noEmit` + `vite build`.
- **Database:** SQL Server (`StudyAIDb` cho dev/demo được bảo vệ; `StudyAIDb_Clean_{GUID}` cho automated/integration tests).

---

## 2. Kiểm kê Branch, Stash và Worktree
- **Worktree:** Chỉ có 1 worktree tại `D:\TN`.
- **Stash:** Trống (`git stash list` không có mục nào).
- **Local branches đã kiểm kê:**
  - `codex/machine-transfer-20261217-wip` (nhánh bàn giao hiện tại, chứa `b2283a79` + WIP `c67757ae` + `docs/handover/*`).
  - `codex/student-time-tracking` (`b2283a79`, đã đồng bộ với `origin/codex/student-time-tracking`).
  - `backup/local-20261214` (`b2fed10d`, đã đồng bộ với `origin/backup/local-20261214`).
  - `feature/unified-course-content-management` (`4afe0631`, `behind 1` so với `origin/feature/unified-course-content-management` tại `33c3650f`).

---

## 3. Trạng thái các tính năng trọng tâm
1. **Student Time Tracking (`codex/student-time-tracking`, `b2283a79`):**
   - **Trạng thái:** Đã triển khai & rà soát đối kháng đạt yêu cầu (8/8 frontend tests, 6/6 backend unit tests, 1/1 SQL integration test trên `StudyAIDb_Clean_{GUID}`).
   - **Chưa làm:** Chưa chạy Browser E2E thực tế; chưa merge vào `main`.
2. **Gộp luồng khóa học vào lớp học & Course Enrollment (`feature/unified-course-content-management`):**
   - **Trạng thái:** Đã triển khai nhiều vertical slice (Course-only grading, schedule milestones, teacher assignments, materials/announcements, retirement of legacy classroom join-by-code `410 Gone`, `AddOnlineCourseUrl`).
   - **Chưa nghiệm thu:** Regression đầy đủ M01–M04, 4-role Browser QA, và các mục P00–P14 còn mở theo `PROGRESS.md`.
3. **Luồng đăng ký bằng mã lớp (Legacy Classroom Join):**
   - **Trạng thái:** Đã ngừng hỗ trợ (retired) theo thiết kế gộp khóa học vào lớp học: endpoint POST trả `410 Gone`, UI/API tham gia lớp bằng mã đã được gỡ ở phía học sinh, chỉ giữ quyền đọc lịch sử lớp cũ.
4. **PERF05 & Hiệu năng:**
   - **Trạng thái:** Đã có các bài test phân trang/hiệu năng (`tests/pagination.test.tsx`), nhưng đo kiểm PERF01–PERF05 liên tục trên môi trường thật vẫn ở trạng thái mở.
5. **SePay LIVE & Local Polling:**
   - **Trạng thái:** `NOT READY` cho LIVE; polling API v2 mới có entry point ở service, chưa nối `BackgroundService` và chưa test end-to-end.

---

## 4. Môi trường & Cấu hình trên máy mới
- **SDK / Runtime đã kiểm kê trên máy cũ:**
  - `.NET SDK`: `10.0.405`
  - `Node.js`: `v24.19.0`
  - `npm`: `11.17.0`
  - `Git`: `2.56.1.windows.2`
- **File cấu hình cần kiểm tra / chuyển thủ công (KHÔNG đưa secret lên Git):**
  - `backend/src/StudyAI.Api/appsettings.Development.json` (chứa `ConnectionStrings:DefaultConnection`, `JwtSettings`, cấu hình local).
  - `backend/src/StudyAI.Api/appsettings.json`, `appsettings.Demo.json`, `appsettings.Testing.json`.
  - .NET User Secrets (nếu có cấu hình riêng cho API key/JWT/SePay trên máy cũ).
  - Thư mục `uploads/` hoặc storage ngoài DB (nếu có dữ liệu tài liệu/ảnh đã upload local).

---

## 5. Sử dụng CSDL hiện có trên máy mới (QUAN TRỌNG)
- Máy mới **đã có sẵn CSDL**. **TUYỆT ĐỐI KHÔNG** reset, drop, truncate, ghi đè hoặc chạy migration tự động lên `StudyAIDb` khi chưa kiểm tra schema.
- **Danh sách EF Core Migrations hiện có (41 migrations):** từ `20261107094945_InitialSqlServerCreate.cs` đến `20261216000000_AddOnlineCourseUrl.cs`.
- **Cách kiểm tra tương thích trên máy mới:**
  1. Kiểm tra bảng `__EFMigrationsHistory` trên CSDL máy mới xem đã có đến `20261216000000_AddOnlineCourseUrl` chưa.
  2. Chạy `dotnet ef migrations list --project backend/src/StudyAI.Infrastructure --startup-project backend/src/StudyAI.Api` (chỉ đọc, không apply) để đối chiếu.
  3. Chỉ chạy automated/integration tests trên DB cô lập `StudyAIDb_Clean_{GUID}` theo `AGENTS.md`.

---

## 6. Thứ tự ưu tiên tiếp tục công việc trên máy mới
1. Checkout `codex/machine-transfer-20261217-wip` (và đối chiếu thêm `origin/codex/machine-transfer-20261217` nếu cần).
2. Cấu hình `appsettings.Development.json` / User Secrets kết nối tới CSDL hiện có trên máy mới (an toàn, chỉ đọc kiểm tra schema trước).
3. Chạy `dotnet build backend/StudyAI.sln`, `npm run build` (trong `frontend/`), `dotnet test` và `npm test -- --run`.
4. Quyết định merge `codex/student-time-tracking` (đã review đạt) khi sẵn sàng.
5. Tiếp tục kiểm thử M01–M04, Browser QA 4 role, và các mục còn mở trong `PROGRESS.md`.
