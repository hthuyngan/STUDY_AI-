# R02 — Practical Recovery & Final UAT Report

- **Branch**: `feature/content-manager-v3`
- **Baseline**: `5fe31580`
- **Date**: 2026-12-09

## 1. Nghiệm thu chức năng phần mềm (Software Functional Acceptance: PASS)
Thực hiện trên database cô lập `StudyAIDb_Clean_8ba926b02ef542dca838aa76054adcf8` (API `Testing` `127.0.0.1:5299`, Vite `localhost:5199`, AI mock `127.0.0.1:5298`):
- **Question intake & review lifecycle** (`r02-clean-db-e2e.json`):
  - Chuẩn hóa LaTeX (`\[a;b\]` → `$[a;b]$`, `\(...\)` → `$...$`) và phân bố vị trí đáp án đúng (`0, 1, 2, 3, 1, 2`) cho 6 câu hỏi trong `r02-content-manager-review-queue-normalized.json`.
  - Kiểm thử thành công quy trình Content Manager: `draft` → `submit-review` (`content`) → `approve` (`content2`, four-eyes) → `publish` (`content2`).
- **Assessment E2E workflow** (`r02-clean-db-e2e.json`):
  - Tạo assessment QA trên `les_math12_c1_b3`, map câu hỏi, kiểm tra `readiness` (`isReady: true`, không bypass), publish thành công.
  - `GET /teacher/workspace/assessment-sources` trả về dữ liệu thực (`1` assessment).
  - Teacher tạo & mở đề kiểm tra (`texam-f63be28041264f53ab32bc2e4da4fa49`), Student làm bài và nộp bài (`HTTP 202` chờ công bố kết quả), Teacher kiểm tra analytics/results.
- **4-Role Real Browser QA** (`r02-browser-qa.json`, screenshots in `evidence/screenshots/`):
  - Admin, Content Manager, Teacher, Student đăng nhập và thao tác thành công.
  - Popup V2 `Giải thích` + LaTeX (`katexCount: 8`) + responsive `1440px`, `768px`, `375px` (`overflowX: false`) đạt yêu cầu.
  - Sửa lỗi React duplicate key tại `frontend/src/content/ContentOverviewPage.tsx` (`activityItems` và `chapterStats`) → `duplicateKeyCount: 0` trên cả 4 role.
- **Targeted Regression**:
  - Backend: `ContextAiIntegrationTests` (`r02-context-ai-regression.trx`).
  - Frontend: `typecheck`, `lint` (`0` errors, `6` pre-existing warnings), `build`, `vitest run` (`19 passed`).

## 2. Trạng thái phê duyệt nội dung Production (`StudyAIDb`)
- **Chưa đóng R02 về mặt nội dung production**: Trên `StudyAIDb`, **chưa có assessment production mới được người có thẩm quyền duyệt & publish**.
- **Bảo toàn dữ liệu**: Giữ nguyên `34` assessment cũ, `3.063` câu hỏi `draft` (bao gồm `233` câu hỏi draft cần giữ nguyên), `683` câu hỏi `published`, toàn bộ lịch sử bài làm, tài chính và cấu hình Gemini.

## 3. Những assessment thực sự sử dụng được
- **Trên Clean DB QA**: `asm_01c5ab14f4254a2e883b4437c7b173ac` (`[QA] Kiểm tra Bài 3 - GTLN & GTNN`) và đề Teacher `texam-f63be28041264f53ab32bc2e4da4fa49` đã kiểm chứng sử dụng được đầy đủ.
- **Trên `StudyAIDb` production/dev**: Các assessment cũ hiện chưa đáp ứng bộ câu hỏi mới sau chuẩn hóa; nhóm **5 assessment thay thế quy mô nhỏ** đã được đề xuất sẵn từ `678` câu hỏi `published` đủ điều kiện kỹ thuật trên `13/19` bài học (chi tiết trong `r02-published-candidates-by-lesson.json` và `R02_CONTENT_REVIEW_PREVIEW.md`) để duyệt trước.

## 4. Những nội dung còn cần người duyệt
- **6 câu hỏi mới** cho 6 bài học chưa có câu hỏi `published` (`les_math12_c1_b3`, `c1_b4`, `c1_b5`, `c5_b2`, `c5_b3`, `c5_b4`) trong `r02-content-manager-review-queue-normalized.json` và `R02_CONTENT_REVIEW_PREVIEW.md`.
- **5 assessment thay thế quy mô nhỏ** (mỗi đề 5 câu từ 678 câu `published` đủ điều kiện kỹ thuật) cần Content Manager / chủ dự án duyệt và xuất bản trực tiếp trên website.
