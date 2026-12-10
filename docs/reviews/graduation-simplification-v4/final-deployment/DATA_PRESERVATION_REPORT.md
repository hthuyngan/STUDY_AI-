# Data Preservation Report (D02 → D03 → D04)

All 17 tracked tables and wallet financial aggregates were recorded on `StudyAIDb` before backup/migration (D02), on isolated `StudyAIDb_Clean_6f40a058735f4a4cba2633ebe8a8c02f` after rehearsal (D03), and on `StudyAIDb` after V4 deployment (D04).

| Table / Metric | Before (`StudyAIDb`) | Rehearsal (`StudyAIDb_Clean_6f40...`) | After (`StudyAIDb`) | Preserved |
|---|---:|---:|---:|---|
| `users` | 149 | 149 | 149 | Yes |
| `wallets` | 6 | 6 | 6 | Yes |
| `wallet_transactions` | 0 | 0 | 0 | Yes |
| `payment_orders` | 0 | 0 | 0 | Yes |
| `user_subscriptions` | 0 | 0 | 0 | Yes |
| `subscription_purchases` | 0 | 0 | 0 | Yes |
| `teacher_courses` | 10 | 10 | 10 | Yes |
| `classrooms` | 10 | 10 | 10 | Yes |
| `classroom_students` | 30 | 30 | 30 | Yes |
| `curricula` | 2 | 2 | 2 | Yes |
| `content_chapters` | 6 | 6 | 6 | Yes |
| `content_topics` | 13 | 13 | 13 | Yes |
| `content_lessons` | 19 | 19 | 19 | Yes |
| `content_questions` | 3752 | 3752 | 3752 | Yes |
| `content_assessments` | 39 | 39 | 39 | Yes |
| `lesson_progress` | 31 | 31 | 31 | Yes |
| `assessment_attempts` | 65 | 65 | 65 | Yes |
| `SUM(BalanceVnd)` | 0 | 0 | 0 | Yes |
| `SUM(TotalDepositedVnd)` | 0 | 0 | 0 | Yes |
| `SUM(TotalSpentVnd)` | 0 | 0 | 0 | Yes |

- **Admin Reconciliation (`StudyAIDb`):** `{"count": 6, "discrepancies": []}`
- **Result:** `PASS` — 100% historical data and wallet balances preserved.
