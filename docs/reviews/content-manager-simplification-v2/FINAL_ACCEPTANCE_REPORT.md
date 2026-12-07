# Final Acceptance Report

# Final Acceptance Report

Status: APPROVED WITH CONDITIONS

Implemented the Content Manager simplification for the single product scope Toán 12 / `sub_math12` / GDPT 2018. Chapters, topics and authoring remain backed by existing identifiers and workflows; no schema or data migration was applied. Legacy routes remain compatible and point to the unified learning-materials area.

Verification: frontend typecheck/build/tests and backend solution build passed. Targeted isolated SQL is 23/23 PASS. Authenticated isolated browser composition and responsive checks pass; cross-role browser gates remain outstanding. The protected `StudyAIDb` was not accessed.

Remaining condition: perform isolated integration/browser acceptance before release, including publication visibility and unauthorized access checks.

## Local V3 acceptance update

- Exact tested SHA: `13f95d0d1c23082db3b2b4fc4f2d50dfe260fb99`
- Targeted SQL: 23/23 PASS on `StudyAIDb_Clean_{GUID}`; `StudyAIDb` untouched
- Backend build, frontend lint/typecheck/build/tests: PASS
- Browser QA: PARTIAL PASS; authenticated composition and responsive evidence captured. Cross-role publication/learner flows pending.
- Live database verification: PENDING by safety policy

**Verdict: APPROVED WITH CONDITIONS.** Unconditional approval requires the remaining cross-role browser gates and any explicitly authorized live database verification. No protected database access was performed.

## Environment and acceptance recovery — 2026-12-07

- Source HEAD reviewed: `291c89cffea2eebd11530990b58a8f25a96abd26`. No source code changed. Historical tested SHAs remain those in the individual verification reports; this recovery pass did not rerun tests.
- ENV01: SQL Server service and Browser are running, but `sqlcmd` to both instance names fails with error 53; Shared Memory fails with error 87; SQL ERRORLOG access is denied and no SQL listener was observed. Instance/database identity therefore remains unverified.
- ENV02/ENV03: no Testing API (`localhost:8000`) or Vite (`127.0.0.1:5173`) listener was present. Testing connection is blank by default and fail-closed. No app was started against the Development connection.
- FA07: prior authenticated composition/responsive evidence remains; complete cross-role author/reviewer/teacher/student approval, publication, visibility and RBAC gates are BLOCKED / NOT RUN in this recovery pass. Browser QA is not claimed complete.
- FA08: PENDING; no query or connection to `StudyAIDb` was made.
- FA09: prior results retained: backend unit 407/407; targeted SQL integration 23/23; frontend 19/19; builds/lint/typecheck PASS; EF pending model changes NONE. Full integration status and DNS-dependent YouTube/Khan checks remain outstanding as previously documented.
- No application defect was newly confirmed. Environment blockers and the detailed diagnostics are recorded in [LOCAL_ENVIRONMENT_RECOVERY_REPORT.md](LOCAL_ENVIRONMENT_RECOVERY_REPORT.md).

**Current verdict: CHANGES REQUIRED — PENDING PRODUCTION CATALOG STATUS REPAIR.** Đã xác định root cause `FG01-L01` (`grd_a04d096ae235479f` và `subj_a14560a4a42a47d` bị `archived`), xác minh **19/19** bài học trả `200 OK` trên DB cô lập và hoàn tất Browser QA (`0` API 4xx/5xx). Chờ phê duyệt chạy SQL kích hoạt 2 bản ghi trên `StudyAIDb`. Xem chi tiết tại [STUDENT_LESSON_VISIBILITY_ROOT_CAUSE.md](STUDENT_LESSON_VISIBILITY_ROOT_CAUSE.md) và [STUDENT_LESSON_BROWSER_QA_REPORT.md](STUDENT_LESSON_BROWSER_QA_REPORT.md).
