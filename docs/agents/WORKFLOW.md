# AITutor Development Workflow

This is the current repository workflow for AITutor. Root [`AGENTS.md`](../../AGENTS.md) is authoritative for database safety, security, Git and project boundaries. This document does not apply to ZhongWenHub.

## Sole implementation owner

Codex Local owns the complete AITutor lifecycle: product and business analysis, architecture, planning, UI/UX, Frontend, Backend, SQL Server, EF Core, API, Auth/RBAC, payment and AI integration, performance and security review, testing, browser QA, remediation, documentation, commit, push and final acceptance. Codex is the single writer. Antigravity has no mandatory task, review or handoff role.

## Execution sequence

`ANALYZE → PLAN → IMPLEMENT → TEST → FIX → REVIEW → VERIFY → COMMIT → PUSH`

Work phase by phase, preserve existing user changes, inspect actual diffs and test the behavior affected. Do not claim a test or acceptance gate that was not run. Technical choices within authorized scope do not need per-phase approval.

## Safety and delivery

- Automated tests and Browser QA use only isolated `StudyAIDb_Clean_{GUID}` databases and fail closed when safe configuration is missing.
- `StudyAIDb` is protected: no tests, test writes, automatic migrations, reset, truncate or drop. Do not disable `DatabaseSafetyGuard`.
- A run may clean only a database it created and can prove it owns. Do not delete prior-run or unknown databases without an exact-name dry run and user approval.
- Preserve learning and financial history. No real-money transaction, paid operation, production migration, force push or `main` merge without separate approval.
- Preserve PERF01–PERF05. Do not add React/EF lazy loading, Redis, microservices or distributed cache.
- Commit only verified, in-scope changes; never commit secrets or test artifacts. Push only to the authorized existing branch.

## Retired automation

The old `scripts/agents` Dual-Agent V5.2 router, Antigravity writer workflow, Codex read-only planner/reviewer and LEVEL 0–3 routing are retired. Legacy reports in `docs/agents` record prior audits and do not govern current ownership. Do not use the old runner to route AITutor work.
