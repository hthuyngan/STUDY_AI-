-- Official Math 12 GDPT 2018 Metadata Normalization Script
-- Allowlisted targets: StudyAIDb (Production/Dev) or StudyAIDb_Clean_<32 hex> (Rehearsal)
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
    THROW 51000, 'Target database not in allowlist (StudyAIDb or StudyAIDb_Clean_<32hex>).', 1;

DECLARE @curriculum nvarchar(32) = 'cur_math12_gdpt2018';
DECLARE @edition nvarchar(32) = 'ced_math12_gdpt2018';
DECLARE @oldEdition nvarchar(32) = 'ced_5ca599bdf62544ad';

DECLARE @before TABLE (name sysname PRIMARY KEY, n bigint, c int);
DECLARE @after TABLE (name sysname PRIMARY KEY, n bigint, c int);
DECLARE @table sysname, @sql nvarchar(max), @n bigint, @c int;
DECLARE @tables TABLE (name sysname PRIMARY KEY);
INSERT @tables VALUES
    ('content_lessons'), ('content_questions'), ('content_assessments'), ('content_topics'),
    ('lesson_progress'), ('user_section_bookmarks'), ('assessment_attempts'), ('assessment_responses'),
    ('learning_events'), ('classrooms'), ('classroom_students'), ('teacher_courses'),
    ('assignments'), ('assignment_submissions'), ('users'), ('wallets'), ('wallet_transactions');

BEGIN TRY
    BEGIN TRANSACTION;

    IF NOT EXISTS (SELECT 1 FROM grade_levels WITH (UPDLOCK, HOLDLOCK) WHERE Id = 'grd_12' AND Code = '12' AND Status = 'published')
        OR NOT EXISTS (SELECT 1 FROM catalog_subjects WITH (UPDLOCK, HOLDLOCK) WHERE Id = 'sub_math12' AND Code = 'MATH12' AND Status = 'published')
        THROW 51001, 'Unexpected canonical GradeLevel (grd_12) or CatalogSubject (sub_math12).', 1;

    IF (SELECT COUNT(*) FROM content_chapters WITH (UPDLOCK, HOLDLOCK)
        WHERE Id IN ('chp_math12_c1','chp_math12_c2','chp_math12_c3','chp_math12_c4','chp_math12_c5','chp_math12_c6')
          AND SubjectId = 'sub_math12' AND Status = 'published') <> 6
        THROW 51002, 'Unexpected state for the 6 Math 12 chapters.', 1;

    IF EXISTS (SELECT 1 FROM curricula WITH (UPDLOCK, HOLDLOCK) WHERE GradeLevelId = 'grd_12' AND SubjectId = 'sub_math12' AND Status <> 'archived' AND Id <> @curriculum)
        THROW 51003, 'Conflicting non-archived curriculum exists for Grade 12 / MATH12.', 1;

    IF EXISTS (SELECT 1 FROM curricula WITH (UPDLOCK, HOLDLOCK) WHERE Code = 'MATH12_GDPT2018' AND Id <> @curriculum)
        OR EXISTS (SELECT 1 FROM curriculum_editions WITH (UPDLOCK, HOLDLOCK) WHERE Code = 'MATH12_GDPT2018' AND Id <> @edition)
        THROW 51004, 'Conflicting curriculum or edition code MATH12_GDPT2018.', 1;

    DECLARE t CURSOR LOCAL FAST_FORWARD FOR SELECT name FROM @tables;
    OPEN t; FETCH NEXT FROM t INTO @table;
    WHILE @@FETCH_STATUS = 0
    BEGIN
        SET @sql = N'SELECT @n = COUNT_BIG(*), @c = CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM dbo.' + QUOTENAME(@table) + N' WITH (HOLDLOCK)';
        EXEC sp_executesql @sql, N'@n bigint OUTPUT, @c int OUTPUT', @n OUTPUT, @c OUTPUT;
        INSERT @before VALUES (@table, @n, @c);
        FETCH NEXT FROM t INTO @table;
    END;
    CLOSE t; DEALLOCATE t;

    IF EXISTS (SELECT 1 FROM curricula WHERE Id = @curriculum)
        OR EXISTS (SELECT 1 FROM curriculum_editions WHERE Id = @edition)
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM curricula WHERE Id = @curriculum AND Code = 'MATH12_GDPT2018' AND GradeLevelId = 'grd_12' AND SubjectId = 'sub_math12' AND Framework = N'GDPT 2018' AND Status = 'published')
            OR NOT EXISTS (SELECT 1 FROM curriculum_editions WHERE Id = @edition AND Code = 'MATH12_GDPT2018' AND CurriculumId = @curriculum AND Status = 'published' AND TextbookSeriesId IS NULL)
            OR (SELECT COUNT(*) FROM content_chapters WHERE Id IN ('chp_math12_c1','chp_math12_c2','chp_math12_c3','chp_math12_c4','chp_math12_c5','chp_math12_c6') AND CurriculumEditionId = @edition) <> 6
            THROW 51005, 'Partial or inconsistent prior normalization detected.', 1;

        PRINT 'Already normalized; no changes.';
    END
    ELSE
    BEGIN
        IF (SELECT COUNT(*) FROM content_chapters
            WHERE Id IN ('chp_math12_c1','chp_math12_c2','chp_math12_c3','chp_math12_c4','chp_math12_c5','chp_math12_c6')
              AND CurriculumEditionId = @oldEdition) <> 6
            THROW 51006, 'Old chapter links do not match expected baseline (ced_5ca599bdf62544ad).', 1;

        DECLARE @actorUserId nvarchar(128) = (SELECT TOP 1 Id FROM users WHERE Role = 'admin' AND Status = 'active' ORDER BY CreatedAt ASC);
        IF @actorUserId IS NULL
            THROW 51011, 'No active admin user found for publication audit.', 1;

        DECLARE @now datetimeoffset = SYSDATETIMEOFFSET();
        DECLARE @ts nvarchar(64) = CONVERT(nvarchar(64), @now, 127);

        INSERT curricula (Id, Code, GradeLevelId, SubjectId, Name, Framework, Status, CreatedAt, UpdatedAt)
        VALUES (@curriculum, 'MATH12_GDPT2018', 'grd_12', 'sub_math12', N'Toán 12', N'GDPT 2018', 'draft', @now, @now);

        INSERT staff_audit_logs (Id, ActorUserId, Action, TargetType, TargetId, Payload, CreatedAt)
        VALUES (
            'sal_' + REPLACE(CONVERT(nvarchar(36), NEWID()), '-', ''),
            @actorUserId,
            'catalog_curriculum_created',
            'Curriculum',
            @curriculum,
            N'{"before":null,"after":{"Code":"MATH12_GDPT2018","GradeLevelId":"grd_12","SubjectId":"sub_math12","Framework":"GDPT 2018","actorUserId":"' + @actorUserId + N'"},"timestamp":"' + @ts + N'"}',
            @now
        );

        UPDATE curricula SET Status = 'published', UpdatedAt = @now WHERE Id = @curriculum AND Status = 'draft';

        INSERT staff_audit_logs (Id, ActorUserId, Action, TargetType, TargetId, Payload, CreatedAt)
        VALUES (
            'sal_' + REPLACE(CONVERT(nvarchar(36), NEWID()), '-', ''),
            @actorUserId,
            'catalog_curriculum_published',
            'Curriculum',
            @curriculum,
            N'{"before":{"Status":"draft"},"after":{"Status":"published","reason":"Normalize Math 12 GDPT 2018 metadata","actorUserId":"' + @actorUserId + N'"},"timestamp":"' + @ts + N'"}',
            @now
        );

        INSERT curriculum_editions (Id, Code, CurriculumId, EditionName, Status, CreatedAt, UpdatedAt)
        VALUES (@edition, 'MATH12_GDPT2018', @curriculum, N'Chương trình GDPT 2018', 'draft', @now, @now);

        INSERT staff_audit_logs (Id, ActorUserId, Action, TargetType, TargetId, Payload, CreatedAt)
        VALUES (
            'sal_' + REPLACE(CONVERT(nvarchar(36), NEWID()), '-', ''),
            @actorUserId,
            'catalog_edition_created',
            'CurriculumEdition',
            @edition,
            N'{"before":null,"after":{"Code":"MATH12_GDPT2018","CurriculumId":"' + @curriculum + N'","TextbookSeriesId":null,"EditionName":"Chương trình GDPT 2018","actorUserId":"' + @actorUserId + N'"},"timestamp":"' + @ts + N'"}',
            @now
        );

        UPDATE curriculum_editions SET Status = 'published', UpdatedAt = @now
        WHERE Id = @edition AND Status = 'draft'
          AND EXISTS (SELECT 1 FROM curricula WHERE Id = @curriculum AND Status = 'published');

        IF NOT EXISTS (SELECT 1 FROM curriculum_editions WHERE Id = @edition AND Status = 'published')
            THROW 51007, 'Target curriculum edition publication failed.', 1;

        INSERT staff_audit_logs (Id, ActorUserId, Action, TargetType, TargetId, Payload, CreatedAt)
        VALUES (
            'sal_' + REPLACE(CONVERT(nvarchar(36), NEWID()), '-', ''),
            @actorUserId,
            'catalog_edition_published',
            'CurriculumEdition',
            @edition,
            N'{"before":{"Status":"draft"},"after":{"Status":"published","reason":"Normalize Math 12 GDPT 2018 metadata","actorUserId":"' + @actorUserId + N'"},"timestamp":"' + @ts + N'"}',
            @now
        );

        UPDATE content_chapters
        SET CurriculumEditionId = @edition, UpdatedAt = @now
        WHERE Id IN ('chp_math12_c1','chp_math12_c2','chp_math12_c3','chp_math12_c4','chp_math12_c5','chp_math12_c6')
          AND SubjectId = 'sub_math12'
          AND CurriculumEditionId = @oldEdition;

        IF @@ROWCOUNT <> 6
            THROW 51008, 'Chapter update count differs from six.', 1;
    END;

    DECLARE t2 CURSOR LOCAL FAST_FORWARD FOR SELECT name FROM @tables;
    OPEN t2; FETCH NEXT FROM t2 INTO @table;
    WHILE @@FETCH_STATUS = 0
    BEGIN
        SET @sql = N'SELECT @n = COUNT_BIG(*), @c = CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM dbo.' + QUOTENAME(@table) + N' WITH (HOLDLOCK)';
        EXEC sp_executesql @sql, N'@n bigint OUTPUT, @c int OUTPUT', @n OUTPUT, @c OUTPUT;
        INSERT @after VALUES (@table, @n, @c);
        FETCH NEXT FROM t2 INTO @table;
    END;
    CLOSE t2; DEALLOCATE t2;

    IF EXISTS (SELECT name, n, c FROM @before EXCEPT SELECT name, n, c FROM @after)
        OR EXISTS (SELECT name, n, c FROM @after EXCEPT SELECT name, n, c FROM @before)
        THROW 51009, 'Protected table modified unexpectedly.', 1;

    IF EXISTS (SELECT 1 FROM content_chapters c LEFT JOIN curriculum_editions e ON e.Id = c.CurriculumEditionId WHERE c.CurriculumEditionId IS NOT NULL AND e.Id IS NULL)
        THROW 51010, 'Orphan chapter edition reference detected.', 1;

    COMMIT;
    SELECT name, n, c FROM @after ORDER BY name;
    PRINT 'Metadata apply transaction committed.';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    THROW;
END CATCH;
