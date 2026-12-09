# UAT Demo Data Report

- **Demo Database**: `StudyAIDb_Clean_de002026120900000000000000000001` (SQL Server `.\SQLEXPRESS`, retained after UAT)
- **Production/Dev DB (`StudyAIDb`)**: **Untouched**

## Verified Database Row Counts (`sqlcmd`)

| Entity | Table | Count | Target | Status |
|---|---|---:|---:|---|
| Users | `users` | 16 | >= 13 (Admin, Content, Content2, 5 GV, 5 HS) | **MET** |
| Classrooms | `classrooms` | 10 | >= 10 (2 per teacher) | **MET** |
| Courses | `teacher_courses` | 10 | >= 10 (5 approved, 2 pending, 2 draft, 1 rejected) | **MET** |
| Assignments | `assignments` | 30 | >= 20 | **MET** |
| Submissions | `assignment_submissions` | 30 | >= 30 (all 30 graded) | **MET** |
| Teacher Exams | `teacher_exams` | 10 | >= 10 (2 per teacher) | **MET** |
| Assessment & Exam Attempts | `assessment_attempts` | 44 | >= 20 exam attempts | **MET** |
| Section Bookmarks | `user_section_bookmarks` | 8 | >= 5 | **MET** |
| Support Tickets | `support_tickets` | 15 | >= 5 | **MET** |
| Active Subscriptions | `user_subscriptions` | 3 | HS02 (Pro), HS03 (THPT), HS04 (THPT) | **MET** |
| Wallet Ledger Transactions | `wallet_transactions` | 6 | 3 credits + 3 debits | **MET** |

Local account credentials and startup instructions are stored locally in `D:\TN\output\UAT_DEMO_ACCOUNTS.md` (excluded from Git).
