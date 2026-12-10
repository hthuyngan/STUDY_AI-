# Migration and deployment plan

No migration was generated or applied during planning.

1. Review actual migration chain, snapshot, and dirty candidate migrations 20261210040523_AddCourseEnrollmentHeldTuition and 20261210041251_AddWalletWithdrawals. Determine applied status only on allowed disposable/demo target.
2. Check EF model drift. Generate a forward correction only for proven missing constraints. Inspect SQL for destructive ops. Do not rewrite an applied migration.
3. Create fresh StudyAIDb_Clean_<new GUID> with guarded fixture; assert exact name before startup/migration. Apply full chain and run tests.
4. Upgrade rehearsal on separately restored permitted isolated copy. Record schema, row counts, balances, ledger aggregates and histories before/after.
5. Run DBCC CHECKDB/CHECKCONSTRAINTS, FK/index checks, duplicate references and financial reconciliation. Save sanitized evidence.
6. Rehearse rollback only on disposable Clean DB. Production recovery would use verified backup/restore or forward fix, never blindly delete financial history.
7. Demo startup requires environment Demo and explicit safe isolated connection; safety guard fails closed. Health/API mode must label Demo.
8. Deployment readiness requires builds, health checks, secret store, HTTPS/provider webhook signature, reconciliation/monitoring and rollback owner. LIVE confirmation/payout is not ready.

Report actual Clean DB name only, migration IDs, commands/exit codes and invariant results. No connection credentials in artifacts. Do not touch StudyAIDb.
