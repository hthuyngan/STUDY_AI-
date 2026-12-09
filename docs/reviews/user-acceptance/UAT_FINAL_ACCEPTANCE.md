# UAT Final Acceptance

- **Decision**: **ACCEPTED FOR DEMO & GRADUATION PRESENTATION** (on isolated demo database `StudyAIDb_Clean_de002026120900000000000000000001`)
- **Timestamp**: 2026-12-09T14:48:00+07:00
- **Baseline**: `19984027d40757161ea6d29290b7dc940d51271c` + `StudentSectionBookmarksService.cs` fix

## Acceptance Summary
- **86/86** real-browser UAT checks passed across Admin (13/13), Content Manager (7/7), 5 Teachers GV01–GV05 (22/22), and 5 Students HS01–HS05 (44/44).
- **1** real multi-user bug (`UAT-F01`, bookmark PK collision returning `HTTP 500`) was discovered during UAT, fixed immediately, and re-verified (`0` console/page/5xx errors).
- **Demo Database Retained**: `StudyAIDb_Clean_de002026120900000000000000000001` contains 16 users (5 Students, 5 Teachers, Admin, Content), 10 classrooms, 10 courses, 30 assignments, 30 graded submissions, 10 teacher exams, 44 assessment/exam attempts, 8 bookmarks, 15 support tickets, 3 active subscriptions, and 6 wallet transactions.
- **Conditions**: Live external AI, VietQR bank settlement, and external SMTP were not called in UAT (safe local loopback mocks used). `StudyAIDb` and the 7 uncommitted Content Manager files remain untouched.
