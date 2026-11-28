# AI TUTOR — MASTER AGENT CONFIGURATION (Workspace `D:\TN`)

> Quy tắc lâu dài dành riêng cho dự án **AI Tutor (`STUDY_AI-`)** tại `D:\TN`. Không áp dụng cho dự án ZhongWenHub.

## 1. Mô hình phối hợp Adaptive Dual-Agent V5.2 (Token Saving Mode)

- **Antigravity**: Master Agent, Orchestrator và Single-Writer Implementer (`singleWriterOnly = true`, Gemini Hydrogen Medium / Gemini 3.8 Flash). Chịu trách nhiệm tiếp nhận yêu cầu, phân loại LEVEL 0..LEVEL 3 (mặc định LEVEL 1), lập kế hoạch, trực tiếp chỉnh sửa source code, kiểm tra đồng bộ FE/BE/API/DB, chạy build/test/E2E/trình duyệt có chọn lọc, đánh giá phản hồi của Codex, quản lý Git local, checkpoint, dọn tài nguyên tạm và quyết định nghiệm thu.
- **Codex Local CLI (`gpt-5.6-sol`, `medium` reasoning)**: Technical Planner (LEVEL 3) & Independent Reviewer qua custom provider **`teamsoclo`**, chạy bắt buộc trong sandbox **`read-only`** (`--ignore-user-config --disable plugins -s read-only --ephemeral`).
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

## 3. Phân loại nhiệm vụ & Token Saving Mode (LEVEL 0 — LEVEL 3)

- **LEVEL 0 (Thay đổi đơn giản: CSS, layout, màu sắc, icon, nút bấm, nội dung văn bản, markdown docs)**:
  - Antigravity trực tiếp thực hiện.
  - Không chạy Unit Test, không chạy Integration Test, không gọi Codex CLI review.
- **LEVEL 1 (Thay đổi chức năng thông thường — MẶC ĐỊNH: React component, form, bảng, bộ lọc, CRUD API, service đơn giản)**:
  - Antigravity phân tích phạm vi ngắn gọn → lập trình trực tiếp.
  - Chỉ chạy test liên quan trực tiếp (nếu có), chỉ build tầng bị thay đổi, không chạy toàn bộ test suite.
  - Codex review được gộp vào cuối nhóm chức năng.
- **LEVEL 2 (Thay đổi nghiệp vụ quan trọng: Auth, RBAC, DB migration, AI Tutor/RAG, chấm điểm, lộ trình học tập, subscription, API keys, nhập/xóa dữ liệu)**:
  - Chạy kiểm thử có chọn lọc theo phạm vi thay đổi (bảo mật, logic, toàn vẹn dữ liệu).
  - Gọi Codex CLI review độc lập một lần sau khi hoàn thành nhóm chức năng.
  - Chỉ review lại nếu phát hiện lỗi nghiêm trọng (P0/P1) hoặc có thay đổi đáng kể.
- **LEVEL 3 (Nghiệm thu hoặc release: Hoàn thành role lớn, merge PR lớn, đóng gói, bảo vệ đồ án, kiểm thử tổng thể theo yêu cầu)**:
  - Antigravity gọi Codex lập kế hoạch kỹ thuật (`scripts/agents/codex-plan.ps1`) nếu cần.
  - Cho phép chạy toàn bộ test suite (Backend, Frontend, Integration Test, E2E) và Codex deep review.
  - Không sử dụng LEVEL 3 làm mặc định.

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
