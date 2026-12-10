# Database design and migration approach

## Reuse existing schema

Reuse `Wallet` and `WalletTransaction` as the single shared wallet and append-only ledger; `PaymentOrder` as top-up/purchase order with immutable bank/provider snapshots; `BankAccountConfig` for bank details; `FinancialAuditLog` for actor/action audit; `SubscriptionPurchase` + existing `UserSubscription` for VIP; `TeacherCourse` for course owner/status; existing `Classroom`/`ClassroomStudent` for access where the current course model requires it. Dirty additions `CourseEnrollment` and `WalletWithdrawal` are already in source; do not create parallel wallet, escrow or payout tables.

## Current candidate columns / constraints to verify

| Entity | Existing source fields | Required constraint / index |
|---|---|---|
| Wallet | `Id string`, `UserId string`, balance/deposited/spent decimal, `RowVersion byte[]`, timestamps | Unique `UserId`; nonnegative balances; rowversion concurrency. |
| WalletTransaction | identity `Id`, wallet/user, type, amount, balance-after, reference, description, timestamp | Unique normalized `Reference` for exactly-once postings; FK to wallet/user; positive amount; type check credit/debit. No update/delete in app mutation paths. |
| PaymentOrder | owner, purpose, idempotency key, amount/plan snapshots, payment/bank snapshots, transfer reference, status/provider reference, expiry, rowversion/late transfer fields | Unique `(UserId, IdempotencyKey)`; unique transfer ref; unique non-null provider transaction reference; amount/status checks; indexed owner/status/expiry. |
| CourseEnrollment | long identity, course/student/teacher IDs, immutable `TuitionVnd`, status `active|settled|refunded`, enrolled/resolved dates | Unique `(CourseId, StudentId)`; FK course/user; positive-or-zero tuition; status check; indexes by teacher/status/course. Snapshot price and teacher at enrollment. |
| WalletWithdrawal | ID, owner, amount, bank/account/holder snapshot, status, idempotency key, provider ref, resolution note/timestamps | Unique `(UserId, IdempotencyKey)`; unique nonempty provider ref when present; status/amount checks; owner+created index. Restrict access to destination PII. |

Verify exact current EF fluent mappings before generating any migration. Do not infer column lengths/provider SQL types from this plan. Avoid new `HeldBalance` or escrow account until finance/accounting acceptance proves enrollment liability alone is insufficient.

## Posting and invariants

- Every balance mutation and matching ledger row are in the same DB transaction; ledger `BalanceAfterVnd` equals post-entry wallet projection.
- Unique references: `order:{orderId}:credit`; `vip:{purchaseId}` or existing deterministic VIP ref; `course:{courseId}:{studentId}:enroll|settle|refund`; `withdrawal:{id}:hold|refund`.
- Reconciliation per user: sum(credit amount) − sum(debit amount) = `Wallet.BalanceVnd` (taking into account any formally migrated opening balance). Enrollment-held tuition sum is active positive tuition; each settled/refunded row has exactly one matching resolution reference and no unresolved double posting.
- Never repurpose `TotalSpentVnd` to mean held funds without confirming established product semantics. Withdrawal failure should reverse the original spend projection consistently with existing contract.
- Use EF execution strategy + serializable transaction or rowversion retry with bounded retries; unique constraints protect races. Integration test simultaneous idempotency and simultaneous distinct debits.

## Compatibility and migration

Two dirty candidate migrations are present: `20261210040523_AddCourseEnrollmentHeldTuition` and `20261210041251_AddWalletWithdrawals`. Review actual DDL and whether either was applied to an allowed isolated/demo database. Do not rewrite already applied migration history. Prefer a corrective forward migration for missing unique/check/index constraints. Preserve existing wallet/order/history rows; do not delete or fabricate enrollment/reviewer history. Backfill only if needed, deterministic, auditable and reversible.

Rehearse both fresh install and upgrade from a permitted isolated copy. Record before/after row counts, balances and ledger reconciliation. Rollback only on the disposable clone; production recovery is forward-fix/restore from verified backup, never down-migrate financial history blindly. No migration execution in planning stage.
