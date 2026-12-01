# AGENTS.md — STUDY_AI coding and code-review contract

This repository implements an education system for Vietnamese high-school students. Preserve all safety and workflow rules below.

## Lazy context (all tasks)

- Scope each session to one feature. Start with `PROGRESS.md`, `git status --short`, HEAD, and only task-relevant symbols/files; do not read the repository broadly.
- For FE-only tasks, use `FE_CONTEXT.md`, `COMPONENTS.md`, and the specific contract under `docs/api-contracts/` as the entry point. Read source files only where those notes point or when a question remains unresolved. Do not re-audit completed Dashboard, auth, or user-management work unless the task changes them.
- Read the implementation plan, master prompt, or `.agents/rules/ai-tutor-master-agent.md` only when the task changes overall architecture, backend/data/security policy, release planning, or when a relevant rule is not captured here. For scoped FE changes, this file and the FE context docs are sufficient.
- Keep command output, diffs, API payloads and test logs focused; never enumerate `node_modules`, `dist`, backups, or large data. Do not repeat unchanged files in the same session. Record a concise handoff in `PROGRESS.md` at a safe stop.
- These context limits never relax authorization, privacy, production database, real-data, test-isolation, or explicit-approval requirements below.

## Persistent progress & Adaptive Dual-Agent V5.2 workflow (Trusted Local Developer Workflow — Token Saving Mode)

When the user enters a feature/fix prompt in Antigravity, restore context and route the task automatically under V5.2 Token Saving Mode:
- **Antigravity**: Master Agent, Orchestrator, and Single-Writer Implementer (`singleWriterOnly = true`, Gemini Hydrogen Medium / Gemini 3.8 Flash). Antigravity is the ONLY agent permitted to edit source code, run builds/tests/E2E/browser verification, manage local Git/checkpoints, and decide acceptance.
- **Codex Local CLI**: Technical Planner (for LEVEL 3) & Independent Read-Only Reviewer using model `gpt-5.6-sol` with `medium` reasoning (via custom provider `teamsoclo` with `TEAMSOCLO_API_KEY` injected safely at runtime) inside a strict read-only sandbox (`-s read-only`, `--ignore-user-config`, `--disable plugins`, `--ephemeral`). Never grant `workspace-write` or database write access to Codex.

Follow these V5.2 adaptive workflow steps:
1. **Receive & Restore Context (Token Saving Mode)**: Read `AGENTS.md`, `.agents/rules/ai-tutor-master-agent.md`, `PROGRESS.md`, active `TASK.json`/unresolved findings, and verify local Git `HEAD`/worktree via `git diff --stat`. Never re-read the full repository, past chat history, or redundant report files.
2. **Task Classification (LEVEL 1 Default)**:
   - `LEVEL 0` (Simple: CSS, layout, colors, icons, buttons, copy text, UI rearrangement, Markdown docs): Antigravity implements directly. No unit/integration tests, no Codex review.
   - `LEVEL 1` (Standard — **DEFAULT**: React components, forms, tables, filters, normal CRUD APIs, simple business services): Antigravity implements -> runs targeted/related tests if any -> builds changed layer only -> Codex review batched at the end of feature group. No full test suite execution.
   - `LEVEL 2` (Important Business & Security: Auth, RBAC, DB migrations, AI Tutor & RAG, scoring, personalized roadmap, subscription, API keys, data import/delete): Antigravity implements -> runs scoped business & security tests -> single-round Codex review on Git diff -> remediates only if severe findings.
   - `LEVEL 3` (Release & Milestone: Major role completion, major PR merge, packaging, graduation defense, full suite explicitly requested): Antigravity gathers scoped context -> calls `scripts/agents/codex-plan.ps1` -> implements -> deep DB/Security/Integration/E2E tests -> deep Codex review.
3. **Implement (Single Writer)**: Antigravity directly edits scoped files under cooperative `Enter-WorkerLock` (`invoke-dual-agent.ps1`). Never spawn implementation subagents.
4. **Targeted Verification**: Run only tests covering affected files; filter logs to summary (PASS/FAIL counts, exit code, error traces). Never dump multi-thousand-line test logs into context.
5. **Codex Review (Git Diff First, Medium Reasoning)**: Pass `-AllowDirty` when preserving user dirty files (`docs/implementation/PHASE-P00.md` and `.playwright-mcp/`). Review focuses strictly on security, logic bugs, data integrity, and regressions. No review calls for simple level-0 changes.
6. **Checkpoint & Local-First Delivery**: Update `PROGRESS.md` concisely (< 150 lines, no secrets) and commit locally at `D:\TN`. Auto-fetch/pull/push/merge/PR remain paused unless explicitly requested. Never write `StudyAIDb` from tests/automation.

## Stack and baseline

- React 19, TypeScript, Vite, Bun; .NET 10, ASP.NET Core, EF Core, SQL Server. Preserve Clean Architecture and existing API contracts. 
- `feature/ai-core-v1` contains substantial newer implementation compared to `main`. Reconcile open PRs (especially #12, #13, #6, #9) before implementing overlapping changes. Never blindly merge or delete an active branch.
- Evondev UI skill: `.agents/skills/ui-ux/SKILL.md`; keep learner/admin UI restrained, readable and consistent with existing tokens.

## Database guard: highest priority

- **StudyAIDb is the single persistent database for Development website runtime and Production.** Never execute automated tests, test fixtures, Playwright, auto-migrations, sample curriculum seeding, test-account bootstrap, reset, truncate, drop, or unapproved data import on `StudyAIDb`. Migrations on `StudyAIDb` must be applied explicitly under controlled maintenance.
- **Strict 2-tier separation (ENV-01 Single Persistent DB):**
  - `StudyAIDb`: single persistent website/production database (`Development` and `Production` only, via explicit `ConnectionStrings:DefaultConnection`).
  - `StudyAIDb_Clean_{GUID}` (`Guid:N` or `Guid:D`): the ONLY authorized database for `Testing`, xUnit Integration Tests, CI, and Playwright E2E — auto-created before tests with per-run atomic ownership manifests, interrupted-run recovery before provisioning, and safe `LOCK_TIMEOUT` drop in `finally` / `Dispose` (never `SINGLE_USER WITH ROLLBACK IMMEDIATE`). Static `StudyAIDb_E2E` and `StudyAIDb_Dev` are forbidden in test runners.
- Startup must fail closed when `ConnectionStrings:DefaultConnection` is missing or empty; no hardcoded fallback connection string is allowed in `Program.cs`, `appsettings.json`, or `appsettings.Testing.json`.
- Do not log credentials, student private data or commit real production dumps.

## Review priorities

Flag these as blocking when demonstrated in changed code:
1. Authorization/ownership bypasses: student can access another student's records, chat or uploaded document; insecure Admin CRUD, CSRF, exposed secrets.
2. False success: API failure swallowed while UI claims create/update/publish/grade/sync succeeded; fabricated stats, local mock fallback presented as official data.
3. Assessment integrity: correct answers disclosed before submission, unauthorized grading, race conditions or lost results, mutable finalized results.
4. Migration/import risk: any chance of writing to `StudyAIDb`; non-idempotent upserts, duplicate content, broken FK, silent partial publish, absent rollback.
5. Data provenance: lessons/questions without source/license/review and unverified generated answers; fabricated “full curriculum” claims.
6. Adaptive learning correctness: hardcoded Grade 12/subject IDs, arbitrary 100% mastery without evidence, invalid prerequisites or missing-data handled as certainty.
7. Document tutor security: unsafe uploads, cross-user vector retrieval, prompt injection, missing provenance, failure to remove deleted content from embeddings/index.
8. Regressions: broken FE route/API contract, unusable mobile UI, lack of explicit loading/empty/error or accessibility; deleted tests, new redundant files.

## Test gates per feature PR

- Frontend: `cd frontend && bun install --frozen-lockfile && bun run lint && bun run test && bun run build`.
- Backend: `cd backend && dotnet restore StudyAI.sln && dotnet build StudyAI.sln && dotnet test StudyAI.sln` against **isolated SQL E2E** (check env before execution).
- Playwright E2E: at least happy, 401/403, API failure, empty state, refresh persistence, two-user isolation and mobile 390px in affected feature.
- If test tooling/env is unavailable, report NOT RUN with blocker; never assert PASS without logs. Keep each PR limited to one tested vertical slice.
- Request Codex review via GitHub PR only if the repository Code Review integration is enabled; do not mistake requesting review for completed approval.

## Current owner directive — L02 integrated delivery (2026-11-20)

**When working on branch `feature/math10-12-integrated-learner-ai-fullstack`**, read and execute in this order:
1. `docs/audit/2026-11-20_L02_SOURCE_REVIEW.md` (risk-driven verified findings + latest failing HEAD CI).
2. `docs/plans/PHASE-L02-MATH10_12-INTEGRATED-DELIVERY.md` (one big integrated phase, FE → API → SQL → E2E).
3. `docs/prompts/ANTIGRAVITY_L02_BIG_PHASE_EXECUTION_PROMPT.md` (direct run instructions for Antigravity, including Git preflight, continuous implementation, mandatory verification).

The owner now wants **one LARGE phase / one Draft PR / commits grouped by full-stack workstream**, instead of many small, interrupted PRs for P02–P10. This packaging supersedes the earlier “one small PR per vertical slice” instruction for L02 **only**; strict data safety, authenticated no-mock rules, test gates, and explicit human approval remain in force. The prompt file alone does not trigger an autonomous agent; start Antigravity and provide that file's instructions. Keep protected production database `StudyAIDb` untouched.
