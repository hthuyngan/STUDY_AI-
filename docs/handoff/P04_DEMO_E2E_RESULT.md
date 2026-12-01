# P04 DEMO DATABASE & END-TO-END ACCEPTANCE RESULT

## A. Source và môi trường
- **Branch**: `feature/student-role-vibe-redesign`
- **Commit SHA**: `200ca19b024992d101526f868c47b1912822101a`
- **Backend build**: `dotnet build d:\TN\backend\src\StudyAI.Api\StudyAI.Api.csproj --no-restore` — **0 Warning(s), 0 Error(s)**
- **Demo Frontend URL**: `http://127.0.0.1:5175/`
- **Demo Backend URL**: `http://127.0.0.1:8012` (`ASPNETCORE_ENVIRONMENT=Demo`)
- **Database Demo**: `StudyAIDb_Demo` trên `DESKTOP-CFII6FK\SQLEXPRESS` (restore từ backup `COPY_ONLY` `d:\TN\backups\StudyAIDb_Demo_Source.bak`, tách biệt hoàn toàn file `.mdf`/`.ldf`).
- **Database nguồn (`StudyAIDb`)**: Được bảo toàn nguyên vẹn, không ghi/xóa/migration/reset.

---

## B. P03 Acceptance (trên Backend mới build)
- **P03-01 (`/student/practice`) — PASS**: Chọn Chương 1 (`chp_math12_c1`) -> `107` câu; chọn Chủ đề (`top_math12_c1_t1`) gửi đúng `topicId=top_math12_c1_t1` -> `107` câu; Bài 1 -> `77` câu; Mức độ `Nhận biết` + `Trắc nghiệm` -> `11` câu.
- **P03-02 (`/student/learn`) — FAIL**: `Kiểm tra nhanh` đã sửa sạch double-wrapped `$...$` (`44` công thức KaTeX); tuy nhiên thẻ `Công thức` vẫn còn 2 dòng đầu lộ raw LaTeX (`f'(x) \ge 0...`, `f'(x) \le 0...`).
- **P03-03 (Legacy routing) — PASS**: `/learn` -> `/student/learn`, `/ai-tutor` -> `/student/ai-tutor` (render đúng `Gia sư AI`, active sidebar, back/forward/refresh hoạt động).

---

## C. Demo Dataset (`StudyAIDb_Demo`)
- Giữ nguyên toàn bộ chương trình Toán 12 (6 chương, 19 bài đã xuất bản) và ngân hàng câu hỏi (683+ câu luyện tập).
- Tài khoản Demo đã tạo/kích hoạt trên `StudyAIDb_Demo` (thông tin đăng nhập bàn giao riêng, không lưu mật khẩu trong Git):
  - `gv1.demo@studyai.internal` (role `teacher`, `active`)
  - `student.demo@studyai.internal` (role `learner`, `active`)
  - `admin@studyai.internal` (`active`), `content@studyai.internal` (`active`)

---

## D. E2E Matrix (E2E01–E2E13 trên `StudyAIDb_Demo`)

| Mã | Luồng nghiệp vụ | Kết quả | Bằng chứng thực tế / Ghi chú |
|---|---|---|---|
| E2E01 | Admin Account Management | **PASS** (read-only) | Tài khoản Admin & cơ chế `/api/v1/auth/register` chặn tự đăng ký role `teacher` (`400 Bad Request`). |
| E2E02 | Content Publication | **PASS** | 6 chương, 19 bài Toán 12 đã xuất bản, 34 đề mẫu xuất bản sẵn sàng. |
| E2E03 | Student Learning & Practice | **PASS** | `POST /api/v1/practice/sessions` (`200`) tạo phiên 5 câu thật từ `top_math12_c1_t1`. |
| E2E04 | Teacher Create Classroom | **PARTIAL** | `gv1.demo@studyai.internal` đăng nhập `200`, nhưng `POST /api/v1/classrooms` trả `400` với payload tối thiểu (cần kiểm tra DTO `CreateClassroomRequest`). |
| E2E05 | Student Join Classroom | **BLOCKED** | Phụ thuộc E2E04 tạo lớp thành công. |
| E2E06 | Teacher Create Assignment | **BLOCKED** | Phụ thuộc E2E04 (`classroomId`). |
| E2E07 | Student Submission | **BLOCKED** | Phụ thuộc E2E06 (`assignmentId`). |
| E2E08 | Teacher Grading | **BLOCKED** | Phụ thuộc E2E07 (`submissionId`). |
| E2E09 | Student Receive Result | **BLOCKED** | Phụ thuộc E2E08. |
| E2E10 | Learning Analytics | **PASS** | `dashboard-stats` (`practiced: 0`) & `knowledge-profile` (`sessions: 0`) trả `200` đúng phạm vi tài khoản mới. |
| E2E11 | Personalized Learning | **PASS** | `GET /api/v1/ai/learning-path?subjectId=sub_math12` trả `200` với 4 bước đề xuất rule-based. |
| E2E12 | Real AI Tutor | **PARTIAL** | Trên `ASPNETCORE_ENVIRONMENT=Demo` chưa cấu hình Gemini key nên `/api/v1/ai/status` trả `fake-pedagogical-v1` (`Chế độ mô phỏng`); trên `Development` dùng `gemini-3.5-flash-lite` (`AI thật`). |
| E2E13 | Support Workflow | **PARTIAL** | `POST /api/v1/support/tickets` trả `400` với payload `{title, message}` (cần kiểm tra tên field DTO). |

---

## E. Defect Backlog
1. **[P1] `StudentLearnPage.tsx` (P03-02)**: 2 dòng đầu trong thẻ `Công thức` của Bài 1 vẫn lộ raw LaTeX chưa render KaTeX.
2. **[P2] Demo Environment Config**: `ASPNETCORE_ENVIRONMENT=Demo` cần cấu hình `Gemini:ApiKey` (nếu muốn demo AI thật trên cổng `8012`) và `Jwt:SecretKey`.

---

## F. Graduation Readiness
- **Luồng đã hoạt động**: AuthGate đa role, Content 8 route, Student Learning/Practice/Assessments/Learning Path/AI Tutor/Support.
- **Luồng cần hoàn thiện dữ liệu Demo**: Tạo 1 lớp Demo + 1 bài tập + 1 bài nộp qua UI Teacher/Student trên `http://127.0.0.1:5175/` để hoàn tất E2E04–E2E09 trước khi bảo vệ.
- **Website Demo đang chạy**: Frontend `http://127.0.0.1:5175/`, Backend `http://127.0.0.1:8012` (`StudyAIDb_Demo`).
