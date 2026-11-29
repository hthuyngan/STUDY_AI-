# Báo Cáo Kiểm Toán Baseline, An Toàn Cơ Sở Dữ Liệu & Kế Hoạch P01–P11 (Phase P00)

- **Dự án:** STUDY_AI — Hệ thống giáo dục & AI Tutor cá nhân hóa môn Toán 10–12
- **Mã nguồn:** `hthuyngan/STUDY_AI-`
- **Worktree:** `D:\TN`
- **Nhánh baseline:** `integration/tn-unified-20261128`
- **Commit HEAD:** `566605af` (*fix(unified): support asmt_exam practice compatibility and align A2-002 test*)
- **Ngày kiểm toán:** 2026-11-28
- **Tác giả:** Antigravity (Single-Writer Implementer)
- **Reviewer:** Codex Local CLI (`gpt-6.1-sol`, sandbox read-only)

---

## 1. Executive Summary & Thông Tin Baseline

| Hạng mục | Trạng thái ghi nhận | Ghi chú & Bằng chứng |
|---|---|---|
| **Git Branch** | `integration/tn-unified-20261128` | Nhánh tích hợp hợp nhất mới nhất trên máy cục bộ |
| **Commit HEAD** | `566605af` | Đã gộp đầy đủ các cải tiến P00-P05, Math12 dataset V12/V13, và cơ chế bảo vệ kép |
| **Git Worktree** | Sạch (không có file sửa đổi chưa commit ngoài prompt file tạm) | `git status` báo 0 file modified; 1 untracked file (`.codex-antigravity-p00-prompt.txt`) |
| **Remotes** | `origin` (STUDY_AI-), `zhongwenhub` | Kết nối remote hợp lệ; không thực hiện fetch/push trong lượt này |
| **Stack Backend** | .NET 10, ASP.NET Core, EF Core 10, SQL Server | Modular Monolith trong `StudyAI.Features.*` |
| **Stack Frontend** | React 19.2.8, TypeScript 6.0, Vite 8.3, Bun | Routing React Router v7, styling semantic CSS tokens |
| **Quy tắc an toàn DB** | Tuyệt đối không ghi vào `StudyAIDb` | Đã kiểm chứng 49/49 tests `DatabaseSafetyGuardTests` PASS |

---

## 2. Kiểm Toán Kiến Trúc Hệ Thống (Architecture Inventory)

### 2.1. Backend Architecture, Controllers & DbContext

Hệ thống backend được tổ chức theo mô hình **Modular Monolith** dưới `StudyAI.Api/Features`:

1. **Auth & Public (`StudyAI.Features.Auth`, `Public`):**
   - `AuthController`: Đăng ký, đăng nhập, refresh token, thu hồi token.
   - `HealthController`: Kiểm tra liveness và readiness của hệ thống.
2. **Quản trị hệ thống (`StudyAI.Features.Admin`):**
   - 9 Controllers: `AdminAiController`, `AdminAnnouncementsController`, `AdminAuditLogsController`, `AdminDashboardController`, `AdminOperationsController`, `AdminSettingsController`, `AdminSystemController`, `AdminTeachersController`, `AdminUsersController`.
   - Phân quyền: Yêu cầu role `admin` trên toàn bộ endpoint.
3. **Nội dung & Chương trình học (`StudyAI.Features.Content`):**
   - 15 Controllers: `ContentAssessmentsController`, `ContentCatalogController`, `ContentChaptersController`, `ContentCurriculumImportController`, `ContentGovernanceController`, `ContentLessonsController`, `ContentQuestionsController`, `ContentReviewController`, `ContentSubjectsController`, `ContentTopicsController`, `ContentVideosController`, `ContentWorkspaceController`, `CurriculumImportController`, `LessonCompositionController`, `LessonResourcesController`.
   - Quản lý vòng đời nội dung: Draft -> InReview -> Approved -> Published -> Archived.
4. **Học sinh & Học tập thích ứng (`StudyAI.Features.Student`):**
   - 11 Controllers: `StudentAdaptiveLearningController`, `StudentAnalyticsController`, `StudentAssessmentAttemptsController`, `StudentCurriculumController`, `StudentEventsController`, `StudentExamPreparationController`, `StudentNotesController`, `StudentPracticeController`, `StudentProfileController`, `StudentProgressController`, `StudentWorkspaceController`.
5. **Giáo viên & Lớp học (`StudyAI.Features.Teacher`):**
   - 7 Controllers: `TeacherAnalyticsController`, `TeacherAssignmentsController`, `TeacherClassroomsController`, `TeacherGradingController`, `TeacherStudentsController`, `TeacherSubmissionsController`, `TeacherWorkspaceController`.
6. **Hỗ trợ người dùng (`StudyAI.Features.Support`):**
   - 2 Controllers: `AdminSupportController`, `SupportTicketsController`.
7. **Trí tuệ nhân tạo (`StudyAI.Features.AI`):**
   - `AiChatController`: Hội thoại AI Tutor, trích xuất ngữ cảnh bài học, gợi ý hành động tiếp theo.

**DbContext & Lịch sử Migrations:**
- `StudyAIDbContext` quản lý toàn bộ thực thể.
- Đã ghi nhận **52 migrations** tuần tự từ khởi tạo đến hiện tại (`20261128012615_AddRound06IntegrityAndStorage`).
- Bảng thực thể cốt lõi: `content_subjects`, `content_chapters`, `content_lessons`, `content_lesson_blocks`, `content_lesson_resources`, `content_questions`, `content_assessments`, `assessment_attempts`, `assessment_responses`, `student_skill_mastery`, `learning_events`, `lesson_progress`, `users`, `support_tickets`, `staff_audit_logs`.

### 2.2. Khởi Động Chuỗi Kết Nối & Cơ Chế Fail-Closed

Kiểm toán file `Program.cs` và các file cấu hình `appsettings*.json`:
1. **appsettings.json (Production baseline):**
   - `"ConnectionStrings:DefaultConnection": ""` (Rỗng hoàn toàn).
   - `"Database:ApplyMigrationsOnStartup": false`, `"SeedReferenceData": false`, `"BootstrapTestAccounts": false`.
   - `"Jwt:SecretKey": ""` (Rỗng hoàn toàn).
2. **Program.cs DbContext Registration:**
   - Kiểm tra `string.IsNullOrWhiteSpace(resolvedConnectionString)`: Nếu rỗng, lập tức ném ngoại lệ `FATAL: ConnectionStrings:DefaultConnection is required... (fail-closed)`.
   - Gọi trực tiếp `DatabaseSafetyGuard.EnsureSafeDatabaseForEnvironment(resolvedConnectionString, env.EnvironmentName, "Program.cs DbContext Registration")`.
3. **Program.cs JWT Validation:**
   - Trong môi trường `Production`, nếu JWT Secret bị thiếu hoặc độ dài < 32 ký tự, hoặc chứa các từ khóa yếu (`development`, `test`, `demo`, `123456`), máy chủ lập tức dừng khởi động (fail-closed).
4. **Program.cs Startup Migrations:**
   - Được bảo vệ chặt chẽ: Chỉ cho phép tự động migrate khi ở môi trường `Testing` và đích đến là database dùng một lần `StudyAIDb_Clean_{GUID}`.
   - Nếu trỏ vào `StudyAIDb` trong context startup migration, ứng dụng lập tức ném lỗi chặn đứng.

### 2.3. Frontend Routes & Cấu Trúc Giao Diện

Frontend sử dụng React Router v7 với các workspace phân tầng:
1. **Public & Authentication:** `/login`, `/register`, `/unauthorized`, `/support`.
2. **Learner Workspace (`/dashboard`, `/subjects`, `/subjects/:id`, `/lesson/:id`, `/practice`, `/smart-review`, `/knowledge-gaps`, `/exam`, `/schedule`, `/notes`, `/ai-tutor`):** Bao bọc bởi `AppShell`, giao diện thân thiện học sinh.
3. **Admin Workspace (`/admin/*`):** Bao bọc bởi `RoleGuard(allowedRoles=['admin'])` và `WorkspaceShell`.
4. **Teacher Workspace (`/teacher/*`):** Bao bọc bởi `RoleGuard(allowedRoles=['teacher', 'admin'])`.
5. **Content Workspace (`/content/*`):** Bao bọc bởi `RoleGuard(allowedRoles=['content', 'admin'])`.

---

## 3. Xác Minh Các Nguy Cơ P0 / P1

### 3.1. Production Database Writes (Nguy cơ ghi đè StudyAIDb) — ĐÃ LOẠI TRỪ (VERIFIED)
- **Bằng chứng code:** `DatabaseSafetyGuard.cs` kiểm tra ở 3 tầng:
  1. Khi nạp chuỗi kết nối vào `DbContextOptionsBuilder`.
  2. Khi kiểm tra ngữ cảnh auto-mutation (`Migration`, `Seed`, `Import`, `Bootstrap`).
  3. Cấm tuyệt đối `StudyAIDb` trong môi trường kiểm thử (`Testing`).
- **Bằng chứng test:** 49/49 tests trong `StudyAI.IntegrationTests/DatabaseSafetyGuardTests.cs` xác nhận chặn đứng mọi chuỗi kết nối trỏ đến `StudyAIDb`, `studyaidb`, `[StudyAIDb]`, `StudyAIDb_Dev`, `StudyAIDb_E2E`.

### 3.2. Missing Fail-Closed (Thiếu chốt chặn lỗi) — ĐÃ LOẠI TRỪ (VERIFIED)
- Không có chuỗi kết nối mặc định nào được gắn cứng trong code C# hoặc file `appsettings.json`.
- Khi thiếu biến môi trường cấu hình trong môi trường thật, ứng dụng dừng ngay lập tức thay vì fallback về database mặc định.

### 3.3. Runtime Mock & False Success (Dữ liệu giả lập runtime) — ĐÃ CÔ LẬP
- **Trạng thái:**
  - `quiz.service.ts`: Đã khóa fail-closed ở runtime; chỉ nạp fixture khi `import.meta.env.MODE === 'test'`, runtime bình thường ném ngoại lệ yêu cầu dùng API luyện tập server-side.
  - `aiTutor.service.ts`: Chế độ đăng nhập gọi trực tiếp backend API `/api/v1/ai/conversations/{id}/messages` với xử lý lỗi 403, 502, 503, 504 fail-closed. Khi chưa đăng nhập (unauthenticated demo mode), service sử dụng fallback tạo văn bản minh họa để phục vụ kiểm thử UI cục bộ.
  - `subjects.service.ts`, `learningPath.service.ts`, `dashboard.service.ts`: Đều kết nối trực tiếp đến backend API, không có fallback mock data che giấu lỗi mạng.

### 3.4. Ownership & Authorization Bypass (Bỏ qua phân quyền người dùng) — ĐÃ KIỂM TRA
- **Kiểm chứng API Học sinh:** `StudentAssessmentAttemptsController`, `StudentNotesController` trích xuất `CurrentUserId` từ JWT Claims (`sub` hoặc `ClaimTypes.NameIdentifier`). Nếu người dùng truyền `userId` của học sinh khác mà không có quyền `admin`, hệ thống ném `ForbiddenException` (HTTP 403).
- **Kiểm chứng Staff:** Các route `/admin`, `/teacher`, `/content` được bảo vệ ở cả 2 đầu: Frontend (`RoleGuard`) và Backend (`[Authorize(Roles = "...")]`).

### 3.5. Hardcoded Grade / Subject ID — ĐÃ KIỂM TRA
- `learningPath.service.ts` và `curriculum.service.ts` sử dụng hàm `resolveSubjectId` và truy vấn trực tiếp từ cơ sở dữ liệu dựa trên thông tin khối lớp của học sinh (`authUser.grade`).
- Mã môn học và ID bài học được quản lý động qua bảng `content_subjects` và `content_editions`.

### 3.6. Assessment Answer Leakage (Lộ đáp án bài thi trước khi nộp) — ĐÃ BẢO VỆ
- Trong `StudentAssessmentService.cs`:
  - Khi học sinh đang làm bài (`status == "in_progress"`), hàm `FormatAttempt` kích hoạt cờ `maskAnswers = true`.
  - Toàn bộ `questionSnapshots` (chứa đáp án đúng và lời giải chi tiết) bị bóc tách khỏi trường `suspendDataJson`.
  - Thuộc tính `IsCorrect` của từng câu trả lời bị gán bằng `null`.
  - Việc chấm điểm hoàn toàn do máy chủ thực hiện khi học sinh gửi lệnh hoàn thành (`FinalizeAttemptAsync`).

---

## 4. Kiểm Toán Giao Diện (UI/UX Audit theo Skill Evondev)

Đối chiếu với tiêu chuẩn giao diện trong `.agents/skills/ui-ux/SKILL.md`:
1. **Design Tokens & Palette:**
   - Hệ thống biến CSS trong `frontend/src/styles/tokens.css` chuẩn mực: 1 màu nhấn chủ đạo (`--brand-600: #2563eb`, `--ui-color-primary: #1d4ed8`), nền dịu mắt (`--ui-color-canvas: #f8fafc`, `--ui-color-surface: #ffffff`), chữ có độ tương phản cao (`--ui-color-text: #0f172a`, `--ui-color-text-muted: #64748b`).
   - Không lạm dụng gradient màu mè, không hiệu ứng glassmorphism rực rỡ, không icon robot dày đặc.
2. **Typography & Khoảng cách (Spacing):**
   - Font chữ chuẩn: Inter cho văn bản thông thường, JetBrains Mono cho công thức/code.
   - Thang đo khoảng cách chuẩn (8px grid: `--space-1` đến `--space-12`), bo góc mềm mại (`--radius-md: 8px`, `--radius-lg: 12px`).
3. **Các Thành phần Tái sử dụng (Reusable Primitives):**
   - Đầy đủ các component nền tảng: `Breadcrumb`, `ConfirmDialog`, `EmptyState`, `FilterBar`, `PageErrorState`, `StaffMetricCard`, `StatusBadge`, `SummaryStrip`.
   - Đảm bảo hiển thị đầy đủ 4 trạng thái trên mọi màn hình: Loading skeleton, Empty state có định hướng hành động, Error state có nút thử lại, và Success state.
4. **Khả năng tiếp cận & Microcopy:**
   - Ngôn ngữ giao diện tiếng Việt thuần chuẩn, tự nhiên cho học sinh THPT: "Luyện tập theo chủ đề", "Học tập thích ứng", "Bảng biến thiên", "Tiếp tục bài học", "Nộp bài thi".

---

## 5. Kế Hoạch Triển Khai Tuần Tự P01–P11 (Backlog Lát Cắt Dọc)

Mỗi phase được đóng gói thành một **Vertical Slice** độc lập, hoàn chỉnh cả FE + BE API + DB Schema (nếu có) + Test Gates:

```
P01: Loại bỏ false success & runtime mock
  │
P02: Chương trình Toán 10–12 chuẩn & Quản trị CRUD
  │
P03: Data Pipeline nhập liệu thực & Thẩm định toán học
  │
P04: Không gian học bài học & Luyện tập có tính điểm máy chủ
  │
P05: Đánh giá đầu vào & Bản đồ năng lực kỹ năng học sinh
  │
P06: Động cơ học tập thích ứng & Điều hướng thông minh
  │
P07: Phân loại lỗi sai & Chiến lược khắc phục chuyên sâu
  │
P08: Lập lộ trình học tập tự động theo kỳ thi mục tiêu
  │
P09: Học từ tài liệu cá nhân & Trích xuất nguồn tin cậy
  │
P10: Trợ lý AI Tutor thông minh & Trải nghiệm người dùng hoàn thiện
  │
P11: Tổng kiểm tra sẵn sàng phát hành & Đóng gói chuyển giao
```

### Chi Tiết Từng Phase:

#### Phase P01 — Loại Bỏ False-Success & Rà Soát Mock Runtime
- **Mục tiêu:** Đảm bảo toàn bộ ứng dụng hiển thị lỗi thật, không nuốt lỗi API và không tạo cảm giác thành công giả tạo.
- **Read Scope:** `frontend/src/services/*`, `frontend/src/pages/Admin/*`, `frontend/src/pages/Teacher/*`.
- **Write Scope:** Các service frontend còn fallback mock, thông báo lỗi UI, tests negative.
- **Acceptance Criteria:**
  - Mọi lỗi mạng hoặc lỗi API (400, 401, 403, 404, 500) hiển thị rõ ràng cho người dùng, có nút thử lại.
  - Không có dữ liệu giả tự sinh khi backend không phản hồi.
- **Test Gates:** Vitest negative tests, Oxlint PASS.

#### Phase P02 — Chuẩn Hóa Chương Trình Toán 10–12 & Quản Trị CRUD
- **Mục tiêu:** Quản trị toàn diện danh mục Môn Toán (Lớp 10, 11, 12), Mạch kiến thức, Chương, Chủ đề và Bài học theo chuẩn GDPT 2018.
- **Read Scope:** `backend/src/StudyAI.Api/Features/Content/*`, `frontend/src/pages/Content/*`.
- **Write Scope:** Controller CRUD Content, Content Workspace trên FE, validation nghiệp vụ.
- **Acceptance Criteria:**
  - Admin/Content Manager có thể tạo, sửa, sắp xếp, duyệt và xuất bản chương trình học.
  - Phân quyền RBAC chặt chẽ (chỉ role `content` và `admin` được phép thao tác).
- **Test Gates:** Integration tests CRUD trên `StudyAIDb_Clean_{GUID}`, Playwright E2E Content Workspace.

#### Phase P03 — Data Pipeline Idempotent & Thẩm Định Chất Lượng
- **Mục tiêu:** Pipeline nạp dữ liệu bài học, ví dụ và câu hỏi thực tế có kiểm tra trùng lặp và xác thực công thức Toán.
- **Read Scope:** `backend/src/StudyAI.Api/Features/Content/CurriculumImport*`, file dữ liệu JSON/CSV.
- **Write Scope:** Parser, Validator, Importer, dịch vụ tính fingerprint câu hỏi.
- **Acceptance Criteria:**
  - Quá trình import có chế độ dry-run/preview trước khi ghi vào cơ sở dữ liệu.
  - Idempotent: Import nhiều lần cùng một tập dữ liệu không sinh bản ghi trùng.
- **Test Gates:** Backend Import IntegrationTests, SymPy AST validation tests.

#### Phase P04 — Học Bài Giảng Tương Tác & Luyện Tập Live Server-Side
- **Mục tiêu:** Giao diện học bài chi tiết (lý thuyết, video, đồ thị, ví dụ) và phiên làm bài có chấm điểm phía máy chủ.
- **Read Scope:** `frontend/src/pages/Lesson/*`, `frontend/src/pages/Practice/*`, backend Practice services.
- **Write Scope:** `LessonPage`, `PracticeSessionPage`, KaTeX renderer, Practice scoring engine.
- **Acceptance Criteria:**
  - Học sinh xem được nội dung bài học định dạng KaTeX chuẩn.
  - Phiên làm bài lưu trạng thái liên tục; đáp án được gửi về máy chủ để chấm điểm và lưu kết quả.
- **Test Gates:** Playwright E2E luồng học bài và làm bài thi, Unit tests chấm điểm trắc nghiệm.

#### Phase P05 — Đánh Giá Năng Lực Đầu Vào & Bản Đồ Kỹ Năng (Mastery)
- **Mục tiêu:** Hệ thống bài kiểm tra đầu vào phân cấp kỹ năng và tính toán độ thuần thục (Mastery) dựa trên bằng chứng thực tế.
- **Read Scope:** `StudentAssessmentService`, `StudentMasteryService`, schema `student_skill_mastery`.
- **Write Scope:** Endpoint tính toán mastery, giao diện hiển thị năng lực kỹ năng của học sinh.
- **Acceptance Criteria:**
  - Không tự gán 100% mastery khi chưa có bài làm.
  - Điểm số và mức độ thành thạo phân chia rõ ràng theo từng kỹ năng Toán học.
- **Test Gates:** IntegrationTests luồng nộp bài và cập nhật mastery, Vitest cho Skill Radar Chart.

#### Phase P06 — Động Cơ Học Tập Thích Ứng (Adaptive Recommendations)
- **Mục tiêu:** Tự động gợi ý bài học và bài tập tiếp theo dựa trên lỗ hổng kiến thức và điều kiện tiên quyết (Prerequisites).
- **Read Scope:** `StudentAdaptiveLearningController`, `AdaptiveLearningService`.
- **Write Scope:** Logic đề xuất thích ứng, giao diện thẻ gợi ý trên Dashboard học sinh.
- **Acceptance Criteria:**
  - Gợi ý có giải thích lý do rõ ràng ("Cần ôn lại vì chưa đạt kỹ năng X").
  - Không gắn cứng môn Toán 12; linh hoạt theo khối lớp 10, 11, 12 của học sinh.
- **Test Gates:** Unit tests thuật toán đề xuất, Playwright E2E kiểm tra điều hướng thẻ gợi ý.

#### Phase P07 — Phân Tích Lỗi Sai (Error Taxonomy & Remediation)
- **Mục tiêu:** Phân loại nguyên nhân sai (sai biến đổi, sai dấu, nhầm điều kiện xác định, đọc thiếu đề) và cung cấp bài luyện tập khắc phục.
- **Read Scope:** `StudentEventsService`, `assessment_responses`.
- **Write Scope:** Bảng phân loại lỗi sai, giao diện `KnowledgeGapsPage` và `SmartReviewPage`.
- **Acceptance Criteria:**
  - Trích xuất được các câu hỏi học sinh làm sai kèm phân loại nguyên nhân.
  - Cho phép học sinh mở lại câu sai và xem hướng dẫn từng bước.
- **Test Gates:** Integration tests ghi nhận lỗi và truy vấn danh sách bài cần củng cố.

#### Phase P08 — Lộ Trình Học Tập Cá Nhân Hóa (Dynamic Learning Path)
- **Mục tiêu:** Sinh lộ trình học tập tự động theo thời gian đếm ngược đến kỳ thi mục tiêu và tiến độ thực tế.
- **Read Scope:** `RevisionPlannerService`, `ExamBlueprintService`.
- **Write Scope:** Lộ trình học tập cá nhân, lịch trình học tập tuần/tháng.
- **Acceptance Criteria:**
  - Lộ trình tự động điều chỉnh độ ưu tiên khi học sinh hoàn thành các chủ đề.
  - Cho phép người học cập nhật mục tiêu điểm số và ngày thi.
- **Test Gates:** Unit tests bộ lập lịch ôn tập, Vitest component lộ trình học tập.

#### Phase P09 — Học Tập Từ Tài Liệu (Document Tutor & RAG)
- **Mục tiêu:** Tải lên tài liệu học tập cá nhân (PDF/ảnh), phân đoạn nội dung và hỏi đáp có trích dẫn trang nguồn.
- **Read Scope:** API quản lý tài liệu, vector retrieval service.
- **Write Scope:** Upload handler, OCR/chunking service, giao diện xem tài liệu.
- **Acceptance Criteria:**
  - Cách ly tuyệt đối: Học sinh A không thể xem hoặc hỏi đáp trên tài liệu của học sinh B.
  - Câu trả lời của AI có trích dẫn số trang/đoạn văn bản cụ thể.
- **Test Gates:** Security isolation tests giữa 2 tài khoản học sinh, file upload safety tests.

#### Phase P10 — Trí Tuệ Nhân Tạo Liên Thông & UX Hoàn Thiện
- **Mục tiêu:** Tích hợp AI Tutor liền mạch vào ngữ cảnh bài học, tối ưu trải nghiệm trên thiết bị di động (390px) và phím tắt.
- **Read Scope:** `FloatingAiChatbot`, `AiChatController`, CSS layouts.
- **Write Scope:** Context injection cho AI, responsive mobile stylesheet, keyboard navigation.
- **Acceptance Criteria:**
  - AI Tutor tự động nhận biết học sinh đang gặp khó khăn ở bước nào của bài giảng.
  - Giao diện mượt mà trên màn hình di động 390px, không bị tràn màn hình.
- **Test Gates:** Playwright E2E viewport mobile 390px, AI streaming response test.

#### Phase P11 — Tổng Kiểm Tra Sẵn Sàng Phát Hành (Release Readiness)
- **Mục tiêu:** Kiểm thử hồi quy toàn diện, tải dữ liệu lớn, bảo mật quyền riêng tư và đóng gói tài liệu phát hành.
- **Read Scope:** Toàn bộ repository.
- **Write Scope:** Scripts kiểm thử hồi quy, báo cáo tổng kết phát hành, tài liệu hướng dẫn vận hành.
- **Acceptance Criteria:**
  - Toàn bộ test gates của FE, BE và E2E đều xanh trên môi trường test dùng một lần.
  - Không có bất kỳ lỗ hổng bảo mật hay rủi ro ghi đè cơ sở dữ liệu `StudyAIDb`.
- **Test Gates:** Full Regression CI run, Security & Privacy Audit pass.

---

## 6. Bằng Chứng Thực Thi Kiểm Thử Cục Bộ (Test Evidence)

| Lệnh thực thi | Kết quả ghi nhận | Trạng thái |
|---|---|---|
| `oxlint --deny-warnings` (frontend) | 0 errors, 0 warnings | **PASS** |
| `vitest run` (frontend test suite) | **92 test files passed**, **599 tests passed** (100% pass) | **PASS** |
| `dotnet test StudyAI.UnitTests.csproj` | **355 tests passed**, 0 failed | **PASS** |
| `dotnet test StudyAI.IntegrationTests.csproj --filter DatabaseSafetyGuardTests` | **49 tests passed**, 0 failed (chạy trên disposable test database) | **PASS** |

---

## 7. Đề Xuất Bước Kế Tiếp

1. Hoàn tất lượt kiểm toán P00 và chuyển giao báo cáo cho **Codex Local CLI** review độc lập.
2. Sau khi Codex phê duyệt báo cáo baseline P00, bắt đầu triển khai **Phase P01** (Loại bỏ false-success, làm sạch các điểm fallback unauthenticated mock trong `aiTutor.service.ts` và bổ sung test cases phân quyền âm tính).
