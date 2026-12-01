# SYSTEM INTEGRATION ACCEPTANCE REPORT (P01–P02)

## A. Môi trường
- **Branch**: `feature/student-role-vibe-redesign`
- **Commit SHA**: `8389cd32d0fb4d5d3e54064a759ebdd36a6bc1f9`
- **Frontend URL**: `http://127.0.0.1:5173/` (Vite + React + TypeScript + Bun 1.4.3)
- **Backend URL**: `http://localhost:8000` (ASP.NET Core .NET 10)
- **Database**: SQL Server Local (`StudyAIDb`, read-only inspection)

---

## B. Student Acceptance (S18–S29 & 14 Routes)

| Khu vực / Route | Trạng thái | Kết quả xác minh thực tế |
|---|---|---|
| S01 `/student/overview` | **PARTIAL** | `0.9` hiển thị đúng `9,0 / 10`. Tuy nhiên `dashboard-stats` (`9/9`, `100%`) lệch với `recentAttempts` (5 lượt `9/10`). |
| S02 `/student/learn` | **PARTIAL** | 6 chương / 19 bài Toán 12, không còn raw object keys/YAML, video & nav bài trước/sau + từng câu hỏi hoạt động. Còn lỗi raw LaTeX ở mục `Công thức` và double-wrapped `$...$` + badge `multiple-choice` ở `Kiểm tra nhanh`. |
| S03 `/student/practice` | **PARTIAL** | Đủ 7 bộ lọc, pool `683` câu, danh sách phiên chưa hoàn thành. Lỗi: chọn `Chủ đề` gửi tên tiếng Việt làm `skillId` khiến kết quả về `0`. |
| S04 `/student/assessments` | **PASS** | 9 lượt làm bài (`Đã hoàn thành`, `9,0 / 10`), modal `Chi tiết` hoạt động (`HTTP 200`), 4 blueprint có nhãn tiếng Việt, không có nút giả. |
| S05 `/student/assignments` | **PASS** | `GET /api/v1/assignments` (`200 []`), empty state sạch (chưa có lớp nên chưa test nộp bài). |
| S06 `/student/path` | **PASS** | `GET /api/v1/ai/learning-path` (`200`), 4 bước đề xuất kèm nút hành động (`Mở bài học`, `Làm bài có tính giờ`). |
| S07 `/student/progress` | **PARTIAL** | `knowledge-profile` (`200`), có mastery & chủ đề mạnh/yếu. Thiếu dữ liệu độ khó trên lượt test cũ và `Lượt học gần đây` hiện `1/1 · 10,0 / 10` lệch với Overview. |
| S08 `/student/ai-tutor` | **PASS** (read-only) | Hết crash trắng màn hình và `destroy is not a function`. SPA & direct nav OK, `/api/v1/ai/status` (`gemini-3.5-flash-lite`, `AI thật`) khớp UI. |
| S09 `/student/classrooms` | **PASS** | `GET /api/v1/learner/workspace/classrooms` (`200 []`), form nhập mã lớp & empty state sạch. |
| S10 `/student/review` | **PASS** | `GET /api/v1/learner/workspace/mistakes` (`200 []`), empty state sạch. |
| S11 `/student/notes` | **PASS** | `GET /api/v1/me/notes` (`200 []`), empty state sạch. |
| S12 `/student/support` | **PASS** | `GET /api/v1/support/tickets` (`200`), dùng đúng self-service API. |
| S13 `/student/profile` | **PASS** | Hiển thị đúng thông tin học sinh và thống kê cơ bản. |
| S14 `/student/settings` | **PASS** | Hiển thị trạng thái AI và ghi chú rõ giới hạn subscription/entitlement. |
| Legacy Routing | **PARTIAL** | `/dashboard` -> `/student/overview` OK; `/learn` -> `/student/overview` (sai đích); `/ai-tutor` -> URL `/student/ai-tutor` nhưng render `Tổng quan`. |

---

## C. Integration Matrix (INT01–INT14)

| Mã | Luồng nghiệp vụ | Frontend | Backend | Kết quả | Bằng chứng / Ghi chú |
|---|---|---|---|---|---|
| INT01 | Admin & Tài khoản (`AuthGate`) | `AuthGate.tsx`, `App.tsx` | `AuthController` | **PASS** | Đăng nhập & điều hướng role hoạt động; không ghi nhận điều hướng sai role. |
| INT02 | Admin & AI | `AiManagement.tsx`, `StudentAiTutorPage.tsx`, `TeacherAiAssistantPage.tsx` | `/api/v1/ai/status`, `/conversations` | **PASS** (read-only) | `/api/v1/ai/status` trả `gemini` / `AI thật` / `isReady: true`. |
| INT03 | Content → Bài học Student | `ContentLessonsPage.tsx`, `StudentLearnPage.tsx` | `/api/v1/curriculum/*` | **PARTIAL** | 19 bài đã xuất bản khớp; còn lỗi render LaTeX ở `Công thức` & `Kiểm tra nhanh`. |
| INT04 | Content → Luyện tập Student | `ContentQuestionsPage.tsx`, `StudentPracticePage.tsx` | `/api/v1/practice/*` | **PARTIAL** | Pool 683 câu thật; lỗi filter `Chủ đề` gửi tên tiếng Việt làm `skillId` -> `0` câu. |
| INT05 | Content → Teacher | `ContentAssessmentsPage.tsx`, `TeacherAssignmentsPage.tsx` | `/api/v1/teacher/workspace/assessment-sources` | **PASS** | Teacher nhận đủ 34 đề mẫu đã xuất bản từ Content. |
| INT06 | Teacher & Classroom | `TeacherClassroomsPage.tsx`, `StudentSelfServicePages.tsx` | `/api/v1/classrooms`, `/learner/workspace/classrooms` | **BLOCKED** | Tài khoản test có `0` lớp nên chưa kiểm chứng runtime có dữ liệu. |
| INT07 | Giao bài | `TeacherAssignmentsPage.tsx`, `StudentSelfServicePages.tsx` | `/api/v1/assignments` | **BLOCKED** | Chưa có lớp/bài tập thật để kiểm chứng E2E. |
| INT08 | Nộp bài | `StudentSelfServicePages.tsx`, `TeacherGradingPage.tsx` | `/api/v1/teacher/submissions` | **BLOCKED** | Chưa có bài nộp thật để kiểm chứng E2E. |
| INT09 | Chấm điểm | `TeacherGradingPage.tsx` | `/api/v1/teacher/grades` | **BLOCKED** | Chưa có bài nộp thật để kiểm chứng E2E. |
| INT10 | Luyện tập → Hồ sơ năng lực | `StudentPracticePage.tsx`, `StudentLearningProgressPage.tsx` | `dashboard-stats`, `knowledge-profile` | **PARTIAL** | Phạm vi thống kê khác nhau; dữ liệu seed `att_test_*` lệch giữa `9/10` và `1/1`. |
| INT11 | Học tập cá nhân hóa | `StudentLearningProgressPage.tsx`, `StudentOverviewPage.tsx` | `StudentAdaptiveLearningController` | **PASS** | **Rule-based** dựa trên `knowledge-profile` + `weakTopics` + thứ tự chương trình (không phải ML). |
| INT12 | Hỗ trợ người dùng | `SupportRequestForm.tsx`, `TeacherSupportPage.tsx`, `StudentSelfServicePages.tsx` | `/api/v1/support/tickets` | **PASS** (Student) | Student dùng đúng self-service API (`200`). |
| INT13 | Gói đăng ký & Entitlement | `SubscriptionsManagement.tsx`, `StudentAccountPages.tsx` | Admin Subscriptions | **PARTIAL** | Admin có UI quản lý; Student chưa có UI/API mua gói hay quota dashboard. |
| INT14 | Bảo mật & Phân quyền | `AuthGate.tsx` | RBAC / Ownership | **PASS** | Modal chi tiết đề thi Student giới hạn đáp án theo trạng thái phát hành. |

---

## D. Defect Backlog

| Mã | Role | Route | Mức độ | Hiện tượng | API / Root cause | File dự kiến sửa |
|---|---|---|---|---|---|---|
| DEF-01 | Student | `/student/practice` | **P1** | Chọn `Chủ đề` làm `Câu hỏi phù hợp` về `0` | Gửi tên chủ đề tiếng Việt làm `skillId` | `frontend/src/student/StudentPracticePage.tsx` |
| DEF-02 | Student | `/student/learn` | **P1** | Lộ raw LaTeX ở `Công thức` & double-wrapped `$...$` ở `Kiểm tra nhanh` | Chưa bọc `MathRenderer` / parse đúng `$` | `frontend/src/student/StudentLearnPage.tsx` |
| DEF-03 | Student | `/ai-tutor`, `/learn` | **P2** | `/ai-tutor` redirect URL đúng nhưng render `Tổng quan`; `/learn` về `Overview` | Legacy route mapping trong `StudentWorkspace.tsx` | `frontend/src/student/StudentWorkspace.tsx` |
| DEF-04 | Student | `/student/overview`, `/student/progress` | **P2** | Lệch số liệu `9/10` vs `1/1` trên `att_test_*` | Dữ liệu seed `att_test_*` trong DB | Seed / Demo DB |
| DEF-05 | Teacher | `/teacher/classrooms`, `/assignments` | **P2** | Modal tràn chiều cao ở `1366×768` | Thiếu `max-height` / scroll body modal | `frontend/src/teacher/teacher.css` |

---

## E. Graduation Readiness
- **Đã xác minh**: AuthGate đa role, Content 8 route, Student 14 route (AI Tutor ổn định, Learn 6 chương/19 bài, Assessments, Learning Path rule-based, Support self-service).
- **Chưa xác minh runtime (do thiếu dữ liệu lớp/bài tập)**: INT06–INT09 (Classroom, Giao bài, Nộp bài, Chấm điểm).
- **Chưa triển khai (Phạm vi đồ án)**:
  - *Bắt buộc/Nên có cho bảo vệ*: Tạo dữ liệu **Demo Database** có sẵn 1 lớp, 1 bài tập, 1 bài nộp để demo trọn luồng Teacher ↔ Student.
  - *Có thể loại khỏi phạm vi*: Student subscription/payment gateway, Teacher schedule CRUD, Blueprint-based assessment launch.
- **Kiến nghị báo cáo Word**: Mô tả rõ hệ thống **Học tập cá nhân hóa** dùng thuật toán **rule-based adaptive** dựa trên `knowledge-profile` và `weakTopics` (không tuyên bố dùng ML/Deep Learning).
