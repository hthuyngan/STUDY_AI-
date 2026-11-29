# STUDY_AI — Tiến độ hiện hành (2026-11-29)

- **Baseline Git**: `61bd4958`
- **Trạng thái Admin**: DONE (giữ nguyên toàn bộ Admin, Authentication và RBAC).
- **Trạng thái Content Manager (`/content`)**: **DONE** (đã sửa đủ 3 lỗi P1 DTO, hoàn thiện 8 trang, build PASS, kiểm tra trực quan 8 trang bằng role `content@studyai.internal` với 0 lỗi console).
  - **Nhóm A (Bài học & Composition)**: `ContentLessonsPage.tsx` mapping đúng `CreateLessonRequestDto`, `ReplaceLessonCompositionRequestDto` (`rowVersion`, `blocks` với `id/blockType/schemaVersion/payload/orderIndex`, `objectiveIds`, `knowledgeUnitIds`, `skillIds`, `prerequisiteLessonIds`, `reason`), xử lý xung đột `409`, Video, Tài nguyên, Revision, Lifecycle.
  - **Nhóm B (Câu hỏi & Đề kiểm tra)**: `ContentQuestionsPage.tsx` (`multiple-choice`, `true-false`, `short-answer`, `essay`, `metadataJson`, `rowVersion`, `governance/questions/{id}/flag`), `ContentAssessmentsPage.tsx` (`CreateAssessmentRequestDto`, `ComposeAssessmentQuestionsRequestDto` với `items` + `rowVersion`).
  - **Nhóm C (Import & Kiểm duyệt)**: `ContentImportReviewPage.tsx` (`multipart/form-data` `IFormFile` preview, `confirm` gửi `{ previewToken, auditNote, dryRun }`, bảng KPI tóm tắt, `approvals` & `publications`).
  - **Nhóm D (Tổng quan, Chương trình, Tri thức AI, Hỗ trợ)**: `ContentOverviewPage.tsx`, `ContentCurriculumPage.tsx` (chặn tạo `subjects`/`grades` ngoài phạm vi), `ContentKnowledgePage.tsx` (thêm nguồn, đồng bộ, xoá, bảng kết quả `retrieve-test`), `ContentSupportPage.tsx` (`SupportRequestForm.tsx`).
  - **MathEditor & MathRenderer**: `mathlive` + `katex` (cài qua `bun`, không CDN), bàn phím 7 nhóm công thức, LaTeX nâng cao, xem trước tức thời.

- **Giai đoạn tiếp theo — Role Giáo viên (`teacher`)**:
  - Đã hoàn thành Backend Audit trong `docs/handoff/TEACHER_AUDIT.md` (7 controllers, phân quyền `teacher,admin`, đề xuất 8 mục menu `/teacher`).
  - Các nghiệp vụ ghi dữ liệu và bảo toàn công thức của role `content` được ghi nhận để kiểm thử ở giai đoạn tích hợp trên DB cô lập.
