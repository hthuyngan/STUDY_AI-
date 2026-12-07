# CANONICAL EDITION DATA REPAIR PLAN (`StudyAIDb`)

- **Root Cause (P1):** 6 published chapters (`chp_math12_c1`..`chp_math12_c6`) trong `StudyAIDb` có `SubjectId = 'sub_math12'` nhưng `CurriculumEditionId = NULL`, khiến `StudentCurriculumService` không enumerate được 6 chương này dưới edition `ced_5ca599bdf62544ad` (`EMWWAXO4C`, `published`).
- **Backup Verified:** `D:\TN\backups\StudyAIDb_ir01_20261207_224830.bak` (`RESTORE VERIFYONLY` PASS).
- **Isolated Rehearsal (`StudyAIDb_Clean_b3be5f8ef4a949cf9c951d93c3dd6800`):** **PASS** (`UpdatedChapters = 6`, `LinkedChapters = 6`, `Topics = 13`, `Lessons = 19`, `Questions = 3746`).
- **Proposed Production SQL (Chờ phê duyệt):**
```sql
SET QUOTED_IDENTIFIER ON;
BEGIN TRAN;
UPDATE content_chapters
SET CurriculumEditionId = 'ced_5ca599bdf62544ad'
WHERE SubjectId = 'sub_math12' AND CurriculumEditionId IS NULL;
-- Expected @@ROWCOUNT = 6
COMMIT TRAN;
```
- **Rollback:** `UPDATE content_chapters SET CurriculumEditionId = NULL WHERE Id IN ('chp_math12_c1','chp_math12_c2','chp_math12_c3','chp_math12_c4','chp_math12_c5','chp_math12_c6');`
