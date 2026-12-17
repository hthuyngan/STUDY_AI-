# Agent Rules Audit

## Active control files reviewed

- `AGENTS.md`: Codex owns audit, planning, implementation, review, test, remediation and acceptance as the sole implementation owner. No Cloud/Local split or external-agent handoff is required. DB, security, Git and quality boundaries remain in force.
- `.agents/rules/ai-tutor-master-agent.md`: aligned to single-writer Codex ownership; legacy split and handoff retired.
- `scripts/agents/agent-config.json`: schema v3 identifies Codex full-stack owner and Antigravity nonparticipant; preserves database, architecture and Git policies.
- `scripts/agents/invoke-dual-agent.ps1`, `route-task.ps1`, `codex-plan.ps1`, `codex-review.ps1`: fail with a clear retired workflow message.
- `scripts/agents/Test-DualAgentReadiness.ps1`: validates current owner config only; does not inspect credentials or imply tests passed.
- `docs/agents/WORKFLOW.md`, `SECURITY.md`, `TOKEN-OPTIMIZATION.md`: current ownership and guardrails.
- Five old reports in `docs/agents/` have a historical snapshot banner; not deleted.
- `docs/archive/agent-backup-20261129/AGENTS.md` and `scripts/agents_backup_v52/` are retained archives, not active instructions.
- No nested active AGENTS/CLAUDE/GEMINI/Copilot instruction files were found in repository scan. `.github/workflows/safe-agent-bridge.yml` is legacy CI only; workflow_dispatch remains, not an AITutor handoff authority.

## Preserved boundaries

- StudyAIDb remains protected; isolated Clean GUID databases only.
- No secret inspection or modification of user-global Codex settings.
- No staging existing untracked user artifacts; no merge to main.
- No React/EF lazy loading, Redis or microservices; retain PERF01–PERF05.
