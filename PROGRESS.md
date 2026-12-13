# STUDY_AI — Tiến độ hiện hành (2026-11-29)

## Admin AI Provider Management (2026-12-01)

- **IMPLEMENTATION COMPLETE — LOCAL ACCEPTANCE PENDING.** Branch `feature/student-role-vibe-redesign`; phần việc này bắt đầu từ remote tip `5ec24d9`.
- Đã thêm quản lý provider Google Gemini, OpenAI, OpenRouter; model discovery trực tiếp; API key write-only mã hóa bằng ASP.NET Data Protection; test auth/generation có rate limit; kích hoạt nguyên tử và history không chứa secret.
- Runtime AI tiếp tục dùng `ILlmProvider` hiện có. Mỗi lượt generate resolve cấu hình active từ DB và giữ snapshot cho request; config mới áp dụng cho request kế tiếp. Usage/token/quota/subscription service không bị thay schema. Không có migration mới do tái sử dụng `system_settings`.
- Gemini hiện gửi native `v1beta generateContent`, parse `candidates` và `usageMetadata`; lỗi auth/model/rate-limit/quota/upstream được phân biệt mà không trả raw provider error.
- Quality gate cuối: backend solution build PASS (0 warning, 0 error); frontend typecheck PASS; frontend production build PASS (Vite cảnh báo bundle chính vượt 500 kB); targeted `AiProviderRuntimeAdapterTests` PASS (3/3); `git diff --check` PASS.
- Cloud không có provider secret live và egress provider bị giới hạn; không thử lấy secret từ môi trường người dùng. Gemini/OpenAI/OpenRouter live smoke test, SQL Server concurrency/persistence và browser Admin acceptance được bàn giao Anti Local. Hướng dẫn: `docs/operations/AI_PROVIDER_MANAGEMENT.md` và addendum trong `FINAL_LOCAL_HANDOFF.md`.
- Không sửa `start-demo.ps1`: file này không có trong repository hiện tại. README liên kết hướng dẫn Admin/AI; không đưa API key vào `appsettings.Demo.json` hay package.

- **Final Cloud closure (2026-12-01)**: Đã nối đề kiểm tra lớp vào Assessment Engine hiện có, trang đề Student và kết quả Teacher. Có kiểm tra enrollment, thời gian mở/đóng, một lần nộp, quyền công bố kết quả. Đã chặn dữ liệu resultBreakdown trong API lịch sử khi điểm chưa công bố. SQL Server và browser acceptance được bàn giao Anti Local theo yêu cầu. Xem FINAL_LOCAL_HANDOFF.md để biết ma trận trạng thái.

- **P05C Subscription (checkpoint Cloud)**: Kết nối trang gói Admin/Student với API. Bổ sung cấp/chuyển gói, gia hạn, hủy và lịch sử; dùng cùng quy tắc entitlement và quota cho chat, gợi ý, phân tích lỗi sai và báo cáo LLM. Hoàn thành build API và frontend. API health qua Vite và yêu cầu xác thực subscription đã được smoke-test. SQL Server chưa tải được do miền chuyển hướng MCR bị chặn; migration, giao dịch đồng thời trên SQL Server và luồng đăng nhập đầy đủ còn chờ nghiệm thu.

- **P05D Teacher–Student (checkpoint Cloud)**: Học sinh có thể lưu và mở lại bản nháp qua API nộp bài hiện có. Bản nháp không xuất hiện bên giáo viên hoặc trong số bài đã nộp. API kiểm tra vai trò, thành viên lớp, hạn nộp và xung đột giữa nộp bài với chấm điểm. Luồng bài kiểm tra của giáo viên chưa được xác minh end-to-end.

- **P05E Four roles (checkpoint Cloud)**: Bổ sung hồ sơ Teacher dùng API tài khoản và ngân hàng câu hỏi chỉ đọc, được phân trang theo dữ liệu Toán 12 đã xuất bản. Admin dashboard ở baseline đã dùng thống kê API cho biểu đồ cột. Kiểm chứng đủ bốn role vẫn phụ thuộc SQL Server và tài khoản kiểm thử.

- **P06A Quality Gate (Cloud)**: Build solution .NET, typecheck và build frontend đều qua. 32 bài test chọn lọc qua, gồm quota chung, bản nháp bài tập, phân tích AI và kiểm tra an toàn liên quan. API health qua Vite phản hồi 200; ba route subscription/Teacher yêu cầu đăng nhập trả 401. EF sinh được SQL forward cho migration Subscription. SQL-backed runtime, nghiệm thu tương tác và ma trận đủ bốn role còn mở.

- **Checkpoint Content Lessons (2026-11-30)**: Hoàn thiện trạng thái accessibility/loading và empty state cho bảng bài học; giữ nguyên API, DTO, lifecycle, revision và `rowVersion`.
- **Checkpoint Math (2026-11-30)**: MathRenderer giữ thứ tự hook ổn định cả khi `content` rỗng; MathEditor được rà soát, giữ nguyên nhập/chèn vùng chọn, inline/display và raw LaTeX.
- **Checkpoint ContentShell (2026-11-30)**: Đối chiếu cấu trúc shell cùng Admin/Teacher; giữ nguyên route, breadcrumb và role gating hiện có, không cần thay đổi nghiệp vụ.
- **Checkpoint Build/Review (2026-11-30)**: Frontend build PASS (`tsc --noEmit && vite build`); `git diff --check` sạch sau khi bỏ dòng trắng cuối CSS. Rà soát diff xác nhận endpoint, DTO, composition metadata, revision, `rowVersion`, thao tác vòng đời và role gating không bị sửa; chỉ UI/accessibility và memoization. Chưa chạy test diện rộng; visual QA thủ công chưa thực hiện theo phạm vi không dùng Computer Use/Playwright.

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

## P06–P08 — Final Local Completion & Graduation Release
- **Status**: **GRADUATION RELEASE READY**
- **Verified**: Backend & Frontend builds (`0 Error(s)`), EF migration `20261130100000_AddSubscriptions` on `StudyAIDb_Demo`, Subscription E2E (`Free -> Plus`), and 4-role browser acceptance (`Admin`, `Teacher`, `Content`, `Student`) on `http://127.0.0.1:5175/`.
- **Release Package**: `d:\TN\release\studyai-demo-package\`
- **Final Report**: `FINAL_ACCEPTANCE_REPORT.md`

## Admin AI Provider Management & Gemini Live Acceptance (`d9eff53f`)
- **Status**: **GEMINI GENERATION VERIFIED**
- **Verified**: Admin `/admin?view=ai` (`Kiểm tra & sinh thử` + `Kích hoạt`), Dynamic Provider Switching, Student `/student/ai-tutor` live Gemini response, and quota decrement (`49/50`).
- **OpenAI / OpenRouter**: `NOT VERIFIED — LIVE PROVIDER KEY REQUIRED`.
- **Checkpoint Course-only grading / enrollment dates (2026-12-13, branch `feature/unified-course-content-management`, based on `611bb61e`)**: Teacher submissions and grade lists now scope Course-linked work by the Course owner before considering legacy Classroom membership, apply the selected-Classroom filter precisely, and show Course title/subject for Course-only records. Student mistake review now withholds answers for unreleased Course exams, including Course records that retain legacy Classroom IDs. Enrollment is open for approved Courses before the teaching `StartDate`; `EndDate` still rejects new enrollment. A targeted SQL integration test on a fixture-owned `StudyAIDb_Clean_{GUID}` exposed tuition references exceeding `wallet_transactions.Reference` (96 chars); references now use a stable operation-specific SHA-256 identity, while recognizing legacy reference keys for retry compatibility. **Verified**: targeted `AssignmentDraftTests` + `FinancialServiceTests` passed 25/25; isolated SQL `CourseEnrollmentDatesIntegrationTests` passed 1/1 after fixing the SQL-discovered issue; `git diff --check` clean. No main/unknown databases touched. Full M01–M04 regression, browser QA and remaining P00–P14 work are still open.
- **Checkpoint Course-only academic record (2026-12-13)**: `TeacherAnalyticsService.GetStudentAcademicDetailAsync` now authorizes teachers through active/settled CourseEnrollment backed by an owned TeacherCourse, in addition to legacy Classroom enrollment; Course-only student records display the enrolled Course when no Classroom exists. Added a Course-only regression test. **Verified**: targeted `TeacherManagementAlertsAndAcademicTests` passed 10/10; `git diff --check` clean. Existing unrelated nullable/obsolete warnings remain in backend build. M01–M04 and remaining P00–P14 work remain open.
- **Course-only gradebook filtering (2026-12-13)**: teacher submissions and grades now return a stable scope ID (`CourseId` for Course work, otherwise legacy `ClassroomId`). The server accepts only owned Course/Class filters and filters CourseId-linked items by CourseId, even when a legacy ClassroomId is also present. Teacher grading UI builds scope choices from owned legacy classrooms plus returned Course/Class result rows. **Verified**: focused `AssignmentDraftTests` passed 8/8 (including Course-only submissions and gradebook filtered by CourseId); frontend `npm run typecheck` passed. InMemory unit tests do not verify SQL translation or concurrency; M01 SQL regression remains open.
- **Course-only teacher schedule and exam results (2026-12-13)**: schedule scope filtering is Course-first; a Course-linked record cannot inherit access merely from a teacher-owned legacy Classroom, and its label always comes from its Course. Exam list DTO/UI expose the Course ID/title, and the results page labels the scope as class/course. **Verified**: targeted schedule and Course-exam DTO unit tests passed 2/2; frontend `npm run typecheck` and `git diff --check` passed. Tests use EF InMemory and do not establish SQL transaction/concurrency behavior; M01/M02 milestone regressions and Browser QA remain open.
- **Course-only student workspace navigation (2026-12-13)**: removed the separate Classroom entry and route consumer; legacy `/student/classrooms` bookmarks redirect to `/student/courses?tab=mine`, and the enrolled-course tab loads enrollment data when opened directly. **Verified**: frontend typecheck and ESLint on the three changed student files passed; no focused component test exists for this navigation. Browser QA and M02 regression remain open.
- **Course-only teacher assignments (2026-12-13)**: added teacher-owned, approved-Course assignment creation API and changed the Teacher form to create new assignments in a Course; existing legacy Classroom assignments remain editable and show their original scope. **Verified**: targeted unit authorization test 1/1; SQL Server isolated integration test 1/1 using a fixture-created owned Clean GUID DB; frontend typecheck passed; ESLint passed with one stale-state warning identified and removed (rerun pending); no main/unknown DB touched. Browser QA and M01/M02 milestone regressions remain open.
