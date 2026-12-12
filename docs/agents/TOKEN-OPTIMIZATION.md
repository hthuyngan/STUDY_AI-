# AITutor Context and Work Scope

This current guidance complements root [`AGENTS.md`](../../AGENTS.md). Codex Local is AITutor's sole Full-stack Implementation Owner; no work is routed to Antigravity. See [`WORKFLOW.md`](WORKFLOW.md) for the execution sequence and safety requirements.

- Read the active progress checkpoint, relevant contracts and directly affected source symbols first. Avoid rereading unrelated project history.
- Use `rg` and targeted file reads to map call sites and dependencies; keep review scope tied to actual changes and regressions.
- Preserve existing evidence, user changes and untracked artifacts. Do not clean workspace files merely to reduce context or token use.
- Summarize test output without secrets or student data. A missing tool or environment means the gate is `NOT RUN`, not passed.

The previous Dual-Agent token budgets, Antigravity/Codex role split and immutable read-only review handoff are retired historical guidance.
