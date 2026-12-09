# UAT Master Report — Real User Acceptance Testing & Demo Data Population

- **Timestamp**: 2026-12-09T14:48:00+07:00
- **Branch**: `feature/content-manager-v3`
- **Baseline**: `19984027d40757161ea6d29290b7dc940d51271c`
- **Demo Database**: `StudyAIDb_Clean_de002026120900000000000000000001` (isolated `Testing` DB, retained after UAT; `StudyAIDb` untouched)
- **Overall Verdict**: **PASS WITH MINOR FIXES APPLIED** (1 real multi-user bookmark PK collision bug discovered and fixed in `StudentSectionBookmarksService.cs`; re-verified across all 5 students with 0 console/page/5xx errors)

## Summary Across All 4 Roles

| Role | Scope Tested | Total Checks | PASS | FAIL | PARTIAL | BLOCKED |
|---|---|---:|---:|---:|---:|---:|
| **Admin** | Login/negative login, Dashboard, Statistics, Users (create 10 demo + lock/unlock/reset), Subscriptions, Finance/VietQR, AI Provider/masking, Courses review, Support, Audit, Settings | 13 | 13 | 0 | 0 | 0 |
| **Content Manager** | Overview, 5 Math 12 Chapters/Topics/Lessons, Question Bank (MC + T/F), Assessments (attach + readiness + publish), Import Review, Knowledge Sources, Support | 7 | 7 | 0 | 0 | 0 |
| **Teacher (GV01–GV05)** | All 5 teachers logged in via UI: Overview, Profile, 10 Classrooms, 10 Courses, 20 Assignments, 10 Exams, Material upload, Schedule, Analytics, AI Assistant, Support, Cross-teacher IDOR | 22 | 22 | 0 | 0 | 0 |
| **Student (HS01–HS05)** | All 5 students logged in via UI: Lesson KaTeX + Bookmark + Progress + Reload, Practice, 30 Submissions + 30 Graded, 20 Exam Attempts (hidden before publish -> visible after), AI Tutor contextual chat, VietQR Top-up + Wallet Subscriptions + Idempotency + Insufficient Balance, Support + Admin reply, Courses, Notes removal, `/admin` block, Password change, Responsive 768px & 375px | 44 | 44 | 0 | 0 | 0 |
| **TOTAL** | All 4 Roles + Cross-Role + Responsive + Negative UX | **86** | **86** | **0** | **0** | **0** |

## Related Reports
- [UAT_ADMIN_REPORT.md](UAT_ADMIN_REPORT.md)
- [UAT_CONTENT_MANAGER_REPORT.md](UAT_CONTENT_MANAGER_REPORT.md)
- [UAT_TEACHER_REPORT.md](UAT_TEACHER_REPORT.md)
- [UAT_STUDENT_REPORT.md](UAT_STUDENT_REPORT.md)
- [UAT_FUNCTION_CHECKLIST.md](UAT_FUNCTION_CHECKLIST.md)
- [UAT_DEMO_DATA_REPORT.md](UAT_DEMO_DATA_REPORT.md)
- [UAT_FINDINGS.md](UAT_FINDINGS.md)
- [UAT_FIX_REPORT.md](UAT_FIX_REPORT.md)
- [UAT_FINAL_ACCEPTANCE.md](UAT_FINAL_ACCEPTANCE.md)
