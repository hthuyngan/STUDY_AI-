# Master implementation plan

Implement in end-to-end dependency order, one writer, with a small acceptance gate and selected-path commit after each group. Existing dirty implementation is a starting point, not a reason to reimplement or accept without evidence.

1. **Baseline and financial correctness (F01):** inspect current branch/status/diff, map files to V4 vs user evidence, verify wallet indexes/rowversion, ledger append-only and atomic mutation; fix only gaps found.
2. **Demo top-up / provider boundary (F02):** keep QR generation separate from confirmation; implement isolated Demo confirmation and provider-event boundary; keep LIVE confirmation disabled until a provider contract is selected.
3. **VIP entitlement acceptance (F03):** retain existing checkout; prove wallet debit, purchase, subscription and entitlement in one transaction.
4. **Paid enrollment (F04):** verify existing classroom access integration; atomically debit/create enrollment and snapshot tuition.
5. **Settlement/refund (F05):** owner-only completion/cancel, deterministic one-time credits/refunds, immutable history and reconciliation.
6. **Withdrawal (F06):** complete Demo state transitions and reserved balance semantics; do not enable real payout.
7. **Admin/role UI (F07):** Admin read-only new transaction/withdrawal visibility; Teacher wallet/earnings/held tuition controls; Student top-up/VIP/enroll/ledger. Preserve current UI.
8. **Non-finance completion:** C01 legacy content governance parity; T01 immediate teacher exam opening and result choice; A01 AI runtime acceptance.
9. **Quality gates:** Q01 migrations/fresh+upgrade rehearsal on isolated Clean DB; Q02 isolated integration and financial regression; Q03 browser responsive and cross-role UAT; D01 final report/docs/commit/push.

Critical path: F01 → F02/F03 → F04 → F05 → F06 → Q01 → Q02 → F07/Q03 → D01. C01/T01/A01 can run after baseline only if edits do not overlap finance-owned files. There is no value in parallel edits to shared controllers/context/snapshot/migrations. Antigravity should serialize all writes to these hot files.

Complete each task's tests before commit, inspect staged diff and stage only the exact task files. Never use `git add .`.
