# STUDY_AI — Lịch sử tiến độ (Lưu trữ)

> Tách từ `PROGRESS.md` ngày 2026-11-29 để giữ `PROGRESS.md` gọn cho Lazy Context.

- **2026-11-29 — Codex MCP Bridge & Evondev Sage Green UI/UX Redesign (Frontend cũ trước rebuild `a5b50b7e`)**:
  - Task ID: `CODEX-MCP-BRIDGE-AND-UI-UX-REDESIGN` (LEVEL 2, baseline `codex/pr40-global-remediation-20261128` @ `69f6efea`).
  - MCP Bridge: `@minhspark/codex-mcp-bridge@2.7.5` (`worker-relay`, `agent-bridge`) đã cấu hình và xác minh (`CONNECTION_OK` `a89c151b`, Review R1 `b428d011` đã khắc phục; R2 `d628f233`/`e719c244` timeout 600s).
  - Frontend cũ (`frontend/src/components/*`, `frontend/src/pages/*`, `docs/ui-ux/REDESIGN_PROGRESS.md`): đã được thay thế bởi nhánh rebuild từ `a5b50b7e` (`cdd874ad` -> `4dc665bb`), không rollback hoặc khôi phục Frontend cũ.
  - Kết quả kiểm thử lịch sử (trên codebase trước rebuild): Frontend Build (`bun run build`, 0 lỗi), Lint (`oxlint --deny-warnings`, 539 files), Frontend Unit Tests (`vitest run`, 617/617 PASS), Backend Build (`dotnet build StudyAI.sln`, 0 lỗi), Backend Unit (383/383 PASS), Targeted Integration (55/55 PASS), `StudyAIDb` untouched.
