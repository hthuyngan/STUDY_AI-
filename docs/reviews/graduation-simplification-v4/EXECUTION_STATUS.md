# AITutor V4 — Execution Status

**Overall Status:** `DEPLOYED` (`APPROVED FOR DEMO` | `LIVE NOT VERIFIED`)
**Branch:** `feature/content-manager-v3`
**Updated:** 2026-12-10

| ID | Task | Status | Notes |
|---|---|---|---|
| V4-F01–F07 | Financial foundation, Demo/VietQR, VIP, course enrollment, settlement/refund, withdrawal, role UIs | DONE | Hardened constraints, local tracker lookup, Teacher `Ví của tôi`, Admin read-only |
| V4-C01/T01/A01 | Content parity, Teacher exam/results, AI runtime | DONE | Verified self-publish parity, exam result ownership, AI runtime |
| FIX-01–FIX-05 | Final acceptance remediation | DONE | Course–classroom link, 9/9 integration tests, 4-role UAT, backup upgrade rehearsal, `scripts/start-demo.ps1` |
| D01–D04 | Pre-check, `StudyAIDb` backup, Clean rehearsal, `StudyAIDb` migration | DEPLOYED | 4 V4 migrations applied to `StudyAIDb`; `DBCC CHECKDB`/`CHECKCONSTRAINTS` & 100% data preservation verified |
| D05–D08 | Live website on `StudyAIDb`, AI runtime, 4-role smoke test, payment status | PASS | Website live (`:5173`/`:8000`), Gemini AI verified (`10/10`→`9/10`), Demo OFF (`mode: "live"`), all 4 roles (Admin, Content, Teacher, Student) PASS on `StudyAIDb` (`LIVE NOT VERIFIED` for real-money payments) |
