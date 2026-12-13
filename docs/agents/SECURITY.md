# AITutor Security and Data Boundaries

This current summary supplements root [`AGENTS.md`](../../AGENTS.md), which is authoritative. The user assigns the implementation owner; the legacy Dual-Agent bridge is retired and must not be used for mandatory handoffs.

- Never expose API keys, tokens, passwords, connection strings, private student data or financial records in source, logs, prompts, reports or Git.
- `StudyAIDb` is protected. Automated tests, fixtures, Playwright/Browser QA, test seeds, migration rehearsal, reset/truncate/drop and test writes must use only a strictly validated `StudyAIDb_Clean_{GUID}` database.
- Keep `DatabaseSafetyGuard` enabled. Startup and test setup must fail closed when safe configuration is missing or invalid.
- A process may delete only a database created by that process/run and verified by matching manifest, run ID, ownership token and absence of active sessions. Never force single-user mode or disconnect another process. Prior-run candidates require review of exact names and user approval.
- Preserve learning and financial history. Do not migrate the primary database, perform production changes, make live-money transactions, incur provider charges, force-push or merge `main` without distinct authorization.
- Retain dependency protections and performance work (PERF01–PERF05). Do not add Redis, microservices, lazy loading or distributed infrastructure contrary to the root contract.

`docs/agents/SETUP-REPORT.md`, `REMEDIATION-REPORT.md`, `VERIFICATION-REPORT.md`, `USAGE-REPORT.md` and `REPO-MAP.md` are historical reports. Any mention of Antigravity, old CLI isolation or the former bridge describes past state only; it does not grant authority or prescribe a current workflow. Runtime sandbox and tool availability are controlled by the active Codex environment, not this repository.
