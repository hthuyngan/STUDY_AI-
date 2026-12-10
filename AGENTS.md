# AGENTS.md — STUDY_AI Contract

## 1. Quy trình phát triển (Single-Writer)
- **Codex Local — GPT-6 Luna Low**: Technical Planner / Solution Architect cho AITUTOR V4; phân tích source, thiết kế kiến trúc/nghiệp vụ, lập kế hoạch và handoff. Không trực tiếp triển khai application source trong phạm vi bàn giao hiện tại.
- **Antigravity**: Implementation Agent cho các hạng mục được giao, gồm Frontend, Backend, API, SQL, EF Core migrations, tests, browser QA, security/financial review, build, commit và push; tuân thủ handoff và chỉ một agent sửa source tại một thời điểm.
- **Nguyên tắc**: Chỉ 1 Agent sửa code tại một thời điểm; phát triển theo từng luồng end-to-end; kiểm thử chức năng thực sự bị ảnh hưởng và tuân thủ toàn bộ Database Guard, bảo mật và Git discipline bên dưới.
- **Bỏ quy trình cũ**: Không dùng Dual-Agent V5.2, Agent Guard, Worker Lock, `TASK.json`, Master Agent cũ, MCP Bridge auto-call, `gpt-5.6-sol`, hay phân loại `LEVEL 0–3` cho FE.

## 2. Lazy Context
- Không đọc lại toàn bộ repo/tài liệu sau Auto Compact; không tự nạp lịch sử dự án.
- Chỉ đọc `PROGRESS.md`, `FE_CONTEXT.md`, `COMPONENTS.md`, `DESIGN.md`, contract liên quan trong `docs/api-contracts/` và symbol trực tiếp cần sửa.
- Ghi kết quả từng phần xuống file; sau Compact tiếp tục từ checkpoint gần nhất, không lặp lại bước đã xong, không tạo thêm hạ tầng Agent.

## 3. Database Guard & Bảo mật (Ưu tiên cao nhất)
- `StudyAIDb` là DB duy nhất cho Development/Production: **cấm** chạy test tự động, fixture, Playwright, auto-migration, seed mẫu, reset, truncate hoặc drop trên `StudyAIDb`.
- Test tự động/E2E chỉ được dùng DB cô lập `StudyAIDb_Clean_{GUID}`. Startup phải fail closed nếu thiếu `ConnectionStrings:DefaultConnection`.
- Không dùng dữ liệu giả/mock fallback trình bày như dữ liệu thật; không lộ secret/dữ liệu học sinh; bảo toàn Git và thay đổi chưa commit của người dùng (`.playwright-cli/`, `output/`, `docs/implementation/PHASE-P00.md`, `.playwright-mcp/`).
