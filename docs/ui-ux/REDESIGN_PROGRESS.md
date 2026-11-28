# REDESIGN_PROGRESS.md — Full UI/UX Redesign Progress Tracker

Bảng theo dõi tiến độ cải tổ toàn bộ giao diện **STUDY_AI** theo chuẩn Evondev UI/UX và bảng màu Sage Green.

## 1. Trạng thái tổng thể

| Phase | Phân hệ / Nội dung | Trạng thái | Ghi chú & Kết quả |
|---|---|---|---|
| **P01** | Design System, Token & Shared Components | **DONE** | Đã chốt bộ màu Sage Green, Be Vietnam Pro, tokens.css, layout.css, components.css, DataTable (accessible button), PageHeader, ConfirmDialog, FilterBar, StatusBadge |
| **P02** | Admin Portal Redesign | **DONE** | Dashboard, Analytics Chart, Subscriptions (ADM-05), API/AI Ops (ADM-04), AdminDesignSystem/Components/Pages/Polish CSS |
| **P03** | Content Manager Portal Redesign | **DONE** | Dashboard, Curriculum Toán 12, Question Bank, Assessments, Lessons, Publications, Review, Import/Catalog CSS |
| **P04** | Teacher Portal Redesign | **DONE** | Dashboard lớp học, Sổ điểm, Giao bài tập, Lớp học, Học sinh, staff-shared.css & TeacherPages.css |
| **P05** | Student Portal Redesign | **DONE** | Dashboard, Bài học Toán 12, Môn học (Lucide icons), Luyện tập (Hub/Session/Result), AI Tutor |
| **P06** | Public Pages & Authentication | **DONE** | AuthPage.css & index.html typography tokens |
| **P07** | Tích hợp, Test chọn lọc & Review | **DONE** | Frontend build (`3.76s`), `oxlint` (0 warnings), `vitest` (617/617 PASS), Backend build (0 errors), Codex R1 remediation complete |

---

## 2. Bảng đối chiếu tiêu chí chất lượng (Checklist)

- [x] **Màu sắc chính thức**: Đã áp dụng `#52634B`, `#3F5038`, `#829478`, `#DCE5D6`, `#EEF2EA`, `#F4F5F0`, `#252D25`, `#697166`, `#DDE1D8`.
- [x] **Font chữ**: Đã tích hợp `Be Vietnam Pro` trên toàn bộ hệ thống.
- [x] **Kích thước chuẩn**: Sidebar `240px`, Header `64px`, Button `38px` (bo góc `8px`), Card bo góc `12px`.
- [x] **Icon chuẩn**: `lucide-react` import bằng mã nguồn, không dùng ảnh AI/emoji.
- [x] **Bảo toàn dữ liệu**: Không thay đổi API contract, không phá vỡ logic nghiệp vụ, giữ nguyên phạm vi môn Toán 12, bảo toàn `StudyAIDb`.
