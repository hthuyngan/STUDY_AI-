-- REHEARSAL ONLY: this script deliberately rejects StudyAIDb.
-- Run against an isolated StudyAIDb_Clean_<32 hex> restored from a verified backup.
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
DECLARE @db sysname = DB_NAME();
IF LEN(@db) <> 48 OR LEFT(@db,16) <> 'StudyAIDb_Clean_' OR TRY_CONVERT(binary(16), '0x' + SUBSTRING(@db,17,32), 1) IS NULL
    THROW 51000, 'Only an isolated StudyAIDb_Clean_<GUID> is permitted.', 1;
DECLARE @curriculum nvarchar(32) = 'cur_math12_gdpt2018', @edition nvarchar(32) = 'ced_math12_gdpt2018';
DECLARE @before TABLE (name sysname PRIMARY KEY, n bigint, c int);
DECLARE @after TABLE (name sysname PRIMARY KEY, n bigint, c int);
DECLARE @table sysname, @sql nvarchar(max), @n bigint, @c int;
DECLARE @tables TABLE (name sysname PRIMARY KEY);
INSERT @tables VALUES ('content_lessons'),('content_questions'),('content_assessments'),('content_topics'),('lesson_progress'),('user_section_bookmarks'),('assessment_attempts'),('assessment_responses'),('learning_events'),('classrooms'),('classroom_students'),('teacher_courses'),('assignments'),('assignment_submissions'),('users'),('wallets'),('wallet_transactions');
BEGIN TRY
 BEGIN TRANSACTION;
 IF NOT EXISTS (SELECT 1 FROM grade_levels WITH (UPDLOCK,HOLDLOCK) WHERE Id='grd_12' AND Code='12' AND Status='published') OR NOT EXISTS (SELECT 1 FROM catalog_subjects WITH (UPDLOCK,HOLDLOCK) WHERE Id='sub_math12' AND Code='MATH12' AND Status='published') THROW 51001, 'Unexpected grade or subject metadata.', 1;
 IF (SELECT COUNT(*) FROM content_chapters WITH (UPDLOCK,HOLDLOCK) WHERE Id IN ('chp_math12_c1','chp_math12_c2','chp_math12_c3','chp_math12_c4','chp_math12_c5','chp_math12_c6') AND SubjectId='sub_math12' AND Status='published') <> 6 THROW 51002, 'Unexpected chapters.', 1;
 IF EXISTS (SELECT 1 FROM curricula WHERE GradeLevelId='grd_12' AND SubjectId='sub_math12' AND Status <> 'archived' AND Id<>@curriculum) THROW 51003, 'Conflicting curriculum.', 1;
 IF EXISTS (SELECT 1 FROM curricula WHERE Code='MATH12_GDPT2018' AND Id<>@curriculum) OR EXISTS (SELECT 1 FROM curriculum_editions WHERE Code='MATH12_GDPT2018' AND Id<>@edition) THROW 51004, 'Conflicting code.', 1;
 DECLARE t CURSOR LOCAL FAST_FORWARD FOR SELECT name FROM @tables;
 OPEN t; FETCH NEXT FROM t INTO @table;
 WHILE @@FETCH_STATUS=0 BEGIN
  SET @sql=N'SELECT @n=COUNT_BIG(*), @c=CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM dbo.'+QUOTENAME(@table)+N' WITH (HOLDLOCK)';
  EXEC sp_executesql @sql,N'@n bigint OUTPUT,@c int OUTPUT',@n OUTPUT,@c OUTPUT;
  INSERT @before VALUES (@table,@n,@c); FETCH NEXT FROM t INTO @table;
 END; CLOSE t; DEALLOCATE t;
 IF EXISTS (SELECT 1 FROM curricula WHERE Id=@curriculum) OR EXISTS (SELECT 1 FROM curriculum_editions WHERE Id=@edition)
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM curricula WHERE Id=@curriculum AND Code='MATH12_GDPT2018' AND GradeLevelId='grd_12' AND SubjectId='sub_math12' AND Framework=N'GDPT 2018' AND Status='published') OR NOT EXISTS (SELECT 1 FROM curriculum_editions WHERE Id=@edition AND Code='MATH12_GDPT2018' AND CurriculumId=@curriculum AND Status='published' AND TextbookSeriesId IS NULL) OR (SELECT COUNT(*) FROM content_chapters WHERE Id IN ('chp_math12_c1','chp_math12_c2','chp_math12_c3','chp_math12_c4','chp_math12_c5','chp_math12_c6') AND CurriculumEditionId=@edition)<>6 THROW 51005, 'Partial or inconsistent prior execution.', 1;
  PRINT 'Already normalized; no changes.';
 END
 ELSE
 BEGIN
  IF (SELECT COUNT(*) FROM content_chapters WHERE Id IN ('chp_math12_c1','chp_math12_c2','chp_math12_c3','chp_math12_c4','chp_math12_c5','chp_math12_c6') AND CurriculumEditionId='ced_5ca599bdf62544ad')<>6 THROW 51006, 'Old chapter links do not match baseline.', 1;
  INSERT curricula (Id,Code,GradeLevelId,SubjectId,Name,Framework,Status,CreatedAt,UpdatedAt) VALUES (@curriculum,'MATH12_GDPT2018','grd_12','sub_math12',N'Toán 12',N'GDPT 2018','draft',SYSDATETIMEOFFSET(),SYSDATETIMEOFFSET());
  UPDATE curricula SET Status='published',UpdatedAt=SYSDATETIMEOFFSET() WHERE Id=@curriculum AND Status='draft';
  INSERT curriculum_editions (Id,Code,CurriculumId,EditionName,Status,CreatedAt,UpdatedAt) VALUES (@edition,'MATH12_GDPT2018',@curriculum,N'Chương trình GDPT 2018','draft',SYSDATETIMEOFFSET(),SYSDATETIMEOFFSET());
  UPDATE curriculum_editions SET Status='published',UpdatedAt=SYSDATETIMEOFFSET() WHERE Id=@edition AND Status='draft' AND EXISTS (SELECT 1 FROM curricula WHERE Id=@curriculum AND Status='published');
  IF NOT EXISTS (SELECT 1 FROM curriculum_editions WHERE Id=@edition AND Status='published') THROW 51007, 'Target publication failed.', 1;
  UPDATE content_chapters SET CurriculumEditionId=@edition WHERE Id IN ('chp_math12_c1','chp_math12_c2','chp_math12_c3','chp_math12_c4','chp_math12_c5','chp_math12_c6') AND SubjectId='sub_math12' AND CurriculumEditionId='ced_5ca599bdf62544ad';
  IF @@ROWCOUNT<>6 THROW 51008, 'Chapter update count differs from six.', 1;
 END;
 DECLARE t2 CURSOR LOCAL FAST_FORWARD FOR SELECT name FROM @tables;
 OPEN t2; FETCH NEXT FROM t2 INTO @table;
 WHILE @@FETCH_STATUS=0 BEGIN
  SET @sql=N'SELECT @n=COUNT_BIG(*), @c=CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM dbo.'+QUOTENAME(@table)+N' WITH (HOLDLOCK)';
  EXEC sp_executesql @sql,N'@n bigint OUTPUT,@c int OUTPUT',@n OUTPUT,@c OUTPUT;
  INSERT @after VALUES (@table,@n,@c); FETCH NEXT FROM t2 INTO @table;
 END; CLOSE t2; DEALLOCATE t2;
 IF EXISTS (SELECT name,n,c FROM @before EXCEPT SELECT name,n,c FROM @after) OR EXISTS (SELECT name,n,c FROM @after EXCEPT SELECT name,n,c FROM @before) THROW 51009, 'Protected table changed.', 1;
 IF EXISTS (SELECT 1 FROM content_chapters c LEFT JOIN curriculum_editions e ON e.Id=c.CurriculumEditionId WHERE c.CurriculumEditionId IS NOT NULL AND e.Id IS NULL) THROW 51010, 'Orphan chapter edition.', 1;
 COMMIT;
 SELECT name,n,c FROM @after ORDER BY name;
 PRINT 'Rehearsal transaction committed.';
END TRY
BEGIN CATCH
 IF @@TRANCOUNT>0 ROLLBACK;
 THROW;
END CATCH;
