# Global Integration Plan (G01–G06)

| Phase | Scope | Key Tasks & Dependencies | Acceptance Criteria & Evidence | Owner |
|---|---|---|---|---|
| **G01 — Shared Auth & RBAC** | Login, JWT/Refresh, Role Guard (`admin`, `content`, `teacher`, `learner`), Account/Password change | Verify cross-role 401/403 matrix, refresh token rotation/revocation, fail-closed `DatabaseSafetyGuard`. Depends on G00. | All role guards return 401/403 as specified; 0 IDOR; TRX + API log. | Antigravity |
| **G02 — Cross-Role Business Workflows** | Content Publish -> Teacher Classroom/Exam/Course -> Admin Approval -> Student Learn/Submit/Result | Run E2E on `StudyAIDb_Clean_{GUID}` reusing role evidence; verify Math 12 scope & history preservation. Depends on G01. | Full cross-role E2E PASS; sanitized JSON + TRX. | Antigravity |
| **G03 — AI, Financial & Runtime Config** | AI provider routing/readiness, Wallet/VietQR/Subscription, SMTP/Storage/CORS | Verify fake/unconfigured AI block, wallet ledger/idempotency on isolated DB; document external `NOT VERIFIED` if no live keys. Depends on G01. | Config matrix verified; 0 financial rule regressions. | Antigravity |
| **G04 — Global Browser QA** | Smoke & E2E across all 4 roles at `1440x900`, `768x1024`, `375x812` | Verify navigation, KaTeX, modals, responsive layout, 0 unexpected console/5xx errors. Depends on G02–G03. | Playwright PASS (exit code 0) + screenshots + logs. | Antigravity |
| **G05 — Final Codex Review** | Independent read-only review of G01–G04 evidence & diffs | Review `GLOBAL_STATUS.md`, findings, TRX, and Playwright logs. Depends on G04. | `APPROVED` (0 P0/P1 open). | Codex Local |
| **G06 — Graduation Release Prep** | Clean workspace, release notes, tag/package readiness | Resolve `G00-F01` uncommitted CM docs, final acceptance report. Depends on G05. | `GLOBAL_FINAL_ACCEPTANCE.md` signed off. | Antigravity + Codex |

## G05 review checkpoint

CHANGES REQUIRED: đóng G05-F01/F02, xác minh EF và hoàn thành các hạng mục review còn thiếu trước quyết định G06. Xem G05_FINAL_CODEX_REVIEW.md.
