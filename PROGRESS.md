# STUDY_AI — Tiến độ hiện hành (2026-11-29)

- **Baseline Git**: `b6711eb9`
- **Trạng thái Admin**: Hoàn thành (giữ nguyên toàn bộ Admin, Authentication và RBAC).
- **Trạng thái Content Manager (`/content`)**: Đã triển khai đầy đủ 8 trang theo `CONTENT_MASTER_PLAN.md`:
  - **Nhóm A**: `AuthGate.tsx` (hỗ trợ role `content` và `admin` vào `/content`, bỏ chữ "Toán 12" khỏi footer), `ContentShell.tsx` (8 mục điều hướng, breadcrumb, mobile drawer, routing `/content/<view>`).
  - **MathEditor & MathRenderer**: Tích hợp `mathlive` + `katex` (cài đặt qua `bun`, không CDN), bàn phím 7 nhóm công thức (Cơ bản, Đại số, Giải tích, Lượng giác, Hình học, Xác suất, Ký hiệu), chế độ LaTeX nâng cao và xem trước tức thời.
  - **Nhóm B**: `ContentOverviewPage.tsx`, `ContentCurriculumPage.tsx`.
  - **Nhóm C**: `ContentLessonsPage.tsx` (danh sách, tạo bài, soạn thảo composition với `MathEditor`, video, tài nguyên, revisions/rollback).
  - **Nhóm D**: `ContentQuestionsPage.tsx` (CRUD, lọc, quality check, `MathEditor`/`MathRenderer` cho câu hỏi, đáp án, lời giải), `ContentAssessmentsPage.tsx`.
  - **Nhóm E**: `ContentImportReviewPage.tsx` (Import 2 bước `preview -> confirm`, kiểm duyệt, báo lỗi), `ContentKnowledgePage.tsx` (nguồn tri thức AI, sync, retrieve-test), `ContentSupportPage.tsx` (tái sử dụng `SupportRequestForm.tsx`).
