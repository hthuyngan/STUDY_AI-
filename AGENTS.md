# AGENTS.md — STUDY_AI

## Ownership và thực thi
- Codex Cloud hoặc Local là full-stack implementation owner theo nhiệm vụ người dùng giao; chỉ một owner sửa application source tại một thời điểm. Trong giai đoạn Cloud hiện tại, Cloud giữ quyền triển khai source; Local chỉ làm nhiệm vụ riêng được giao. Antigravity chỉ tham gia khi người dùng giao; không bắt buộc handoff hay Dual-Agent.
- Owner chịu trách nhiệm phân tích, thiết kế, frontend/UI/UX, backend, SQL/EF, API, auth/RBAC, thanh toán, AI, hiệu năng, bảo mật, kiểm thử, review và bàn giao trong phạm vi được giao. Hoàn thành nhóm nghiệp vụ end-to-end; tự quyết định kỹ thuật thông thường.
- Với mỗi nhóm: IMPLEMENT → TARGETED TEST → FIX → VERIFY → COMMIT → CONTINUE khi commit phù hợp và được phép. Checkpoint không kết thúc nhiệm vụ; tiếp tục phần độc lập khi gặp blocker. Chỉ hỏi khi cần quyền, thông tin, chi phí hoặc quyết định nghiệp vụ chưa được xác nhận. Runtime và usage limit vẫn do môi trường quyết định.

## Context và chất lượng
- Đọc có chọn lọc symbol, contract và tài liệu liên quan; dùng `PROGRESS.md` khi cần khôi phục hoặc ghi checkpoint. Sau compaction tiếp tục từ checkpoint gần nhất, không đọc lại toàn bộ repo hay lặp việc đã xong. Chỉ mở `FE_CONTEXT.md`, `COMPONENTS.md`, `DESIGN.md`, `docs/api-contracts/` và các tiêu chuẩn chuyên biệt khi liên quan.
- TARGETED TESTING — MILESTONE REGRESSION: kiểm thử hành vi và dependency thực sự bị ảnh hưởng, tái sử dụng kết quả còn hợp lệ; full regression tại milestone lớn, không sau mọi sửa đổi nhỏ. Dùng SQL thực tế trên DB cô lập cho tài chính, migration, concurrency và rủi ro dữ liệu. Không bỏ qua kiểm thử cần thiết hoặc báo cáo test chưa chạy là đạt; Browser QA/E2E khi phù hợp.
- Giữ tiêu chuẩn sáng tạo frontend và UI/UX đã duyệt, kiểm tra các trạng thái và luồng bị ảnh hưởng. Không dùng mock/fallback như dữ liệu thật. Bảo toàn PERF01–PERF05; không React/EF Lazy Loading, Redis, microservices hoặc distributed cache.

## Database, bảo mật và Git
- Giữ `DatabaseSafetyGuard`; startup fail closed nếu thiếu `ConnectionStrings:DefaultConnection`. `StudyAIDb` là DB development/production được bảo vệ: cấm test tự động, fixture, Playwright, test writes, auto-migration, seed mẫu, reset, truncate hoặc drop. Automated/E2E chỉ dùng `StudyAIDb_Clean_{GUID}` cô lập; tham khảo `docs/environment-audit/DATABASE_LIFECYCLE_RULES.md` khi làm việc với vòng đời DB.
- Chỉ xóa DB do chính lượt chạy tạo khi xác minh ownership manifest/token hợp lệ; không xóa DB test cũ nếu chưa được duyệt danh sách chính xác. Bảo toàn dữ liệu lịch sử, RBAC và tính toàn vẹn tài chính. Không migrate DB chính, thực hiện giao dịch tiền thật hoặc phát sinh chi phí khi chưa được phép.
- Không lộ API key, secret, connection string, dữ liệu học sinh hay tài chính. Không force push, merge `main`, hoặc ghi đè thay đổi người dùng khi chưa được phép; bảo toàn các tệp chưa commit, kể cả `.playwright-cli/`, `.playwright-mcp/`, `output/` và `docs/implementation/PHASE-P00.md`. Chỉ commit thay đổi trong phạm vi nhiệm vụ và push theo quyền đã giao.
- Các tài liệu, scripts và handoff Dual-Agent cũ là lịch sử, không điều phối công việc hiện tại. Không tạo thêm hệ thống lock, routing, TASK.json hay MCP handoff bắt buộc.
