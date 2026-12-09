# Backup and Rollback

- Verified backup: `C:\Program Files\Microsoft SQL Server\MSSQL17.SQLEXPRESS\MSSQL\Backup\StudyAIDb_v2_pre_apply_20261209_2055.bak` (COPY_ONLY; VERIFYONLY succeeded).
- Restored/audited clone: `StudyAIDb_Clean_175ad9e8d921441987ae7fcfb773c1e5`; DBCC CHECKDB and CHECKCONSTRAINTS passed.
- Production writes: none. There is no production data patch to roll back and no migration to reverse.
- The backup/clone support recovery evidence; they do not by themselves authorize a production write. Keep backup retention/restore procedure under DBA controls.
