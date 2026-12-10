# AITutor V4 implementation handoff

## Start here

This is a source-based execution plan for Antigravity. Read in this order: `01_CURRENT_STATE`, `02_PRESERVE_INVENTORY`, `03_GAP_ANALYSIS`, `04_BUSINESS_RULES`, then `05_MASTER_IMPLEMENTATION_PLAN` and `06_FILE_CHANGE_MATRIX`. Use `07_DATABASE_DESIGN`, `08_API_CONTRACT`, and `09_FRONTEND_IMPLEMENTATION_PLAN` as implementation contracts; execute `10_TASK_BACKLOG` in order; validate with `11_TEST_PLAN`, `12_MIGRATION_DEPLOYMENT_PLAN`, `13_DEMO_LIVE_PAYMENT_PLAN`, and the gates in `16_ACCEPTANCE_CHECKLIST`.

## First task

Start with **V4-F01 financial foundation review and hardening** in `10_TASK_BACKLOG.md`: inspect the dirty working tree, preserve all current edits, verify the existing wallet/ledger constraints and concurrency behavior, then close the identified ledger gaps before adding more UI. Do not repeat completed modules. Work only on the same branch and use one writer at a time.

## Status and safety

Baseline source was inspected at local and fetched remote HEAD `a7c048472810de18c9de32d447a99b8c63c82b0a`, branch `feature/content-manager-v3`. The worktree is heavily dirty. No app source or database was changed by this planning task; no tests were run. Treat in-flight finance additions as **implemented, not accepted**. Automated and database-backed tests must target a verified isolated `StudyAIDb_Clean_{GUID}` only; never use `StudyAIDb`. No real-money transactions, LIVE confirmation, or LIVE payout are authorized.

Antigravity must first check `git status --short` and preserve every uncommitted path. Commit only a reviewed, explicitly selected V4 group. Do not stage generated test evidence or unrelated user files. Do not reset, stash, or checkout the reference commit.
