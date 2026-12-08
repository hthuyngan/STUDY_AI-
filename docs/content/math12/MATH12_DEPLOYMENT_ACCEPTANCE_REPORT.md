# MATH12 — FINAL SQL DEPLOYMENT & ACCEPTANCE REPORT

- **Date:** 2026-12-08 (Asia/Bangkok)
- **Branch:** `feature/content-manager-v3`
- **Baseline Commit:** `0a0d175039265a025fe3355df3724945c7701718`
- **Target SQL Server:** `DESKTOP-CFII6FK\SQLEXPRESS`
- **Target Database:** `StudyAIDb`

---

## 1. Synchronization & Package Checksums (ANTI01)

Combined 140-block package SHA-256 (canonical staging layout):
`00ECB81B326D759FFE9AA93499D17AD73ADB3013CEC92846F6FDF17E5892C3EC`

Individual package SHA-256 (`docs/content/math12/packages/*.json`):
- `batch01_extrema_revision.json`: `DF71FB39C4AEFC5F36710A4F9254F04FB46A89C308FCF3AD7802390F5072A5E2`
- `batch02_vectors_foundations.json`: `825514FC71DB622025EF826BE3797CE860A6CEE2F12AFB0707A7DF1DFA96C835`
- `batch02_vectors_intro.json`: `23077264F09B6D5749543A0014704AC9D1FBCE4AC52000148C6D5AAC6D311056`
- `batch02_vector_operations.json`: `7C655FE212CE4C6C69CC5E962B94A5215B248A754B5CF9EFBB49E195BDB69451`
- `batch03_lesson09_interquartile.json`: `1A72A3A1D52AF83B33EDEEC1AA433C6FF4BE3F5B4B24F3C75D8E390AB03173B9`
- `batch03_lesson10_dispersion.json`: `3541E160744C8965332A95777ACFF927FC35D598192B83B781DA1DBF7B8E88A0`
- `batch04_c4_c6_theory_gaps.json`: `933643D84F30E094F037F770BD1ED6B906C931F179F916CDF549A308FED14FD5`
- `batch05_c1_c2_schema_v1.json`: `D951D5482B0C440E0FB3A5507A7D943A1D546D5560A83EF87AFAA9D5C5532997`
- `chapter03_lesson09_interquartile_draft.json`: `90646DB6295B1EB76A4E870E4A4261B8BA113DF576338E75E5C2C9886F727E68`

Question shortlist reconciliation (`docs/content/math12/question_selection_math12_v1.json` vs `StudyAIDb.dbo.content_questions`):
- `SelectionTotal`: `1,186`
- `DbTotal`: `3,746`
- `MissingInDb`: `0`

---

## 2. Backend & Frontend Fixes Applied (FIX01 / ANTI04)

1. **`backend/src/StudyAI.Api/Features/Content/Math12DatasetImportService.cs`:**
   - **Block ID collision classification:** Classified target lessons (`published` vs non-published) before collision checks. Blocks targeting a `published` lesson are written only to immutable `draft` `ContentRevision` snapshots (never to `dbo.lesson_content_blocks`), so reusing the same lesson's logical block IDs (`100` IDs across C1–C3) is permitted while cross-lesson ID reuse and collisions on non-published lessons remain rejected.
   - **SQL Server Execution Strategy:** Wrapped `ImportProductionAsync` transaction + `sp_getapplock` + `ImportFromDirectoryAsync` + `CommitAsync` in `_db.Database.CreateExecutionStrategy().ExecuteAsync(...)` so `SqlServerRetryingExecutionStrategy` in `StudyAI.Api` executes cleanly.
2. **`frontend/src/content/ContentLessonsPage.tsx`:**
   - Added `status` badge (`contentStatusClass` / `contentStatusLabel`) and `reason` (`rev.reason || rev.note || '—'`) to the lesson `Phiên bản` table so `draft` revisions and `Math12 production import:...` notes render accurately.

---

## 3. Isolated SQL Integration & Build Verification (FIX02)

- **Backup & Verify:** `D:\TN\backups\StudyAIDb_pre_math12_20261208_162639.bak` verified valid via `RESTORE VERIFYONLY`, restored to `StudyAIDb_Clean_84717d73b12747c9ac85363ad1466c6c`.
- **`Math12ProductionImportTests`** (`dotnet test backend\tests\StudyAI.IntegrationTests\StudyAI.IntegrationTests.csproj --filter "FullyQualifiedName~Math12ProductionImportTests" --no-restore`): **Passed (2/2, 0 failed, 0 skipped)**:
  - `401` unauthenticated, `403` learner/teacher, `400` wrong `confirmedDatabase`, `400` checksum mismatch, `DB_SAFETY_VIOLATION` on non-`StudyAIDb` target.
  - Dry-run (0 writes), transaction rollback (0 writes), `sp_getapplock` concurrent import rejection, 140 blocks imported into 19 `draft` `ContentRevision`s, idempotency on repeat, and 100% preservation of 190 `published` blocks, 3,746 questions, 138 users, learning/assessment history, wallets, and payments.
- **Frontend build** (`npm --prefix frontend run build` / `tsc --noEmit && vite build`): **Passed (0 errors)**.

---

## 4. Production Deployment (`StudyAIDb`) (ANTI03)

Executed via official endpoint `POST /api/v1/content/curriculum/math12/production-import` (`StudyAI.Api` in `Development` targeting `StudyAIDb`, `DatabaseSafetyGuard` active):
- **Dry-run:** `dryRun: true`, `insertCount: 40`, `unchangedCount: 100`, `conflictCount: 0`, `rejectedCount: 0`, `validationErrors: []`.
- **Production import:** `dryRun: false`, `unchangedCount: 140`, `conflictCount: 0`, `rejectedCount: 0`, `validationErrors: []`, `questionsUpserted: 0`.

### `StudyAIDb` Before vs After Counts

| Entity / Table | Before Import | After Import | Status |
|---|---:|---:|---|
| `content_lessons` (Math 12) | 19 (`published`) | 19 (`published`) | Preserved |
| `lesson_content_blocks` (`published`) | 190 | 190 | Preserved |
| `content_revisions` (`draft`, Math12 import) | 0 | 19 (140 blocks total in snapshots) | Created |
| `content_questions` | 3,746 | 3,746 | Preserved (0 duplicates) |
| `content_assessments` | 34 | 34 | Preserved |
| `users` | 138 | 138 | Preserved |
| `lesson_progress` | 20 | 20 | Preserved |
| `learning_events` | 241 | 241 | Preserved |
| `student_topic_mastery` | 1 | 1 | Preserved |
| `assessment_attempts` / `assessment_responses` | 21 / 21 | 21 / 21 | Preserved |
| `wallets` / `wallet_transactions` / `payment_orders` / `user_subscriptions` | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | Preserved |
| `staff_audit_logs` (`math12_production_import`) | 0 | 1 | Recorded |

---

## 5. Browser QA Summary (ANTI04)

- **Student (`learner@studyai.internal`):**
  - `/student/learn`: 6 chapters, 19 published Toán 12 lessons visible and accessible.
  - Opened Bài 1 (`les_math12_c1_b1`, 50 `.katex`, 0 `.katex-error`, 77 quick-check questions) and Bài 9 (`les_math12_c3_b1`, 35 `.katex`, 0 `.katex-error`, 45 quick-check questions).
  - Responsive 1440 / 768 / 375: `scrollWidth`/container widths fit without horizontal page overflow.
- **Content Manager (`content@studyai.internal`):**
  - `/content/learning-materials`: 19 Math 12 lessons (`Đã xuất bản`), Bài 1 intact (10 composition blocks, 2 videos, 2 resources, 1 revision).
  - `Phiên bản (1)` tab verified after fix: `v1 | Bản nháp | Math12 production import:00ECB81B... | Khôi phục`.
  - `/content/questions`: 188 pages (20/page), pagination working, 92 `.katex`, 0 `.katex-error`.
  - Console errors: 0.

---

## 6. Pending / Retained as Draft

Per `docs/content/math12/MATH12_ANTIGRAVITY_HANDOFF.md` (`Publish now: none`):
- All **140** imported content blocks remain in **19 `draft` `ContentRevision`s** pending independent review, rights clearance, and explicit publication approval.
- All **505** `HUMAN_REVIEW_REQUIRED` questions remain unpromoted (`681` `MATH_AUTO_VERIFIED` + `505` unresolved out of `1,186` shortlist).
