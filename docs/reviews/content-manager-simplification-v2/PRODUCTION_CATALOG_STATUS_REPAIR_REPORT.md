# PRODUCTION CATALOG STATUS REPAIR REPORT (`StudyAIDb`)

- **Target Database:** `StudyAIDb` (`localhost\SQLEXPRESS`)
- **Backup Verified:** `D:\TN\backups\StudyAIDb_pc01_20261207_230632.bak` (`RESTORE VERIFYONLY` PASS)
- **Applied Changes:**
  - `grade_levels`: `grd_a04d096ae235479f` (`Status`: `archived` -> `active`, 1 row)
  - `catalog_subjects`: `subj_a14560a4a42a47d` (`Status`: `archived` -> `active`, 1 row)
- **Post-Repair Verification:** `LinkedChapters = 6`, `Lessons = 19`, `Questions = 3746`, `0` errors.
