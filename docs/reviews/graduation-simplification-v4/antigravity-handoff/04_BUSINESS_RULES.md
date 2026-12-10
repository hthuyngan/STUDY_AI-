# Business rules and transaction flows

## Invariants

1. One wallet per user identity, shared for learner and teacher roles. Role changes never create another wallet.
2. `WalletTransaction` is append-only. Corrections are compensating entries with new unique references; never edit/delete posted entries. Wallet balance is a cached projection that reconciles to signed ledger entries.
3. Amounts are positive integer VND values within existing `ValidateAmount` bounds. Every external mutation requires a bounded idempotency key and ownership authorization.
4. A QR instruction is not a payment confirmation. LIVE credit requires an authenticated provider event or verified bank feed matching order, reference, amount, currency and final status. User report is informational only.
5. Wallet debit, purchase/enrollment/withdrawal record, ledger entry, and audit event commit atomically. Use rowversion/serializable locking plus unique references as defense in depth.
6. Tuition is charged to student at enrollment and remains held against that enrollment; teacher receives it only on teacher-owned course completion. No commission. Cancel before settlement refunds each active enrollment once. Settled tuition cannot be refunded through cancellation.
7. Demo top-up/payout cannot reach real bank/provider. Demo API must fail closed unless host environment is Demo **and** database identity passes `DatabaseSafetyGuard` as a Clean GUID database. Current `IsDemoDatabase()` compares to constant `DemoDatabaseName`; reconcile this with the Clean GUID-only requirement before enabling demo financial tests.
8. Admin financial pages are read-only for balances and ledger. Bank/payment settings are configuration surfaces; no direct ledger mutation or deletion.

## Flows

| Flow | Happy path and state | Validation/errors | Authorization/idempotency/transaction |
|---|---|---|---|
| Top-up | Create pending order with snapshotted bank/ref/amount/expiry; show QR. Verified provider event transitions once to confirmed and credits wallet. | Reject unsupported amount, expired/cancelled order, bad signature, duplicate reference, wrong amount/ref/currency, unknown order. `report-transfer` never credits. | Learner/teacher owns order. Unique provider ref and order credit reference; confirmation transaction updates order + wallet + ledger + audit. |
| Demo top-up | In Demo+verified Clean DB only: create simulated order; explicit test callback resolves it and appends one credit. | Reject if environment/database not exact Demo safe target, non-demo order, duplicate terminal transition. | User owns order; use idempotency key; no external network/bank side effect. Clearly label every page/entry simulated. |
| VIP purchase | Select existing plan, validate active plan/snapshot, debit wallet, create purchase/subscription entitlement immediately. | Insufficient balance/invalid plan is 409/404 with no partial write. | Learner/teacher owns own wallet; idempotency key; transaction covers debit, purchase, subscription, ledger, audit. |
| Paid course enrollment | Verify published course and not owner; debit positive tuition; create active enrollment + tuition snapshot; connect existing course/class access. | Reject unpublished, self-enrollment, insufficient funds, duplicate/refunded enrollment. Free enrollment is zero charge. | Learner owns request; unique `(CourseId, StudentId)` and unique debit ref; transaction includes membership/access and audit. |
| Complete course | Owner requests completion; course becomes completed; active enrollments settle and each teacher credit is appended once. | Only published/approved course; repeated call returns prior result; non-owner forbidden. | Teacher owns course; one transaction and deterministic settlement refs; no commission. |
| Cancel course | Owner cancels before settlement; active enrollments become refunded and each student gets one compensating credit. | Disallow cancellation after completion/settlement; repeated cancellation idempotent. | Teacher owns course; atomic per course; unique refund refs, audit and preserved enrollment history. |
| Withdrawal | Demo request stores destination snapshot, debits/reserves amount, and creates processing record. Definitive success marks succeeded. Failure appends one refund credit. Unknown remains reserved. | Insufficient balance/invalid bank fields reject; terminal outcome immutable; no retry with changed payload under same key. | Owner may create/query own requests. Demo outcome resolution is test-only and inaccessible outside isolated Demo. LIVE payout remains disabled until provider and reconciliation are approved. |
| Admin | Read balances, orders, transaction history, withdrawals and reconciliation. Configure bank/plan through existing protected admin configuration routes. | No direct credit/debit, delete, resolve, refund or payout UI. | Admin RBAC; all queries paginated and audit-sensitive fields minimized. |
