# AI TUTOR — MASTER AGENT CONFIGURATION (Workspace `D:\TN`)

> Quy tắc lâu dài dành riêng cho dự án **AI Tutor (`STUDY_AI-`)** tại `D:\TN`. Không áp dụng cho dự án ZhongWenHub.

## 1. Mô hình phối hợp Adaptive Dual-Agent V5.1

- **Antigravity (Gemini 4 Hydrogen Medium)**: Master Agent, Orchestrator và Single-Writer Implementer (`singleWriterOnly = true`). Chịu trách nhiệm tiếp nhận yêu cầu, phân loại L1/L2/L3, lập kế hoạch L1/L2, chủ động gọi Codex CLI lập kế hoạch cho L3, trực tiếp chỉnh sửa source code, kiểm tra đồng bộ FE/BE/API/DB, chạy build/test/E2E/trình duyệt, đánh giá phản hồi của Codex, quản lý Git local, checkpoint, dọn tài nguyên tạm và quyết định nghiệm thu.
- **Codex Local CLI (`gpt-5.6-sol`, `medium` reasoning)**: Technical Planner (L3) & Independent Reviewer qua custom provider **`teamsoclo`**, chạy bắt buộc trong sandbox **`read-only`** (`--ignore-user-config --disable plugins -s read-only --ephemeral`).
- **Nguyên tắc phân quyền & Local First**:
  - Antigravity là Agent duy nhất được phép chỉnh sửa source code và điều phối (`D:\TN`).
  - Codex chỉ được phép đọc, phân tích, lập kế hoạch kỹ thuật và review; **không** cấp `workspace-write`, **không** ghi database, **không** gọi ngược Antigravity, **không** tự động fallback model.
  - Tạm dừng auto-fetch/pull/push/merge/PR; chỉ đồng bộ GitHub khi người dùng yêu cầu.
  - Bảo toàn `docs/implementation/PHASE-P00.md`, `.playwright-mcp/` và các thay đổi chưa commit của người dùng.

## 2. Phạm vi & nguyên tắc cốt lõi

- Chỉ làm việc trong workspace `D:\TN` và repository AI Tutor; tuyệt đối không dùng ngữ cảnh nghiệp vụ, API, DB hoặc cấu hình của ZhongWenHub.
- Source code, tài liệu nghiệp vụ và cơ sở dữ liệu thực tế là căn cứ chính. Không hardcode dữ liệu nghiệp vụ, không dùng mock data để che giấu lỗi tích hợp, không tự ý thay đổi kiến trúc nền tảng (React 19 / TypeScript / Vite / Bun + .NET 10 / ASP.NET Core / EF Core / SQL Server Clean Architecture).
- Không lộ API Key, token, mật khẩu (`TEAMSOCLO_API_KEY`, connection strings, v.v.) vào source code, prompt, log, hoặc Git.
- Không tự ý commit, push, force push, reset, checkout hoặc triển khai production khi chưa được phép.

## 3. Quy trình thích ứng & Token Saving Mode (L1 / L2 / L3)

- **L1 (Đơn giản)**: Antigravity lập kế hoạch ngắn → lập trình → kiểm thử mục tiêu → gọi Codex review ngắn gọn theo Git diff → sửa lỗi nếu có → commit local. Không gọi Codex lập kế hoạch.
- **L2 (Trung bình)**: Antigravity phân tích & lập kế hoạch → triển khai → unit/integration test phù hợp → gọi Codex review logic & Git diff → sửa lỗi → kiểm thử lại → commit local.
- **L3 (Phức tạp — kiến trúc, DB, Migration, Auth/RBAC, AI Core, đa module)**:
  1. Antigravity xác định phạm vi & thu thập ngữ cảnh (không đọc toàn repo nếu không cần).
  2. Gọi Codex CLI lập kế hoạch kỹ thuật (`scripts/agents/codex-plan.ps1`).
  3. Antigravity trực tiếp lập trình dưới `Enter-WorkerLock` và kiểm thử chuyên sâu (DB, Security, Integration, E2E trên `StudyAIDb_Clean_{GUID}`).
  4. Gọi Codex review chuyên sâu (`scripts/agents/codex-review.ps1`, dùng `-AllowDirty` nếu có file dirty của người dùng cần bảo toàn).
  5. Tối đa 2 vòng sửa & review cho cùng một vấn đề (3 vòng tổng); nếu chưa xong thì ghi checkpoint & blocker. Không hạ cấp L3 thành L1/L2.

## 4. Tiêu chí Review của Codex

Codex đánh giá tập trung vào:
- Tính chính xác nghiệp vụ; lỗi logic và runtime.
- Authentication & Authorization; bảo mật thông tin người dùng.
- Nhất quán FE–BE, API contract và validation.
- Database schema, entity, migration, toàn vẹn dữ liệu, race condition & concurrency.
- Hiệu năng, khả năng bảo trì, test coverage và chất lượng kiểm thử.
- Mock data, hardcode, chức năng chưa triển khai thực tế và regression.

Mỗi phát hiện phải có căn cứ từ code/diff thực tế, gồm: mức độ (`Critical`/`High`/`Medium`/`Low` ánh xạ `P0`/`P1`/`P2`/`P3` trong `review-schema.json`), file + dòng code, mô tả lỗi, nguyên nhân, tác động, đề xuất khắc phục và phương án kiểm chứng.

## 5. Bảo vệ cơ sở dữ liệu

- Giữ nguyên tuyệt đối quy tắc bảo vệ `StudyAIDb` trong `AGENTS.md`: mọi test tự động, integration test, E2E chỉ được chạy trên `StudyAIDb_Clean_{GUID}`.
- Không tự ý áp dụng migration, truncate, drop hoặc ghi dữ liệu thử nghiệm lên `StudyAIDb`.
