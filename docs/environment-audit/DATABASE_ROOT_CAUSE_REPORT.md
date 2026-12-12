# Database Root Cause Report

## Findings

1. `StudyAIApiFixture` ignored a caller-provided safe `ConnectionStrings__DefaultConnection`, created a random second Clean database, and did not dispose owned databases. This made CI ownership/cleanup unreliable and leaked fixture databases after successful or failed test classes.
2. Without a caller connection, each `IClassFixture<StudyAIApiFixture>` provisions one database per test class, not per test case. Assembly parallelization is disabled. This preserves test isolation but produces multiple databases per suite.
3. 152 old run manifests exist in `%TEMP%\studyai-disposable-runs`. Their presence does not establish database ownership now and global recovery could delete prior-run databases; none were recovered or removed.
4. QA startup script generated a new database name at each launch. Demo startup similarly generated a default database name. Repeated launches therefore obscured reuse and accumulated DBs.
5. Legacy Dual-Agent files still represented Antigravity as the writer and emitted stale handoffs despite current Codex ownership.

## Corrections made

- Reuse a validated caller-provided `StudyAIDb_Clean_{GUID}` connection and leave it caller-owned.
- For internally provisioned fixture DBs, record the existing ownership manifest/token and invoke guarded cleanup after host disposal, including when base disposal throws. No prior-run recovery is automatic.
- QA/demo startup now requires an explicitly designated existing Clean DB or explicit database name and does not silently invent a new name.
- Current agent policy and active entrypoints identify Codex as sole owner and retire the former handoff scripts.

## Remaining risks

- Some standalone test classes require `ConnectionStrings__DefaultConnection`; with it absent they fail closed by design.
- Full suite failures listed in `DATABASE_REGRESSION_REPORT.md` are outside the lifecycle patch and remain unresolved.
- Full failed-test cleanup was indirectly evidenced by unchanged DB count; a purpose-built fixture-disposal exception regression test remains desirable.
- 196 prior Clean databases remain UNKNOWN pending ownership evidence and a separately approved exact deletion list.
