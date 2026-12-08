# Student V2 — Findings (SV00)

Phân loại theo mức độ: **P0** (nghiêm trọng/bảo mật/mất dữ liệu), **P1** (chức năng chính lỗi/cản sử dụng), **P2** (trùng lặp/UX/kiến trúc), **P3** (polish nhỏ).

## P1 — Chức năng & Trải nghiệm chính
- **SV-01 (P1 — Điều hướng quá tải & trùng lặp)**: `StudentShell.tsx` có 17 mục sidebar, nhiều mục trùng chức năng (`path` và `progress` dùng chung `StudentLearningProgressPage`; `practice`/`assessments`/`assignments`/`review` tách rời; `profile`/`settings` tách rời; `subscription`/`wallet` tách rời).
- **SV-02 (P1 — Bài tập & Đề kiểm tra Teacher bị tách rời)**: `assignments` (`StudentSelfServicePages.tsx`) và `assessments` (`StudentExamWorkspace.tsx` / `ClassroomExamsController`) tách làm 2 màn khác nhau, chưa đồng bộ luồng thống nhất với Teacher V2 (`Bài tập và kiểm tra`).
- **SV-03 (P1 — `StudentCoursesPage.tsx` sai design baseline & thiếu luồng)**: Dùng `.panel` (Admin CSS) thay vì `.student-surface`/`.cm-card`, chưa có chi tiết khóa học hoặc trạng thái đăng ký.

## P2 — Kiến trúc, Hợp nhất & Tối ưu
- **SV-04 (P2 — File monolithic)**: `StudentSelfServicePages.tsx` (27.8 KB) gộp 5 màn không liên quan (`Assignments`, `Classrooms`, `Mistakes`, `Notes`, `Support`); `StudentPracticeService.cs` (87.5 KB) và `StudentCurriculumService.cs` (59.7 KB) quá lớn, cần kiểm tra tách/lọc kỹ khi sửa ở các đợt sau.
- **SV-05 (P2 — Dual route / legacy path)**: `StudentShell.tsx` giữ cả `/subjects/*` (di sản đa môn cũ) map về `learn`; cần xác nhận giữ redirect an toàn và không để lộ UI đa môn.

## P3 — Polish
- **SV-06 (P3 — Cảnh báo ESLint sẵn có)**: `StudentLearnPage.tsx` (`payloadText` unused), `StudentPracticePage.tsx`, `StudentWalletPage.tsx`, `studentShared.tsx` có 5 cảnh báo `react-hooks/exhaustive-deps` / `no-unused-vars`.
