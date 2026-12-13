# AGENTS.md — STUDY_AI Contract

## 1. Quy trình phát triển (Single-Writer)
- **Codex Cloud**: Full-stack Implementation Owner duy nhất của AITutor trong giai đoạn tiếp quản đã được người dùng ủy quyền; chịu trách nhiệm Product/Business Analysis, Architecture, Planning, UI/UX, Frontend, Backend, SQL Server, EF Core migrations, API, Auth/RBAC, payments, AI, performance, security, tests, Browser QA, E2E, review, remediation, documentation, Git commit/push và Final Acceptance.
- **Codex Local / Antigravity**: Không tham gia giai đoạn triển khai Cloud này; không có nhiệm vụ bắt buộc handoff, implementation hoặc review.
- **Quy trình**: `ANALYZE → PLAN → IMPLEMENT → TEST → FIX → REVIEW → VERIFY → COMMIT → PUSH`. Codex là single writer. Chỉ thực hiện trong phạm vi người dùng đã giao; không cần phê duyệt từng quyết định kỹ thuật thông thường. Các giới hạn runtime vẫn do môi trường thực tế quyết định.
- **Nguyên tắc**: Phát triển theo từng luồng end-to-end; kiểm thử chức năng thực sự bị ảnh hưởng và tuân thủ toàn bộ Database Guard, bảo mật và Git discipline bên dưới.
- **Bỏ quy trình cũ**: Không dùng Dual-Agent V5.2, Agent Guard, Worker Lock, `TASK.json`, Master Agent cũ, MCP Bridge auto-call, `gpt-5.6-sol`, hay phân loại `LEVEL 0–3` cho FE.

## 2. Lazy Context
- Không đọc lại toàn bộ repo/tài liệu sau Auto Compact; không tự nạp lịch sử dự án.
- Chỉ đọc `PROGRESS.md`, `FE_CONTEXT.md`, `COMPONENTS.md`, `DESIGN.md`, contract liên quan trong `docs/api-contracts/` và symbol trực tiếp cần sửa.
- Ghi kết quả từng phần xuống file; sau Compact tiếp tục từ checkpoint gần nhất, không lặp lại bước đã xong, không tạo thêm hạ tầng Agent.

## 3. Database Guard & Bảo mật (Ưu tiên cao nhất)
- `StudyAIDb` là DB duy nhất cho Development/Production: **cấm** chạy test tự động, fixture, Playwright, auto-migration, seed mẫu, reset, truncate hoặc drop trên `StudyAIDb`.
- Test tự động/E2E chỉ được dùng DB cô lập `StudyAIDb_Clean_{GUID}`. Startup phải fail closed nếu thiếu `ConnectionStrings:DefaultConnection`.
- Không xóa database test cũ nếu chưa được người dùng phê duyệt danh sách chính xác; lượt test chỉ được tự xóa DB do chính lượt đó tạo và có ownership manifest/token hợp lệ.
- Không làm mất dữ liệu lịch sử; không migrate database chính khi chưa được phép; không phát sinh giao dịch tiền thật/chi phí hoặc merge `main` khi chưa được phê duyệt.
- Không dùng React/EF Lazy Loading, Redis, Microservices hoặc distributed cache; bảo toàn PERF01–PERF05.
- Không dùng dữ liệu giả/mock fallback trình bày như dữ liệu thật; không lộ secret/dữ liệu học sinh; bảo toàn Git và thay đổi chưa commit của người dùng (`.playwright-cli/`, `output/`, `docs/implementation/PHASE-P00.md`, `.playwright-mcp/`).
