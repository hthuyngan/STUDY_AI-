# CANONICAL EDITION PRODUCTION REPAIR REPORT (`StudyAIDb`)

- **Target Database:** `StudyAIDb` (`localhost\SQLEXPRESS`)
- **Backup Verified:** `D:\TN\backups\StudyAIDb_ir01_20261207_224830.bak` (`RESTORE VERIFYONLY` PASS)
- **Target Edition:** `ced_5ca599bdf62544ad` (`EMWWAXO4C`, `published`)
- **Affected Chapters (6):** `chp_math12_c1` .. `chp_math12_c6`
- **Execution:** Hardened transactional SQL (`SET XACT_ABORT ON`, `SET QUOTED_IDENTIFIER ON`, `TRY/CATCH`, `@@ROWCOUNT = 6`) -> **6 rows updated** (`0` errors).
- **Post-Repair Verification:** `LinkedChapters = 6`, `UnlinkedChapters = 0`, `Topics = 13`, `Lessons = 19`, `Questions = 3746`, `Migrations = 32`.
