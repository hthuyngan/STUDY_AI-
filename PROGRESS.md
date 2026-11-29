# STUDY_AI — Tiến độ hiện hành (2026-11-29)

- **Baseline Git**: `ac90d6fe`
- **Trạng thái Admin**: DONE (giữ nguyên toàn bộ Admin, Authentication và RBAC).
- **Trạng thái Content Manager (`/content`)**: DONE (đã bàn giao ở commit `844865a3`).
- **Trạng thái Teacher (`/teacher`)**: **DONE** (đã triển khai đủ 9 trang theo `TEACHER_MASTER_PLAN.md`, build PASS):
  - **Nhóm A**: `AuthGate.tsx` (hỗ trợ role `teacher` và `admin` vào `/teacher`), `TeacherShell.tsx` (9 mục điều hướng, breadcrumb, mobile drawer).
  - **Nhóm B**: `TeacherOverviewPage.tsx`, `TeacherSchedulePage.tsx` (Ngày/Tuần/Tháng/Danh sách, lọc theo lớp, gộp hạn nộp thực tế).
  - **Nhóm C**: `TeacherClassroomsPage.tsx` (đúng 4 tab: Tổng quan, Học sinh, Bài tập, Thông báo; dialog chỉnh sửa lớp; không thêm/chuyển học sinh thủ công) + `docs/handoff/TEACHER_BACKEND_GAPS.md`.
  - **Nhóm D**: `TeacherAssignmentsPage.tsx` (Bài tập & Đề kiểm tra với `MathEditor`/`MathRenderer`), `TeacherMaterialsPage.tsx` (upload `multipart/form-data`, download, xoá).
  - **Nhóm E**: `TeacherGradingPage.tsx`, `TeacherAnalyticsPage.tsx`.
  - **Nhóm F**: `TeacherAiAssistantPage.tsx`, `TeacherSupportPage.tsx` (`SupportRequestForm.tsx`).
  - **NEED_BACKEND (`docs/handoff/TEACHER_BACKEND_GAPS.md`)**: CRUD lịch giảng dạy và luồng đăng ký lớp có thu phí / giới hạn 1 lớp mỗi học sinh.
