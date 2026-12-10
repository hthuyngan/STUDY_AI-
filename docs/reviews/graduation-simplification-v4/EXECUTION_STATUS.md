# AITutor V4 — Execution Status

**Overall Status:** `APPROVED FOR DEMO` (`LIVE NOT VERIFIED`)
**Branch:** `feature/content-manager-v3`
**Updated:** 2026-12-10

| ID | Task | Status | Notes |
|---|---|---|---|
| V4-F01–F07 | Financial foundation, Demo/VietQR, VIP, course enrollment, settlement/refund, withdrawal, role UIs | DONE | Hardened constraints, local tracker lookup, Teacher `Ví của tôi`, Admin read-only |
| V4-C01/T01/A01 | Content parity, Teacher exam/results, AI runtime | DONE | Verified self-publish parity, exam result ownership, safe AI fallback |
| FIX-01 | Course–Classroom linkage & access | DONE | `TeacherCourse.ClassroomId`, atomic `ClassroomStudent` grant/revoke, `/api/v1/classrooms` in FE |
| FIX-02 | Expanded financial integration coverage | DONE | 9/9 SQL integration tests passed on `StudyAIDb_Clean_42629fc268054af68f8bb788764fea45` |
| FIX-03 | Full 4-role Browser UAT & 1440/768/375 QA | DONE | Admin, Content Manager, Teacher, Student end-to-end verified in live browser |
| FIX-04 | Upgrade & rollback migration rehearsal | DONE | Restored `StudyAIDb_remediation_20261209_215359.bak` to `StudyAIDb_Clean_b14d25d5c0204b679e640b7d57465541`; `DBCC CHECKDB`/`CHECKCONSTRAINTS` & rollback/reapply passed |
| FIX-05 | Demo isolation & startup script | DONE | `scripts/start-demo.ps1` with `StudyAIDb_Clean_{GUID}` guard + health checks |
