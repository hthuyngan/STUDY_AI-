# Demo Data Verification Report (`StudyAIDb`)

- **Timestamp**: 2026-12-09T15:14:00+07:00
- **Target Database**: `StudyAIDb` (`ASPNETCORE_ENVIRONMENT=Development`)
- **Result**: **ALL CHECKS PASS**

## Read-Only Integrity & Isolation Checks

| Check | Query / Verification | Result |
|---|---|---|
| 5 Students & 5 Teachers present & active | `SELECT COUNT(*) FROM users WHERE Email IN (...) AND Status='active'` | **10/10** |
| Duplicate normalized emails | `SELECT COUNT(*) FROM (SELECT EmailNormalized FROM users GROUP BY EmailNormalized HAVING COUNT(*) > 1)` | **0** |
| Orphan `assignment_submissions` | `NOT EXISTS` parent assignment or student | **0** |
| Orphan `user_section_bookmarks` | `NOT EXISTS` parent lesson or user | **0** |
| Orphan `lesson_progress` (demo users) | `NOT EXISTS` parent `content_lessons` | **0** |
| Orphan `teacher_exams` | `NOT EXISTS` parent `content_assessments` or classroom | **0** |
| Non-zero demo wallets | `wallets.BalanceVnd <> 0` for HS01–HS05 | **0** |
| Financial tables untouched | `wallet_transactions=0`, `user_subscriptions=0` | **Preserved** |
| Content Manager curriculum preserved | `content_chapters=6`, `content_lessons=19`, `content_questions=3746`, `content_assessments=34` | **Preserved** |
| Live Development `/health/db` & 10-account login | `GET /health/db` (`Development`, `StudyAIDb`) + `POST /api/v1/auth/login` for HS01–HS05 & GV01–GV05 | **PASS (10/10 HTTP 200)** |
