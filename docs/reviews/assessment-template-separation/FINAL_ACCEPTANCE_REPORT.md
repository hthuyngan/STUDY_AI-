# BÁO CÁO NGHIỆM THU — TÁCH BÀI ĐÁNH GIÁ CUỐI BÀI VÀ ĐỀ KIỂM TRA MẪU

**Nhánh:** `feature/assessment-template-separation`  
**Baseline SHA (`feature/content-manager-v3`):** `d3a9d24f9defa9102e7d4e42c286f171f7c321cd`  
**Ngày nghiệm thu:** 11/12/2026  

---

## 1. Tóm tắt kiến trúc & các file đã sửa

### Backend (`backend/src/StudyAI.Api/`)
- `Models/ContentEntities.cs`:
  - Thêm `AssessmentPurposes` (`lesson_assessment`, `exam_template`) và `TemplateScopes` (`lesson`, `chapter`, `curriculum`).
  - Mở rộng `ContentAssessment` với `AssessmentPurpose`, `TemplateScope`, `ChapterId` (nullable), `Chapter` navigation, và `LessonId` nullable.
- `Data/StudyAIDbContext.cs`:
  - Cấu hình `ContentAssessment` với index `[AssessmentPurpose, TemplateScope, Status]`, `ChapterId`, FK tới `ContentChapter` & `ContentLesson` (`OnDelete(DeleteBehavior.NoAction)`), và **Filtered Unique Index** `IX_content_assessments_lesson_assessment_unique` (`WHERE [AssessmentPurpose] = 'lesson_assessment' AND [LessonId] IS NOT NULL`).
- `Migrations/20261211022212_SeparateLessonAssessmentsAndExamTemplates.cs`:
  - Phân loại an toàn dữ liệu hiện có trước khi tạo unique index:
    - `asm_m12_c%` → `exam_template` / `chapter` (gán `ChapterId` từ `content_lessons`).
    - `asm_m12_mock%` → `exam_template` / `curriculum`.
    - Các bản ghi còn lại tham chiếu bởi `teacher_exams` → `exam_template` / `lesson`.
    - Các bài đánh giá bài học (`asm_r02_*`) → giữ `lesson_assessment` / `lesson`.
  - Bảo toàn 100% 39 bản ghi hiện có và toàn bộ `teacher_exams`, `assessment_attempts`, `assessment_questions`.
- `Features/Content/AssessmentPublicationReadiness.cs`:
  - Validation theo phạm vi: `lesson` (bài học + chương xuất bản, câu hỏi thuộc bài học), `chapter` (chương xuất bản, câu hỏi thuộc chương), `curriculum` (câu hỏi Toán 12 GDPT 2018 bất kỳ bài/chương).
  - Kiểm tra đầy đủ: câu hỏi đã xuất bản, có đáp án hợp lệ, không bị xóa, không trùng, giữ nguyên pinned version/fingerprint/snapshot/points.
- `Features/Content/ContentAssessmentsService.cs`, `IContentAssessmentsService.cs`, `ContentAssessmentsController.cs`, `ContentDTOs.cs`:
  - `CreateAssessmentAsync`: chỉ giới hạn 1 đề/bài học cho `lesson_assessment`; cho phép tạo nhiều `exam_template` theo `lesson` / `chapter` / `curriculum`.
  - `ListAssessmentsAsync`: hỗ trợ lọc `assessmentPurpose`, `templateScope`, `chapterId`, `lessonId`, `status`, `search`, trả kèm `IsUsed`.
  - `UpdateAssessmentAsync`: chặn sửa nội dung đề đã xuất bản và đã có lịch sử sử dụng.
  - `DeleteAssessmentAsync`: xóa hẳn đề chưa sử dụng (không xóa câu hỏi trong ngân hàng); chuyển `archived` nếu đã có `TeacherExam` hoặc `AssessmentAttempt`.
  - Sửa lỗi EF Core InMemory relationship fixup trong `ComposeAssessmentQuestionsAsync` (không add trùng `AssessmentQuestion` vào navigation).
- `Features/Teacher/TeacherWorkspaceService.cs` & `TeacherWorkspaceDTOs.cs`:
  - `GetPublishedAssessmentSourcesAsync`: trả về các `exam_template` đã xuất bản kèm `TemplateScope`, `ChapterId`, `ChapterName`.
- `Features/Student/StudentPracticeService.cs`, `StudentProgressService.cs`, `StudentAssessmentService.cs`:
  - `GetPublishedAssessmentsAsync` & `StudentProgressService`: chỉ tính `lesson_assessment`, đảm bảo `exam_template` không xuất hiện như bài đánh giá cuối bài và không làm thay đổi tiến độ bài học.
  - `StudentAssessmentService.SaveAttemptInternal`: chặn học sinh gọi API trực tiếp vào `exam_template` nếu không có `TeacherExam` đang `published` tại lớp học sinh đang theo học.

### Frontend (`frontend/src/`)
- `content/ContentAssessmentsPage.tsx`:
  - Tách 2 tab độc lập: **Bài đánh giá cuối bài** và **Đề kiểm tra mẫu**.
  - Tab đề mẫu hỗ trợ: tạo/sửa/xem trước/xóa hoặc lưu trữ theo trạng thái sử dụng, lọc theo phạm vi/chương/bài học/trạng thái/từ khóa, xuất bản trực tiếp.
  - Trình gắn câu hỏi hỗ trợ tìm kiếm, lọc chương/bài học/dạng câu, **phân trang phía server** (`pageSize=20`, không giới hạn 50 câu đầu).
- `teacher/TeacherAssignmentsPage.tsx`:
  - Hiển thị phạm vi đề mẫu (`Theo bài học` / `Theo chương` / `Tổng hợp Toán 12`), số câu và thời lượng trong dropdown chọn đề mẫu.

---

## 2. Kết quả kiểm thử & Diễn tập Migration

| Hạng mục | Kết quả | Chi tiết |
| :--- | :---: | :--- |
| **Backend Unit Tests (`StudyAI.UnitTests`)** | **PASS (462/462)** | Gồm 459 test nền tảng + 3 test mới trong `AssessmentTemplateSeparationTests.cs` |
| **EF Migration Rehearsal (`StudyAIDb_Clean_42211e09e8a24f94917ca940b8bcad51`)** | **PASS** | Áp dụng migration mới, `DBCC CHECKDB` & `DBCC CHECKCONSTRAINTS` 0 lỗi, rollback về `20261128012615_AddRound06IntegrityAndStorage` & re-apply thành công, đã drop DB cô lập |
| **Frontend Lint (`eslint .`)** | **PASS** | 0 errors (5 warnings có sẵn ở các file khác) |
| **Frontend Typecheck & Build (`tsc --noEmit && vite build`)** | **PASS** | Built in 10.30s |
| **Frontend Vitest (`bun run test -- --run`)** | **ENV BLOCKER** | Lỗi môi trường `jsdom@31.1.0` + `bun@1.4.2`: `TypeError: undiciInterceptors.decompress is not a function` khi khởi tạo worker |
| **Production DB (`StudyAIDb`)** | **UNTOUCHED** | Read-only check xác nhận giữ nguyên **39** bản ghi `content_assessments`, không chạy migration hay test ghi trên `StudyAIDb` |

---

## 3. Hạn chế còn tồn tại & Lưu ý triển khai
- **Frontend Vitest:** Cần chạy trên Node.js 20+ LTS (`npm test`) nếu muốn chạy suite `jsdom@31.1.0` do `bun@1.4.2` chưa tương thích `undiciInterceptors.decompress`.
- **Database chính (`StudyAIDb`):** Chưa áp dụng migration `20261211022212_SeparateLessonAssessmentsAndExamTemplates` lên `StudyAIDb` theo đúng quy tắc an toàn; sẵn sàng để chủ dự án phê duyệt áp dụng khi triển khai.
- **Trạng thái sẵn sàng merge:** Sẵn sàng review & merge sau khi chủ dự án kiểm tra trên trình duyệt và phê duyệt chạy migration trên `StudyAIDb`.
