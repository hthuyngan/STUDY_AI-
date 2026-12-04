# PAY03 Financial security

- Learner controllers are role protected and scope reads and mutations to the authenticated subject.
- Financial review, bank configuration, audit access and reconciliation are admin only.
- The client can only request an amount when creating a wallet top-up. It cannot set balance or mark an order successful.
- Amounts are whole VND decimals, bounded at 100,000,000 for top-up orders.
- Payment references and per-learner idempotency keys are unique. Bank transaction references are unique when present.
- Orders preserve bank detail snapshots so later configuration edits do not alter an existing transfer instruction.
- Confirmation, ledger credit, wallet totals, and audit log are saved in one serializable transaction. Rowversion protects wallet and payment order updates.
- Ledger history is retained with restrictive foreign keys. Adjustments should be represented by compensating entries.
- Manual verification remains necessary. No bank API or webhook is integrated.

Known gap: no supported expiry job/status transition or late-transfer reconciliation case is implemented yet. Subscription checkout, refunds, withdrawal and financial dashboard are not part of this core recovery implementation.
