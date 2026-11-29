# AGENTS.md — STUDY_AI Contract

## 1. Quy trình phát triển (Single-Writer)
- **GPT-6 Luna Medium (Codex)**: Evondev UI/UX (`.agents/skills/ui-ux/SKILL.md`), kiến trúc, thiết kế, Master Plan, Coding Style, Review; có thể trực tiếp code FE khi được giao.
- **Antigravity**: Audit Backend, API Integration, Backend Dev, triển khai FE, Debug, Build, kiểm tra trực quan.
- **Nguyên tắc**: Chỉ 1 Agent sửa code tại một thời điểm; phát triển theo từng role; duyệt thiết kế 1 lần cho toàn bộ role; chỉ kiểm thử chức năng thực sự bị ảnh hưởng.
- **Bỏ quy trình cũ**: Không dùng Dual-Agent V5.2, Agent Guard, Worker Lock, `TASK.json`, Master Agent cũ, MCP Bridge auto-call, `gpt-5.6-sol`, hay phân loại `LEVEL 0–3` cho FE.

## 2. Lazy Context
- Không đọc lại toàn bộ repo/tài liệu sau Auto Compact; không tự nạp lịch sử dự án.
- Chỉ đọc `PROGRESS.md`, `FE_CONTEXT.md`, `COMPONENTS.md`, `DESIGN.md`, contract liên quan trong `docs/api-contracts/` và symbol trực tiếp cần sửa.
- Ghi kết quả từng phần xuống file; sau Compact tiếp tục từ checkpoint gần nhất, không lặp lại bước đã xong, không tạo thêm hạ tầng Agent.

## 3. Database Guard & Bảo mật (Ưu tiên cao nhất)
- `StudyAIDb` là DB duy nhất cho Development/Production: **cấm** chạy test tự động, fixture, Playwright, auto-migration, seed mẫu, reset, truncate hoặc drop trên `StudyAIDb`.
- Test tự động/E2E chỉ được dùng DB cô lập `StudyAIDb_Clean_{GUID}`. Startup phải fail closed nếu thiếu `ConnectionStrings:DefaultConnection`.
- Không dùng dữ liệu giả/mock fallback trình bày như dữ liệu thật; không lộ secret/dữ liệu học sinh; bảo toàn Git và thay đổi chưa commit của người dùng (`.playwright-cli/`, `output/`, `docs/implementation/PHASE-P00.md`, `.playwright-mcp/`).
