# AGENTS.md — STUDY_AI Contract

## 1. Quy trình phát triển (Single-Writer)
- **Codex Local**: Agent chính cho AITUTOR V4, chịu trách nhiệm Audit, Planning, Implementation, Code Review, Testing, Remediation và Final Acceptance; có thể trực tiếp sửa application source, database models/migrations, API và frontend theo yêu cầu người dùng.
- **Antigravity**: Không tham gia nhiệm vụ hiện tại về Course Simplification & Content Management Restructure và Real Payment Integration. Không handoff các hạng mục này cho Antigravity.
- **Nguyên tắc**: Chỉ 1 Agent sửa code tại một thời điểm; trong nhiệm vụ hiện tại Codex là single writer. Phát triển theo từng luồng end-to-end; kiểm thử chức năng thực sự bị ảnh hưởng và tuân thủ toàn bộ Database Guard, bảo mật và Git discipline bên dưới.
- **Bỏ quy trình cũ**: Không dùng Dual-Agent V5.2, Agent Guard, Worker Lock, `TASK.json`, Master Agent cũ, MCP Bridge auto-call, `gpt-5.6-sol`, hay phân loại `LEVEL 0–3` cho FE.

## 2. Lazy Context
- Không đọc lại toàn bộ repo/tài liệu sau Auto Compact; không tự nạp lịch sử dự án.
- Chỉ đọc `PROGRESS.md`, `FE_CONTEXT.md`, `COMPONENTS.md`, `DESIGN.md`, contract liên quan trong `docs/api-contracts/` và symbol trực tiếp cần sửa.
- Ghi kết quả từng phần xuống file; sau Compact tiếp tục từ checkpoint gần nhất, không lặp lại bước đã xong, không tạo thêm hạ tầng Agent.

## 3. Database Guard & Bảo mật (Ưu tiên cao nhất)
- `StudyAIDb` là DB duy nhất cho Development/Production: **cấm** chạy test tự động, fixture, Playwright, auto-migration, seed mẫu, reset, truncate hoặc drop trên `StudyAIDb`.
- Test tự động/E2E chỉ được dùng DB cô lập `StudyAIDb_Clean_{GUID}`. Startup phải fail closed nếu thiếu `ConnectionStrings:DefaultConnection`.
- Không dùng dữ liệu giả/mock fallback trình bày như dữ liệu thật; không lộ secret/dữ liệu học sinh; bảo toàn Git và thay đổi chưa commit của người dùng (`.playwright-cli/`, `output/`, `docs/implementation/PHASE-P00.md`, `.playwright-mcp/`).
