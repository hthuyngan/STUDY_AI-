# Demo Data Import Plan

- **Timestamp**: 2026-12-09T15:10:00+07:00
- **Source Database**: `StudyAIDb_Clean_de002026120900000000000000000001` (.\SQLEXPRESS)
- **Target Database**: `StudyAIDb` (.\SQLEXPRESS)
- **Backup Location**: `D:\TN\output\backups\StudyAIDb_pre_demo_import.bak`

## 1. Preflight & Backup Strategy
1. Back up `StudyAIDb` with `BACKUP DATABASE ... WITH INIT, FORMAT`.
2. Verify backup integrity with `RESTORE VERIFYONLY`.
3. Restore backup into an isolated Clean GUID database (`StudyAIDb_Clean_ebe4c81b5e79492a95d2044292c6007e`) for rehearsal.
4. Verify `__EFMigrationsHistory` parity (`0` diff rows) and `0` email collisions for the 10 target accounts.

## 2. Scope & Exclusions
- **Included (10 accounts only)**: 5 Students (`HS01`–`HS05`) + 5 Teachers (`GV01`–`GV05`), default `0 VND` wallets, classrooms, enrollments, teacher courses (preserving `approved`/`pending`/`draft`/`rejected`), classroom materials, assignments, graded submissions, teacher exams, lesson progress, section bookmarks, learning events, topic mastery, AI conversations/messages, and assessment attempt summaries.
- **Excluded**: Admin/Content Manager demo accounts, demo Content Manager curriculum (`content_*`), mock AI/SMTP/VietQR `system_settings`/`bank_account_configs`, simulated wallet balances/ledger/payment orders/paid subscriptions/refunds, refresh/session tokens, API keys, and audit logs.

## 3. Transactional & Idempotent Execution
- Executed inside `BEGIN TRANSACTION` with `SET XACT_ABORT ON` and `NOT EXISTS` guards on every table.
- Rehearsed twice (Run 1 + idempotency Run 2) on `StudyAIDb_Clean_ebe4c81b5e79492a95d2044292c6007e` before applying to `StudyAIDb`.
