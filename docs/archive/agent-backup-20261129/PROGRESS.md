# STUDY_AI persistent progress checkpoint

> 2026-11-29 — Antigravity Takeover & Admin Permissions Checkpoint

## Tiến độ hiện hành (Frontend mới — Admin Workspace)

- **Baseline Git**: Checkpoint `4dc665bb` (`feat: add admin user management`) + checkpoint mới cho Phân quyền & tài liệu ngữ cảnh.
- **Đã triển khai & kiểm tra**:
  - **Authentication**: `frontend/src/auth.ts`, `frontend/src/AuthGate.tsx`, `frontend/src/auth.css`.
  - **Dashboard**: `frontend/src/App.tsx` (shell, sidebar/topbar, overview metrics, analytics).
  - **Quản lý người dùng**: `frontend/src/UserManagement.tsx` (danh sách, tìm kiếm/lọc, phân trang, drawer chi tiết, modal tạo/sửa, reset password, revoke sessions, đổi role/status).
  - **Phân quyền (Read-only RBAC)**: `frontend/src/PermissionsManagement.tsx`, điều hướng `?view=permissions` trong `App.tsx`, `getRoles()` trong `api.ts`, styles trong `styles.css`. Hiển thị 5 role cố định từ `GET /api/v1/admin/roles`, drawer chi tiết nhóm quyền & tìm kiếm quyền (`isDynamicConfigEnabled=false`).
- **Tài liệu ngữ cảnh & contract**: `FE_CONTEXT.md`, `COMPONENTS.md`, `docs/api-contracts/admin-permissions.md`, `docs/handoff/AUDIT.md` (đang tạo cho Codex lập kế hoạch phần Admin còn lại).
- **Kiểm tra gần nhất**: `cd frontend; bun run build` (`tsc --noEmit && vite build`) **PASS** (0 lỗi).
- **Phạm vi kế tiếp**: Audit các chức năng Admin còn lại được Backend hỗ trợ và bàn giao `docs/handoff/AUDIT.md` cho Codex GPT-6 Luna Medium thiết kế/lập kế hoạch.

## Lazy context handoff

Chỉ đọc `FE_CONTEXT.md`, `COMPONENTS.md`, contract liên quan trong `docs/api-contracts/` và `docs/handoff/AUDIT.md` khi bắt đầu triển khai từng nhóm Admin mới. Không đọc lại Dashboard, Authentication, Quản lý người dùng và Phân quyền đã hoàn thành trừ khi có thay đổi liên quan. Không sửa `StudyAIDb`.

---

## Lịch sử / Bối cảnh trước đây (Đã tách khỏi tiến độ hiện hành)

> Phần dưới đây lưu lại lịch sử các phiên trước (MCP Bridge, Frontend cũ trước rebuild `a5b50b7e`, và kết quả kiểm thử lịch sử) để tham chiếu khi cần, không phải trạng thái hiện hành của Frontend mới.

- **2026-11-29 — Codex MCP Bridge & Evondev Sage Green UI/UX Redesign (Frontend cũ trước rebuild `a5b50b7e`)**:
  - Task ID: `CODEX-MCP-BRIDGE-AND-UI-UX-REDESIGN` (LEVEL 2, baseline `codex/pr40-global-remediation-20261128` @ `69f6efea`).
  - MCP Bridge: `@minhspark/codex-mcp-bridge@2.7.5` (`worker-relay`, `agent-bridge`) đã cấu hình và xác minh (`CONNECTION_OK` `a89c151b`, Review R1 `b428d011` đã khắc phục; R2 `d628f233`/`e719c244` timeout 600s).
  - Frontend cũ (`frontend/src/components/*`, `frontend/src/pages/*`, `docs/ui-ux/REDESIGN_PROGRESS.md`): đã được thay thế bởi nhánh rebuild từ `a5b50b7e` (`cdd874ad` -> `4dc665bb`), không rollback hoặc khôi phục Frontend cũ.
  - Kết quả kiểm thử lịch sử (trên codebase trước rebuild): Frontend Build (`bun run build`, 0 lỗi), Lint (`oxlint --deny-warnings`, 539 files), Frontend Unit Tests (`vitest run`, 617/617 PASS), Backend Build (`dotnet build StudyAI.sln`, 0 lỗi), Backend Unit (383/383 PASS), Targeted Integration (55/55 PASS), `StudyAIDb` untouched.
