# Student V2 — Module Matrix & Đề xuất hợp nhất (SV00)

| Module / View | Route hiện tại | FE Component | BE Controller | Đề xuất Student V2 |
|---|---|---|---|---|
| `overview` (Tổng quan) | `/student/overview` | `StudentOverviewPage.tsx` | `StudentWorkspaceController`, `StudentProgressController` | **GIỮ** |
| `learn` (Học Toán 12) | `/student/learn` | `StudentLearnPage.tsx` | `StudentCurriculumController`, `StudentProgressController` | **GIỮ** |
| `courses` (Khóa học GV) | `/student/courses` | `StudentCoursesPage.tsx` | `StudentCoursesController` | **SỬA** (chuẩn hóa UI + chi tiết) |
| `path` (Lộ trình) | `/student/path` | `StudentLearningProgressPage.tsx` | `StudentAdaptiveLearningController` | **GỘP** với `progress` |
| `progress` (Kết quả) | `/student/progress` | `StudentLearningProgressPage.tsx` | `StudentAnalyticsController` | **GỘP** vào `Lộ trình & Kết quả` |
| `practice` (Luyện tập) | `/student/practice` | `StudentPracticePage.tsx` | `StudentPracticeController` | **GIỮ** (hoặc gộp tab với `review`) |
| `review` (Ôn lỗi sai) | `/student/review` | `StudentSelfServicePages.tsx` (`Mistakes`) | `StudentAdaptiveLearningController` | **GỘP** vào `Luyện tập` |
| `assessments` (Bài đánh giá) | `/student/assessments` | `StudentExamWorkspace.tsx` | `ClassroomExamsController`, `StudentAssessmentAttemptsController` | **GỘP** với `assignments` thành `Bài tập & Kiểm tra` |
| `assignments` (Bài tập được giao) | `/student/assignments` | `StudentSelfServicePages.tsx` (`Assignments`) | `TeacherAssignmentsController`, `TeacherSubmissionsController` | **GỘP** với `assessments` |
| `ai-tutor` (Gia sư AI) | `/student/ai-tutor` | `StudentAiTutorPage.tsx` | `AiTutorController` | **GIỮ** |
| `classrooms` (Lớp học) | `/student/classrooms` | `StudentSelfServicePages.tsx` (`Classrooms`) | `TeacherClassroomsController` | **GIỮ** |
| `notes` (Ghi chú) | `/student/notes` | `StudentSelfServicePages.tsx` (`Notes`) | `StudentNotesController` | **GIỮ** (hoặc tích hợp tab trong `learn`) |
| `support` (Hỗ trợ) | `/student/support` | `StudentSelfServicePages.tsx` (`Support`) | `SupportController` | **GIỮ** |
| `subscription` (Gói học tập) | `/student/subscription` | `StudentSubscriptionPage.tsx` | `SubscriptionsController` | **GỘP** với `wallet` thành `Gói & Ví học tập` |
| `wallet` (Ví học tập) | `/student/wallet` | `StudentWalletPage.tsx` | `WalletController` | **GỘP** với `subscription` |
| `profile` (Hồ sơ) | `/student/profile` | `StudentAccountPages.tsx` | `StudentProfileController` | **GỘP** với `settings` thành `Tài khoản` |
| `settings` (Cài đặt) | `/student/settings` | `StudentAccountPages.tsx` | `AuthController` | **GỘP** với `profile` |
