-- Rollback script for Math 12 GDPT 2018 Metadata Normalization
-- Reverts ONLY the 6 chapter CurriculumEditionId links back to ced_5ca599bdf62544ad without deleting catalog/user/learning data.
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;

DECLARE @db sysname = DB_NAME();
DECLARE @isClean bit = CASE
    WHEN LEN(@db) = 48 AND LEFT(@db, 16) = 'StudyAIDb_Clean_'
         AND TRY_CONVERT(binary(16), '0x' + SUBSTRING(@db, 17, 32), 1) IS NOT NULL
    THEN 1 ELSE 0 END;

IF @db <> 'StudyAIDb' AND @isClean = 0
    THROW 51000, 'Target database not in allowlist.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    IF NOT EXISTS (SELECT 1 FROM curriculum_editions WITH (UPDLOCK, HOLDLOCK) WHERE Id = 'ced_5ca599bdf62544ad')
        THROW 51020, 'Previous edition ced_5ca599bdf62544ad not found.', 1;

    IF (SELECT COUNT(*) FROM content_chapters WITH (UPDLOCK, HOLDLOCK)
        WHERE Id IN ('chp_math12_c1','chp_math12_c2','chp_math12_c3','chp_math12_c4','chp_math12_c5','chp_math12_c6')
          AND CurriculumEditionId = 'ced_math12_gdpt2018') <> 6
        THROW 51021, 'Chapters are not currently linked to ced_math12_gdpt2018.', 1;

    UPDATE content_chapters
    SET CurriculumEditionId = 'ced_5ca599bdf62544ad', UpdatedAt = SYSDATETIMEOFFSET()
    WHERE Id IN ('chp_math12_c1','chp_math12_c2','chp_math12_c3','chp_math12_c4','chp_math12_c5','chp_math12_c6')
      AND CurriculumEditionId = 'ced_math12_gdpt2018';

    IF @@ROWCOUNT <> 6
        THROW 51022, 'Rollback chapter count differs from six.', 1;

    COMMIT;
    PRINT 'Metadata rollback committed (6 chapters reverted to ced_5ca599bdf62544ad).';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    THROW;
END CATCH;
