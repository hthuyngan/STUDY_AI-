# AI Tutor — Repository Agent Ownership

This rule applies to the AITutor repository at `D:\TN` only. Root [`AGENTS.md`](../../AGENTS.md) is the canonical development, security, database, quality and Git contract; this file supplements it and must not narrow Codex's implementation authority.

## Ownership

- Codex Local is the sole AITutor Full-stack Implementation Owner: analysis, planning, UI/UX, frontend, backend, SQL Server, EF Core, REST APIs, authentication/RBAC, payments, AI, performance, security, tests, browser QA, review, fixes, documentation, commits, pushes and final acceptance.
- Antigravity has no required implementation, review or handoff role. Do not route AITutor work to it.
- Work in one writer stream and follow `ANALYZE → PLAN → IMPLEMENT → TEST → FIX → REVIEW → VERIFY → COMMIT → PUSH` within the user's authorized scope.
- Preserve user changes, including `docs/implementation/PHASE-P00.md`, `.playwright-mcp/`, `.playwright-cli/`, `output/`, and all other untracked artifacts. Do not clean them as part of routine work.

## Project and quality boundaries

- Keep the AITutor project context separate from ZhongWenHub. Use repository source and contracts as evidence; do not invent business rules or disguise missing integrations with mock data.
- Keep the established React/TypeScript and ASP.NET Core/EF Core/SQL Server architecture. Use static imports. Do not add React or EF lazy loading, Redis, microservices, distributed cache or unnecessary messaging infrastructure. Preserve PERF01–PERF05.
- Do not expose credentials, tokens, connection strings, student data or other secrets in source, logs, prompts or Git.
- Do not perform production deployment, merge `main`, force push, reset user work, migrate the primary database, or initiate paid/live-money operations without the distinct approval required by the root contract.

## Database safety

- `StudyAIDb` is the development/production database. Never run tests, fixtures, browser QA, automatic migrations, sample seeds, reset/truncate/drop or test writes against it.
- Automated and E2E tests must fail closed unless they target an isolated `StudyAIDb_Clean_{GUID}` database. Do not disable `DatabaseSafetyGuard`.
- A test run may clean only databases it created and can verify through its ownership manifest/token. Prior-run or unknown databases require a reviewed exact-name dry run and user approval before deletion.
- Do not apply migrations to the primary database without permission. Preserve learning and financial history.

## Retired workflow

The former Dual-Agent V5.2, LEVEL 0–3 routing, Antigravity single-writer, Codex read-only planner/reviewer and mandatory handoff rules are retired. Historical prompts and archived backups are records, not active instructions. Do not use them to override this file or `AGENTS.md`.
