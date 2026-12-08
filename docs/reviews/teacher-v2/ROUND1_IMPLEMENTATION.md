# Teacher V2 — Round 1 Implementation Report (A1: T00–T05)

- **Branch**: `feature/content-manager-v3`
- **Master Prompt**: `docs/prompts/TEACHER_V2_MASTER_PROMPT.md` (commit `2e6cb267`)
- **Baseline**: `16fd65357044fea9e4d0119bf645d013b44d5cb5` (Math12 technical acceptance)
- **Scope**: A1 — T00 (Foundation), T01 (Dashboard), T02 (Lớp học), T03 (Khóa học), T04 (Quản lý học viên trong lớp), T05 (Học liệu).
- **Out of Scope (untouched)**: T06–T08 (đợt 2), T09+, lịch giảng dạy, phân tích học tập, trợ lý AI, hỗ trợ, hồ sơ/cài đặt.

## 1. Ma trận Module / Route (T00–T05)

| Module | Route / View | FE Component | BE Controller / Service | Status |
|---|---|---|---|---|
| T00 Foundation | `/teacher/*` | `TeacherShell.tsx`, `teacher.css`, `useTeacherModalLock.ts`, `teacherStatus.ts` | AuthGate / JWT Role Policy | FIXED & VERIFIED |
| T01 Dashboard | `/teacher/overview` | `TeacherOverviewPage.tsx` | `TeacherAnalyticsController` (`/api/v1/teacher/classrooms`, `/alerts`), `TeacherWorkspaceController` (`/workspace/schedule`), `TeacherSubmissionsController` (`/teacher/submissions`) | FIXED & VERIFIED |
| T02 Lớp học | `/teacher/classrooms` | `TeacherClassroomsPage.tsx` | `TeacherClassroomsController`, `TeacherClassroomsService`, `TeacherWorkspaceController` (`/workspace/announcements`) | FIXED & VERIFIED |
| T03 Khóa học | `/teacher/courses` | `TeacherCoursesPage.tsx` | `TeacherCoursesController`, `TeacherCoursesService` | FIXED & VERIFIED |
| T04 Học viên | `/teacher/classrooms` (tab `Học sinh`) | `TeacherClassroomsPage.tsx` | `TeacherStudentsController`, `TeacherStudentsService`, `TeacherAnalyticsController` (`/students/{id}/academic-detail`) | FIXED & VERIFIED |
| T05 Học liệu | `/teacher/materials` | `TeacherMaterialsPage.tsx` | `TeacherWorkspaceController`, `TeacherWorkspaceService` (`/workspace/materials*`, `/workspace/assessment-sources`) | FIXED & VERIFIED |

## 2. Findings & Fixes (T1-xx)

- **T1-01 (P1 — T00 Shared Status & Modal Lock)**:
  - `frontend/src/teacher/teacherStatus.ts`: Bổ sung `approved` (`Đã duyệt`, `cm-badge-success`) và `rejected` (`Cần chỉnh sửa`, `cm-badge-danger`).
  - `frontend/src/teacher/useTeacherModalLock.ts`: Hỗ trợ tùy chọn `onEscape` để đóng modal bằng phím `Escape` khi không đang pending.
  - `frontend/src/teacher/teacher.css`: Bổ sung `.teacher-modal-body`, `.teacher-modal-footer` và `.teacher-course-modal` để modal cuộn sạch trên 375/768/1440.
- **T1-02 (P1 — T01 Dashboard Resilience)**:
  - `frontend/src/teacher/TeacherOverviewPage.tsx`: Chuyển `Promise.all` sang `Promise.allSettled` để lỗi một nguồn phụ không làm trắng toàn bộ KPI/bảng tổng quan; xóa unused import `CalendarDays`.
- **T1-03 (P1 — T02/T04 Classrooms & Students)**:
  - `backend/src/StudyAI.Api/Features/Teacher/TeacherClassroomsService.cs` & `TeacherClassroomsController.cs`:
    - Bắt `ValidationException` tại `UpdateClassroom` (tránh HTTP 500).
    - Kiểm tra `Name` không rỗng/tối đa 160 ký tự, `Status` chỉ nhận `active` hoặc `archived`.
    - Sinh mã lớp tự động bằng `CLS-{Guid:N[..6]}` thay vì timestamp modulo 100000 để tránh trùng mã khi tạo nhanh liên tiếp.
  - `backend/src/StudyAI.Api/Features/Teacher/TeacherWorkspaceService.cs`: Bổ sung validation độ dài `Title` (<= 200) và `Body` (<= 2000) trong `CreateAnnouncementAsync` khớp schema DB.
  - `frontend/src/teacher/TeacherClassroomsPage.tsx`:
    - Dùng dữ liệu trả về từ server khi lưu lớp (`POST`/`PUT`) thay vì merge tay form state.
    - Bổ sung thao tác Lưu trữ / Khôi phục lớp với xác nhận 2 bước (giữ nguyên lịch sử).
    - Bổ sung UI quản lý học viên ngay trong tab `Học sinh`: ghi danh theo email (`POST /api/v1/classrooms/{id}/students`), chuyển lớp (`POST /api/v1/classrooms/{targetId}/transfer-student`), và gỡ khỏi lớp có xác nhận 2 bước (`DELETE /api/v1/classrooms/{id}/students/{studentId}`) giữ nguyên lịch sử học tập.
    - Sửa `maxLength={2000}` cho nội dung thông báo lớp và mặc định môn `Toán học`, khối `12` khi tạo lớp mới.
- **T1-04 (P1 — T03 Teacher Courses)**:
  - `backend/src/StudyAI.Api/Features/Teacher/TeacherCoursesService.cs`: Bổ sung validation độ dài `Description` (<= 2000), `Subject` (<= 100), `Grade` (<= 32), và giá nguyên `0..100.000.000` VND.
  - `frontend/src/teacher/TeacherCoursesPage.tsx`: Chuẩn hóa hoàn toàn sang design baseline Teacher (`cm-card`, `cm-table`, `cm-btn`, `cm-badge`, `cm-modal`, `cm-alert`), bổ sung tìm kiếm + lọc trạng thái, modal tạo/sửa khóa học mặc định Toán 12, xác nhận 2 bước khi gửi duyệt (bỏ `window.confirm`), hiển thị lý do từ chối và nhãn badge `Chờ duyệt` đồng nhất với bộ lọc.
- **T1-05 (P1 — T05 Teacher Materials)**:
  - `backend/src/StudyAI.Api/Features/Teacher/TeacherWorkspaceService.cs`: Kiểm tra độ dài `Title` (<= 200), `FileName` (<= 255), `StoragePathOrUrl` (<= 500) và whitelist `Category` (`lecture_note`, `worksheet`, `reference`) khi upload.
  - `frontend/src/teacher/TeacherMaterialsPage.tsx`: Tách biệt `uploadClassroomId` và `filterClassroomId` (chọn `Tất cả lớp` không làm mất lớp đang chọn để tải lên), reset input file sau khi upload, hỗ trợ mở `external_link` HTTPS, dùng `Promise.allSettled`, và hiển thị bảng tra cứu **Học liệu hệ thống Toán 12 đã xuất bản** (`/api/v1/teacher/workspace/assessment-sources`) tách bạch khỏi tài liệu riêng của lớp.

## 3. Kiểm thử & Bằng chứng thực tế (Cô lập trên `StudyAIDb_Clean_{GUID}`)

- **Database Guard**: Toàn bộ test và Browser QA chạy trên `StudyAIDb_Clean_{GUID}` trong môi trường `Testing`; `StudyAIDb` production không bị đụng chạm.
- **Frontend (`d:\TN\frontend`)** (chạy sau lần sửa cuối):
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors, 7 warnings ở các file ngoài phạm vi A1)
  - `npm run build`: PASS (`vite build` thành công)
  - `npm test`: PASS (`2 test files, 19 tests passed`)
- **Backend Integration Tests (`StudyAI.IntegrationTests`, DB cô lập)** (chạy sau lần sửa cuối):
  - `dotnet test backend/tests/StudyAI.IntegrationTests --filter "FullyQualifiedName~Math12TeacherWorkspaceTests|FullyQualifiedName~ClassroomAssignmentIntegrationTests|FullyQualifiedName~AdminCoursesIntegrationTests" --no-restore --logger "trx;LogFileName=teacher-a1-final.trx"`
  - Kết quả: **PASS 17/17** (`Failed: 0, Passed: 17, Skipped: 0, Duration: 1m 12s`).
- **Backend Unit Tests (`StudyAI.UnitTests`)**:
  - `NOT RUN` (blocking compile error sẵn có ngoài phạm vi tại `LessonContentBlockValidationTests.cs:96` thiếu method Content Manager `CreateDraftRevisionFromPublishedAsync` trên stub; không sửa Content Manager theo ràng buộc Master Prompt).
- **API IDOR / RBAC Verification (Isolated Testing API `http://127.0.0.1:8000`)**:
  - Teacher B `GET /api/v1/classrooms/{cls1}` -> `403`
  - Teacher B `PUT /api/v1/classrooms/{cls1}` -> `403`
  - Teacher B `POST /api/v1/classrooms/{cls1}/students` -> `403`
  - Teacher B `PUT /api/v1/teacher/courses/{crs}` -> `403`
  - Learner `POST /api/v1/classrooms` -> `403`
  - Learner `GET /api/v1/teacher/courses` -> `403`
  - Learner `GET /api/v1/teacher/workspace/materials` -> `403`
- **Browser QA (`http://127.0.0.1:5173`, Isolated Testing DB)**:
  - Đăng nhập `teacher@studyai.internal`, kiểm tra T01 Overview, T02/T04 Classrooms & Students (ghi danh, xem tiến độ, chuyển lớp, đăng thông báo, lưu trữ/khôi phục), T03 Courses (tạo nháp, gửi duyệt), T05 Materials (upload, tách filter, thu hồi, nguồn Toán 12 đã xuất bản).
  - Responsive 1440x900, 768x1024, 375x812 + mobile drawer: PASS, không tràn ngang, 0 console errors, 0 HTTP 5xx.
  - Lưu ý nhỏ sau Browser QA: 2 phát hiện nhỏ (trùng mã lớp `CLS-*` khi tạo cùng giây và nhãn badge `Chờ xử lý` vs `Chờ duyệt`) đã được sửa ngay sau đó và xác minh lại qua build + 17/17 integration tests + 19/19 vitest.
