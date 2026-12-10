# AITutor V4 — Execution Status

**Overall Status:** `APPROVED FOR DEMO` (`LIVE NOT VERIFIED`)
**Branch:** `feature/content-manager-v3`
**Updated:** 2026-12-10

| ID | Task | Status | Notes |
|---|---|---|---|
| V4-F01 | Financial foundation hardening | DONE | `CK_wallet_transactions_Type_Allowed`, `IX_wallet_withdrawals_ProviderReference`, `ReloadIfPersistedAsync`, local tracker lookup |
| V4-F02 | Demo payment & VietQR boundary | DONE | `EvaluateExpiry` on Demo confirm; `Demo` + `Testing` Clean-DB guard reconciliation |
| V4-F03 | VIP entitlement | DONE | Atomic wallet debit + entitlement verified |
| V4-F04 | Paid course enrollment | DONE | Atomic debit + enrollment + FE balance/dialog state fix |
| V4-F05 | Settlement & refund | DONE | Owner-only completion/cancel, one-time credit/refund verified |
| V4-F06 | Withdrawal | DONE | Demo hold/succeeded/failed/unknown verified; LIVE disabled |
| V4-F07 | Financial UI across roles | DONE | Added Teacher `Ví của tôi` tab; fixed Demo QR img guard; Admin read-only |
| V4-C01 | Content parity | DONE | Direct publish parity with validation, copyright, snapshot & audit |
| V4-T01 | Teacher exam/results | DONE | Immediate open + auto-result choice + `TeacherExamWorkflowTests` |
| V4-A01 | AI runtime | DONE | Provider readiness verified |
| V4-Q01 | Migration rehearsal | DONE | Clean GUID DB rehearsal + `DBCC CHECKDB` / `CHECKCONSTRAINTS` passed |
| V4-Q02 | Financial regression | DONE | 9/9 SQL integration tests + 459/459 unit tests passed |
| V4-Q03 | Browser QA & UAT | DONE | 1440/768/375 + Student/Admin UAT passed |
| V4-D01 | Final delivery | DONE | `FINAL_ACCEPTANCE_REPORT.md` & `EXECUTION_STATUS.md` updated; exact-path commit & push |
