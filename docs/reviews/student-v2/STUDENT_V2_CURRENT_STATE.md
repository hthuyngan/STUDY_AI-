# Student V2 — Current State Audit (SV00)

- **Repository**: `hthuyngan/STUDY_AI-`
- **Branch**: `feature/content-manager-v3`
- **Baseline**: `e508efde14614b9bc4994f7aefe05fcae165548a`
- **Scope**: Read-only audit of the `Student` role (`frontend/src/student/*`, `backend/src/StudyAI.Api/Features/Student/*`). No source files modified; no production DB (`StudyAIDb`) accessed.

## 1. Kiến trúc & Điều hướng hiện tại
- **Shell & Routing**: `AuthGate.tsx` điều hướng `role === 'learner'` vào `StudentShell.tsx`.
- **Sidebar hiện tại**: Có **17 mục** chia thành 4 nhóm (`HỌC TẬP`, `LUYỆN TẬP & ĐÁNH GIÁ`, `KHÔNG GIAN CỦA TÔI`, `TÀI KHOẢN`), gây phân mảnh trải nghiệm:
  - `HỌC TẬP`: `overview`, `learn`, `courses`, `path`
  - `LUYỆN TẬP & ĐÁNH GIÁ`: `practice`, `assessments`, `assignments`, `review`, `progress`
  - `KHÔNG GIAN CỦA TÔI`: `ai-tutor`, `classrooms`, `notes`, `support`
  - `TÀI KHOẢN`: `profile`, `subscription`, `wallet`, `settings`
- **Legacy routes**: `/ai-tutor`, `/courses`, `/learn`, `/subjects`, `/learning-path`, `/profile`, `/settings`, `/quiz/*` được map về `StudentView` trong `StudentShell.tsx`.
- **Workspace**: `StudentWorkspace.tsx` render 14 component khác nhau; trong đó `path` và `progress` dùng chung `StudentLearningProgressPage.tsx`, còn `assignments`, `classrooms`, `review`, `notes`, `support` nằm chung trong `StudentSelfServicePages.tsx` (27.8 KB).

## 2. Đối chiếu FE / BE / API / SQL
- **Học liệu Toán 12 (`learn`)**: `StudentLearnPage.tsx` gọi `StudentCurriculumController` + `StudentNotesController` + `StudentProgressController`; hiển thị đúng ngữ cảnh Toán 12 GDPT 2018.
- **Luyện tập & Đánh giá (`practice`, `assessments`, `assignments`, `review`, `progress`)**:
  - `StudentPracticeController` (`87.5 KB` service), `StudentAssessmentAttemptsController`, `ClassroomExamsController`, `StudentExamPreparationController`, `StudentAdaptiveLearningController`, `StudentAnalyticsController`.
  - Bài tập và đề kiểm tra do Teacher giao bị tách thành 2 màn riêng (`assignments` vs `assessments`/`ClassroomExams`).
- **Khóa học giáo viên (`courses`)**: `StudentCoursesPage.tsx` (6 dòng, dùng class `.panel` của Admin thay vì `.student-surface`) chỉ liệt kê read-only `GET /api/v1/student/courses`.
- **Trợ lý AI (`ai-tutor`)**: `StudentAiTutorPage.tsx` kiểm tra trạng thái provider thực tế; khóa composer nếu server ở chế độ mô phỏng (`fake`) hoặc chưa cấu hình.
- **Ví tiền, VietQR, Gói dịch vụ (`wallet`, `subscription`)**: `WalletController` & `SubscriptionsController` có API thật; tách thành 2 trang riêng trong sidebar.
- **Hồ sơ & Cài đặt (`profile`, `settings`)**: `StudentAccountPages.tsx` + `StudentProfileController`; tách thành 2 mục sidebar dù cùng thuộc nhóm tài khoản.
