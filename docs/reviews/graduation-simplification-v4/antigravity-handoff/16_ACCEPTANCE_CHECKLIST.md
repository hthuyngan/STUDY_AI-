# Acceptance checklist

## Implementation/preservation

- [ ] F01-F07 completed against existing source; no second wallet or broad rewrite.
- [ ] Protected inventory intact; any exception cites verified defect/dependency.
- [ ] Legacy publish routes keep validation, RBAC, copyright, snapshot and audit/history; no fabricated reviewer.
- [ ] Teacher creates and opens exam immediately; auto-result release selectable; manual grading works.
- [ ] Admin balance/ledger/withdrawal views read-only; unavailable LIVE controls hidden/disabled.

## Finance/database

- [ ] One wallet per user; cached balances reconcile to immutable ledger.
- [ ] QR/report is not confirmation; authenticated event credits once; duplicate/mismatch safe.
- [ ] VIP wallet debit and entitlement atomic/idempotent.
- [ ] Enrollment charges once, snapshots tuition/owner and grants access.
- [ ] Active held tuition reconciles; owner completion settles once, no commission.
- [ ] Pre-settlement cancellation refunds once; post-settlement cancellation rejected.
- [ ] Withdrawal reserves; Demo failure returns once; unknown remains held; terminal outcome immutable.
- [ ] Demo/LIVE isolation proved; LIVE confirmation/payout off pending provider.
- [ ] Fresh/upgrade migration rehearsal, model consistency, CHECKDB/CHECKCONSTRAINTS and invariants pass on isolated Clean DB.
- [ ] StudyAIDb untouched by tests/migrations/fixtures/demo transactions.

## Evidence

- [ ] Backend build, unit and isolated integration tests.
- [ ] Financial regression including concurrency and ownership.
- [ ] Frontend typecheck, lint, build and tests.
- [ ] Browser QA at 1440/768/375.
- [ ] Student→Teacher→Admin Demo UAT using simulated funds only.
- [ ] AI runtime and VIP entitlement acceptance.
- [ ] FINAL_ACCEPTANCE_REPORT.md lists commands, sanitized DB identity, results, evidence and limitations.
- [ ] Exact-path reviewed commits pushed to feature/content-manager-v3; no unrelated paths staged.
