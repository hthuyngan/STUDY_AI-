# STUDY_AI persistent progress checkpoint

> Last reconciled: 2026-11-28 (Asia/Bangkok). Re-check Git/GitHub before acting; this file can become stale.

## Status contract

- `IMPLEMENTED`: code/docs exist, but required independent verification or acceptance is incomplete.
- `VERIFIED`: named evidence passed for the stated SHA/scope; this is not owner acceptance.
- `BLOCKED`: a required gate, fix, decision, environment or acceptance is still open.
- `COMPLETED`: required verification and explicit acceptance/merge gate are both recorded. Never infer this from implementation or green CI alone.

## Current checkpoint

| Field | Observed state |
|---|---|
| Active delivery phase | **PR #40 — Global UI/UX & Full Stack Remediation** (Draft PR open, local-first execution) |
| Active task batch | `PR40-LF-BE-01` — Backend/SQL reconciliation, first verified implementation batch |
| Current branch | `codex/pr40-global-remediation-20261128` |
| Dual-Agent Workflow | Active (`Trusted Local Developer Workflow`: Antigravity Single-Writer + Codex Local CLI) |
| Protected database | `StudyAIDb` is preserved UNTOUCHED (20 applied migrations through P04; P05-P06 unapplied; 0 writes/migrations/tests permitted) |
| Overall verdict | **PR40-LF-BE-01 VERIFIED**: Root cause for column errors identified (runtime against unmigrated `StudyAIDb`/`StudyAIDb_Demo`), zero pending EF model changes confirmed, targeted model regression tests added (375/375 UnitTests PASS, 1/1 QuestionMapping IntegrationTest PASS on disposable DB) |

## Phase ledger

| Scope | State | Evidence / qualification |
|---|---|---|
| P00 curriculum refactor | **COMPLETED** | PR #24 merged |
| P01 stable catalog | **VERIFIED** | PR #25 merged |
| ENV-01 DB separation | **VERIFIED** | PR #26 merged |
| P02 lifecycle | **COMPLETED** | PR #27 merged (`ea2e121e`); `StudyAIDb` P02 migration + `DBCC CHECKDB` + auth smoke test PASS |
| P03 lesson blocks/graph | **COMPLETED** | PR #29 merged (`7363b034`); post-merge CI [45821709436](https://github.com/hthuyngan/STUDY_AI-/actions/runs/45821709436) ALL PASS; `StudyAIDb` P03 migration + `DBCC CHECKDB` + auth smoke test PASS |
| P04 resources & video | **COMPLETED** | PR #30 merged (`6b1c8a1d`); post-merge CI [45835480689](https://github.com/hthuyngan/STUDY_AI-/actions/runs/45835480689) ALL PASS (incl. Playwright P02/P03/P04); `StudyAIDb` P04 migration (`27/27` videos preserved) + `DBCC CHECKDB` + auth smoke test PASS |
| P05 question & assessment | **IMPLEMENTED** | Local gates PASS: UnitTests 353/353, IntegrationTests 271/271 (`StudyAIDb_Clean_{GUID}`), `oxlint` 0 errors, `vitest` 89/89 (591/591), `vite build` PASS, `e2e_p05_question_assessment_playwright.ts` PASS; Codex R1-R3 completed |
| PR40-LF-BE-01 backend/SQL reconciliation | **VERIFIED** | Read-only SQL metadata audit: 0 pending EF model changes (`dotnet ef migrations has-pending-model-changes --no-build`); 375/375 UnitTests PASS; disposable DB integration test PASS; protected `StudyAIDb` untouched; human approval gate documented for persistent DB migration |

## Next action

Awaiting explicit consolidated human approval before applying migrations 21-26 to persistent databases (`StudyAIDb` / `StudyAIDb_Demo`). Proceed with FE/API Math 12 remediation batches.
