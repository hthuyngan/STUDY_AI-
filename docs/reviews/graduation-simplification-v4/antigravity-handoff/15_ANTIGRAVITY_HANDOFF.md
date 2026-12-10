# Antigravity implementation handoff

## Context

Workspace D:\\TN, repository hthuyngan/STUDY_AI-, branch feature/content-manager-v3. Local and fetched origin HEAD at inspection: a7c048472810de18c9de32d447a99b8c63c82b0a. Latest checkpoint 05; SHA is reference only. Do not reset or checkout.

Planning pass changed only handoff documents; no application source or database changed and no tests were run. Source already contains shared wallet, payment/VIP, Demo top-up/withdrawal, VietQR instruction adapter, course enrollment/held tuition/settlement/refund, two candidate migrations, read-only Admin wallet, teacher self-publish and exam foundations. Treat all dirty implementation as unaccepted. LIVE confirmation/payout are off.

## Preserve worktree

Tracked changes span backend finance/data/model/program/migration/tests, content review reports, frontend payment/admin/student/teacher files, AGENTS.md and math manifest. Untracked paths include finance services/adapters/migrations/tests, .playwright-cli, output, extensive results/evidence, release zip, database audit artifacts, previous V4 docs, demo-upgrade.sql and this handoff. This is not an allowlist: take fresh git status and preserve every path. No reset, stash, cleanup or git add dot.

## Next action

Start V4-F01 in 10_TASK_BACKLOG.md. Verify current diffs, EF constraints, atomic balance-ledger operations and concurrency, then fix proven gaps. One writer, exact-path commit per accepted group.

## Limits / acceptance

No tests, fixtures, migration or browser automation against StudyAIDb. Automated DB checks only on verified StudyAIDb_Clean_{GUID} with DatabaseSafetyGuard. No real-money activity, LIVE enablement or production migration. Preserve security, RBAC, all history and completed modules. Full acceptance requires backend build/unit/integration, migration rehearsal, finance regression, FE typecheck/lint/build/tests, browser QA at 1440/768/375, cross-role UAT, reviewed commits/push and FINAL_ACCEPTANCE_REPORT.md.
