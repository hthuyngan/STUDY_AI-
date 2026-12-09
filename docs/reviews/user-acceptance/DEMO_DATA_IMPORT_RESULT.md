# Demo Data Import Result

- **Backup**: `D:\TN\output\backups\StudyAIDb_pre_demo_import.bak` (`RESTORE VERIFYONLY`: valid)
- **Rehearsal DB**: `StudyAIDb_Clean_ebe4c81b5e79492a95d2044292c6007e` — Run 1 `IMPORT_COMMITTED_SUCCESSFULLY`, Run 2 (Idempotency) `IMPORT_COMMITTED_SUCCESSFULLY` (`0` duplicates).
- **Target DB (`StudyAIDb`)**: `IMPORT_COMMITTED_SUCCESSFULLY`

## Overall Table Deltas (`StudyAIDb`)

| Table | Before | After | Delta Imported |
|---|---:|---:|---:|
| `users` | 138 | 148 | **+10** (5 Students, 5 Teachers) |
| `wallets` | 0 | 5 | **+5** (default `0 VND`) |
| `classrooms` | 0 | 10 | **+10** |
| `classroom_students` | 0 | 30 | **+30** |
| `teacher_courses` | 0 | 10 | **+10** (5 approved, 2 pending, 2 draft, 1 rejected) |
| `classroom_materials` | 0 | 7 | **+7** |
| `assignments` | 0 | 30 | **+30** |
| `assignment_submissions` | 0 | 30 | **+30** (all graded) |
| `teacher_exams` | 0 | 10 | **+10** |
| `assessment_attempts` | 21 | 65 | **+44** |
| `lesson_progress` | 20 | 31 | **+11** |
| `user_section_bookmarks` | 0 | 8 | **+8** |
| `learning_events` | 241 | 252 | **+11** |
| `student_topic_mastery` | 1 | 56 | **+55** |
| `ai_conversations` | 40 | 55 | **+15** |
| `ai_messages` | 24 | 84 | **+60** |
| `wallet_transactions` / `user_subscriptions` | 0 / 0 | 0 / 0 | **0** (excluded) |
| `content_chapters` / `lessons` / `questions` / `assessments` | 6 / 19 / 3,746 / 34 | 6 / 19 / 3,746 / 34 | **0** (preserved) |

## Per-Account Imported Counts

| Account | Role | Classrooms | Courses | Materials | Assignments | Exams | Enrollments | Submissions | Attempts | Progress | Bookmarks | AI Convos |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `nguyenvanminh.hs01@studyai.internal` | learner | 0 | 0 | 0 | 0 | 0 | 6 | 3 | 5 | 0 | 1 | 3 |
| `tranthilinh.hs02@studyai.internal` | learner | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 7 | 2 | 2 | 3 |
| `lehoangnam.hs03@studyai.internal` | learner | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 11 | 3 | 2 | 3 |
| `phamthaochi.hs04@studyai.internal` | learner | 0 | 0 | 0 | 0 | 0 | 6 | 9 | 14 | 5 | 2 | 3 |
| `vuducanh.hs05@studyai.internal` | learner | 0 | 0 | 0 | 0 | 0 | 6 | 6 | 7 | 1 | 1 | 3 |
| `gv01.daoham@studyai.internal` | teacher | 2 | 2 | 3 | 6 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| `gv02.tichphan@studyai.internal` | teacher | 2 | 2 | 1 | 6 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| `gv03.oxyz@studyai.internal` | teacher | 2 | 2 | 1 | 6 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| `gv04.xacsuat@studyai.internal` | teacher | 2 | 2 | 1 | 6 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| `gv05.thpt@studyai.internal` | teacher | 2 | 2 | 1 | 6 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
