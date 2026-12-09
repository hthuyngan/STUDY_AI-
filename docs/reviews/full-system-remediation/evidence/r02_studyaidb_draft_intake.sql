-- R02 Official Draft Content Intake Script (6 new draft questions + 5 replacement draft assessments)
-- Allowlisted targets: StudyAIDb or StudyAIDb_Clean_<32 hex>
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;

DECLARE @db sysname = DB_NAME();
DECLARE @isClean bit = CASE WHEN LEN(@db) = 48 AND LEFT(@db, 16) = 'StudyAIDb_Clean_' AND TRY_CONVERT(binary(16), '0x' + SUBSTRING(@db, 17, 32), 1) IS NOT NULL THEN 1 ELSE 0 END;
IF @db <> 'StudyAIDb' AND @isClean = 0 THROW 52000, 'Target database not in allowlist.', 1;

DECLARE @before TABLE (name sysname PRIMARY KEY, n bigint, c int);
DECLARE @after TABLE (name sysname PRIMARY KEY, n bigint, c int);
DECLARE @table sysname, @sql nvarchar(max), @n bigint, @c int;
DECLARE @tables TABLE (name sysname PRIMARY KEY);
INSERT @tables VALUES ('wallets'),('wallet_transactions'),('assessment_attempts'),('assessment_responses'),('lesson_progress'),('user_section_bookmarks'),('users');

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @authorId nvarchar(128) = 'usr_content_1e88ba27ab124caa9bd6c1fcdba4c99a';
    IF NOT EXISTS (SELECT 1 FROM users WITH (UPDLOCK, HOLDLOCK) WHERE Id = @authorId AND Role = 'content' AND Status = 'active')
        THROW 52001, 'Active content author usr_content_1e88ba27ab124caa9bd6c1fcdba4c99a not found.', 1;

    DECLARE t CURSOR LOCAL FAST_FORWARD FOR SELECT name FROM @tables;
    OPEN t; FETCH NEXT FROM t INTO @table;
    WHILE @@FETCH_STATUS = 0 BEGIN
        SET @sql = N'SELECT @n = COUNT_BIG(*), @c = CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM dbo.' + QUOTENAME(@table) + N' WITH (HOLDLOCK)';
        EXEC sp_executesql @sql, N'@n bigint OUTPUT, @c int OUTPUT', @n OUTPUT, @c OUTPUT;
        INSERT @before VALUES (@table, @n, @c);
        FETCH NEXT FROM t INTO @table;
    END; CLOSE t; DEALLOCATE t;

    DECLARE @now datetimeoffset = SYSDATETIMEOFFSET();
    DECLARE @qInserted int = 0, @aInserted int = 0;

    -- Question R02_DRAFT_C1_B3_001 -> les_math12_c1_b3
    IF NOT EXISTS (SELECT 1 FROM content_lessons WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'les_math12_c1_b3' AND ChapterId = N'chp_math12_c1' AND Status = 'published')
        THROW 52002, 'Invalid lesson/chapter mapping for R02_DRAFT_C1_B3_001.', 1;
    IF NOT EXISTS (SELECT 1 FROM content_questions WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'qst_r02_draft_c1_b3_001' OR Code = N'R02_DRAFT_C1_B3_001' OR QuestionKey = N'qkey_534d481de615459a9e5a625d85722f4a')
    BEGIN
        INSERT content_questions (Id, Code, LessonId, SubjectId, ChapterId, Grade, Topic, Difficulty, Type, Status, Prompt, OptionsJson, CorrectAnswer, Explanation, OrderIndex, AuthorId, CopyrightProofRef, CopyrightStatus, IsDeleted, SourceBatchId, SourceType, Version, ContentFingerprint, QuestionKey, CreatedAt, UpdatedAt)
        VALUES (N'qst_r02_draft_c1_b3_001', N'R02_DRAFT_C1_B3_001', N'les_math12_c1_b3', 'sub_math12', N'chp_math12_c1', '12', N'Tìm giá trị lớn nhất và nhỏ nhất trên đoạn', N'easy', N'multiple-choice', 'draft', N'Giá trị lớn nhất của hàm số ' + NCHAR(36) + N'f(x)=x^2-4x+1' + NCHAR(36) + N' trên đoạn ' + NCHAR(36) + N'[0;3]' + NCHAR(36) + N' bằng bao nhiêu?', N'["' + NCHAR(36) + N'1' + NCHAR(36) + N'", "' + NCHAR(36) + N'-3' + NCHAR(36) + N'", "' + NCHAR(36) + N'-2' + NCHAR(36) + N'", "' + NCHAR(36) + N'3' + NCHAR(36) + N'"]', N'' + NCHAR(36) + N'1' + NCHAR(36) + N'', N'Ta có ' + NCHAR(36) + N'f''(x)=2x-4' + NCHAR(36) + N', nên điểm tới hạn trong đoạn là ' + NCHAR(36) + N'x=2' + NCHAR(36) + N'. Tính tại hai đầu mút và điểm tới hạn: ' + NCHAR(36) + N'f(0)=1' + NCHAR(36) + N', ' + NCHAR(36) + N'f(2)=-3' + NCHAR(36) + N', ' + NCHAR(36) + N'f(3)=-2' + NCHAR(36) + N'. Vì vậy giá trị lớn nhất là ' + NCHAR(36) + N'1' + NCHAR(36) + N'.', 0, @authorId, N'Khái niệm và phương pháp của Bài 3 trong học liệu Toán 12 hiện có; bài toán và số liệu được biên soạn mới.', 'verified_original', 0, N'r02-math12-new-drafts-2026-12-09', 'in_house_authored', 1, N'2716f04504397dc9f220517d36cdff30dc5faa26ac2c8558e62e2ace99df2c48', N'qkey_534d481de615459a9e5a625d85722f4a', @now, @now);
        INSERT staff_audit_logs (Id, ActorUserId, Action, TargetType, TargetId, Payload, CreatedAt) VALUES ('sal_' + REPLACE(CONVERT(nvarchar(36), NEWID()), '-', ''), @authorId, 'question_created', 'ContentQuestion', N'qst_r02_draft_c1_b3_001', N'{"code": "R02_DRAFT_C1_B3_001", "status": "draft", "lessonId": "les_math12_c1_b3"}', @now);
        SET @qInserted = @qInserted + 1;
    END;

    -- Question R02_DRAFT_C1_B4_001 -> les_math12_c1_b4
    IF NOT EXISTS (SELECT 1 FROM content_lessons WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'les_math12_c1_b4' AND ChapterId = N'chp_math12_c1' AND Status = 'published')
        THROW 52002, 'Invalid lesson/chapter mapping for R02_DRAFT_C1_B4_001.', 1;
    IF NOT EXISTS (SELECT 1 FROM content_questions WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'qst_r02_draft_c1_b4_001' OR Code = N'R02_DRAFT_C1_B4_001' OR QuestionKey = N'qkey_ac36ad00c6374a07b52f1224dd5e3b5c')
    BEGIN
        INSERT content_questions (Id, Code, LessonId, SubjectId, ChapterId, Grade, Topic, Difficulty, Type, Status, Prompt, OptionsJson, CorrectAnswer, Explanation, OrderIndex, AuthorId, CopyrightProofRef, CopyrightStatus, IsDeleted, SourceBatchId, SourceType, Version, ContentFingerprint, QuestionKey, CreatedAt, UpdatedAt)
        VALUES (N'qst_r02_draft_c1_b4_001', N'R02_DRAFT_C1_B4_001', N'les_math12_c1_b4', 'sub_math12', N'chp_math12_c1', '12', N'Tiệm cận đứng và tiệm cận xiên', N'medium', N'multiple-choice', 'draft', N'Đồ thị hàm số ' + NCHAR(36) + N'y=\frac{x^2+1}{x-1}' + NCHAR(36) + N' có tiệm cận đứng và tiệm cận xiên nào?', N'["' + NCHAR(36) + N'x=-1' + NCHAR(36) + N' và ' + NCHAR(36) + N'y=x-1' + NCHAR(36) + N'", "' + NCHAR(36) + N'x=1' + NCHAR(36) + N' và ' + NCHAR(36) + N'y=x+1' + NCHAR(36) + N'", "' + NCHAR(36) + N'x=1' + NCHAR(36) + N' và ' + NCHAR(36) + N'y=x-1' + NCHAR(36) + N'", "' + NCHAR(36) + N'x=-1' + NCHAR(36) + N' và ' + NCHAR(36) + N'y=x+1' + NCHAR(36) + N'"]', N'' + NCHAR(36) + N'x=1' + NCHAR(36) + N' và ' + NCHAR(36) + N'y=x+1' + NCHAR(36) + N'', N'Chia đa thức được ' + NCHAR(36) + N'\frac{x^2+1}{x-1}=x+1+\frac{2}{x-1}' + NCHAR(36) + N'. Do đó mẫu bằng 0 tại ' + NCHAR(36) + N'x=1' + NCHAR(36) + N' với tử khác 0 nên có tiệm cận đứng ' + NCHAR(36) + N'x=1' + NCHAR(36) + N'; phần dư tiến về 0 khi ' + NCHAR(36) + N'x\to\pm\infty' + NCHAR(36) + N', nên tiệm cận xiên là ' + NCHAR(36) + N'y=x+1' + NCHAR(36) + N'.', 0, @authorId, N'Khái niệm tiệm cận trong Bài 4 của học liệu Toán 12 hiện có; biểu thức được biên soạn mới.', 'verified_original', 0, N'r02-math12-new-drafts-2026-12-09', 'in_house_authored', 1, N'234c9c73432d124ce7e8c3733745d2939c5a45198e2d0ee168c7ac31915cc6fc', N'qkey_ac36ad00c6374a07b52f1224dd5e3b5c', @now, @now);
        INSERT staff_audit_logs (Id, ActorUserId, Action, TargetType, TargetId, Payload, CreatedAt) VALUES ('sal_' + REPLACE(CONVERT(nvarchar(36), NEWID()), '-', ''), @authorId, 'question_created', 'ContentQuestion', N'qst_r02_draft_c1_b4_001', N'{"code": "R02_DRAFT_C1_B4_001", "status": "draft", "lessonId": "les_math12_c1_b4"}', @now);
        SET @qInserted = @qInserted + 1;
    END;

    -- Question R02_DRAFT_C1_B5_001 -> les_math12_c1_b5
    IF NOT EXISTS (SELECT 1 FROM content_lessons WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'les_math12_c1_b5' AND ChapterId = N'chp_math12_c1' AND Status = 'published')
        THROW 52002, 'Invalid lesson/chapter mapping for R02_DRAFT_C1_B5_001.', 1;
    IF NOT EXISTS (SELECT 1 FROM content_questions WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'qst_r02_draft_c1_b5_001' OR Code = N'R02_DRAFT_C1_B5_001' OR QuestionKey = N'qkey_9612080ab6f241ed99cbb2489d75f9cb')
    BEGIN
        INSERT content_questions (Id, Code, LessonId, SubjectId, ChapterId, Grade, Topic, Difficulty, Type, Status, Prompt, OptionsJson, CorrectAnswer, Explanation, OrderIndex, AuthorId, CopyrightProofRef, CopyrightStatus, IsDeleted, SourceBatchId, SourceType, Version, ContentFingerprint, QuestionKey, CreatedAt, UpdatedAt)
        VALUES (N'qst_r02_draft_c1_b5_001', N'R02_DRAFT_C1_B5_001', N'les_math12_c1_b5', 'sub_math12', N'chp_math12_c1', '12', N'Tính đơn điệu của hàm đa thức', N'medium', N'multiple-choice', 'draft', N'Hàm số ' + NCHAR(36) + N'f(x)=x^3-3x' + NCHAR(36) + N' đồng biến trên những khoảng nào?', N'["' + NCHAR(36) + N'(-∞;1)' + NCHAR(36) + N'", "' + NCHAR(36) + N'(-1;1)' + NCHAR(36) + N'", "' + NCHAR(36) + N'(-∞;-1)' + NCHAR(36) + N' và ' + NCHAR(36) + N'(1;+∞)' + NCHAR(36) + N'", "' + NCHAR(36) + N'(-1;+∞)' + NCHAR(36) + N'"]', N'' + NCHAR(36) + N'(-∞;-1)' + NCHAR(36) + N' và ' + NCHAR(36) + N'(1;+∞)' + NCHAR(36) + N'', N'' + NCHAR(36) + N'f''(x)=3x^2-3=3(x-1)(x+1)' + NCHAR(36) + N'. Đạo hàm dương khi ' + NCHAR(36) + N'x<-1' + NCHAR(36) + N' hoặc ' + NCHAR(36) + N'x>1' + NCHAR(36) + N', và âm khi ' + NCHAR(36) + N'-1<x<1' + NCHAR(36) + N'. Vậy hàm số đồng biến trên ' + NCHAR(36) + N'(-∞;-1)' + NCHAR(36) + N' và ' + NCHAR(36) + N'(1;+∞)' + NCHAR(36) + N'.', 0, @authorId, N'Quy trình khảo sát đạo hàm trong Bài 5 của học liệu Toán 12 hiện có; hàm số và phương án được biên soạn mới.', 'verified_original', 0, N'r02-math12-new-drafts-2026-12-09', 'in_house_authored', 1, N'4aa3668326e260e9a7685a739c9558afc2dac736cd1f50b939a15ca29053bf5e', N'qkey_9612080ab6f241ed99cbb2489d75f9cb', @now, @now);
        INSERT staff_audit_logs (Id, ActorUserId, Action, TargetType, TargetId, Payload, CreatedAt) VALUES ('sal_' + REPLACE(CONVERT(nvarchar(36), NEWID()), '-', ''), @authorId, 'question_created', 'ContentQuestion', N'qst_r02_draft_c1_b5_001', N'{"code": "R02_DRAFT_C1_B5_001", "status": "draft", "lessonId": "les_math12_c1_b5"}', @now);
        SET @qInserted = @qInserted + 1;
    END;

    -- Question R02_DRAFT_C5_B2_001 -> les_math12_c5_b2
    IF NOT EXISTS (SELECT 1 FROM content_lessons WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'les_math12_c5_b2' AND ChapterId = N'chp_math12_c5' AND Status = 'published')
        THROW 52002, 'Invalid lesson/chapter mapping for R02_DRAFT_C5_B2_001.', 1;
    IF NOT EXISTS (SELECT 1 FROM content_questions WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'qst_r02_draft_c5_b2_001' OR Code = N'R02_DRAFT_C5_B2_001' OR QuestionKey = N'qkey_1ceca03e70b24973af1841981f458cd7')
    BEGIN
        INSERT content_questions (Id, Code, LessonId, SubjectId, ChapterId, Grade, Topic, Difficulty, Type, Status, Prompt, OptionsJson, CorrectAnswer, Explanation, OrderIndex, AuthorId, CopyrightProofRef, CopyrightStatus, IsDeleted, SourceBatchId, SourceType, Version, ContentFingerprint, QuestionKey, CreatedAt, UpdatedAt)
        VALUES (N'qst_r02_draft_c5_b2_001', N'R02_DRAFT_C5_B2_001', N'les_math12_c5_b2', 'sub_math12', N'chp_math12_c5', '12', N'Phương trình tham số của đường thẳng', N'easy', N'multiple-choice', 'draft', N'Đường thẳng đi qua ' + NCHAR(36) + N'A(1;-2;0)' + NCHAR(36) + N' và có vectơ chỉ phương ' + NCHAR(36) + N'\vec u=(2;1;-3)' + NCHAR(36) + N' có phương trình tham số nào?', N'["' + NCHAR(36) + N'x=2+ t,\\ y=1-2t,\\ z=-3t' + NCHAR(36) + N'", "' + NCHAR(36) + N'x=1+t,\\ y=-2+2t,\\ z=-3t' + NCHAR(36) + N'", "' + NCHAR(36) + N'x=1+2t,\\ y=-2-t,\\ z=3t' + NCHAR(36) + N'", "' + NCHAR(36) + N'x=1+2t,\\ y=-2+t,\\ z=-3t' + NCHAR(36) + N'"]', N'' + NCHAR(36) + N'x=1+2t,\ y=-2+t,\ z=-3t' + NCHAR(36) + N'', N'Phương trình tham số có dạng ' + NCHAR(36) + N'x=x_A+2t,\ y=y_A+t,\ z=z_A-3t' + NCHAR(36) + N'. Thay tọa độ ' + NCHAR(36) + N'A(1;-2;0)' + NCHAR(36) + N' thu được ' + NCHAR(36) + N'x=1+2t,\ y=-2+t,\ z=-3t' + NCHAR(36) + N', với ' + NCHAR(36) + N't\in\mathbb R' + NCHAR(36) + N'.', 0, @authorId, N'Định nghĩa vectơ chỉ phương và phương trình tham số trong Bài 15 của học liệu Toán 12 hiện có; dữ liệu được biên soạn mới.', 'verified_original', 0, N'r02-math12-new-drafts-2026-12-09', 'in_house_authored', 1, N'fb093946910fb34db85981da4083b7ba0d51bfe1599c3e0240a406fc987964ba', N'qkey_1ceca03e70b24973af1841981f458cd7', @now, @now);
        INSERT staff_audit_logs (Id, ActorUserId, Action, TargetType, TargetId, Payload, CreatedAt) VALUES ('sal_' + REPLACE(CONVERT(nvarchar(36), NEWID()), '-', ''), @authorId, 'question_created', 'ContentQuestion', N'qst_r02_draft_c5_b2_001', N'{"code": "R02_DRAFT_C5_B2_001", "status": "draft", "lessonId": "les_math12_c5_b2"}', @now);
        SET @qInserted = @qInserted + 1;
    END;

    -- Question R02_DRAFT_C5_B3_001 -> les_math12_c5_b3
    IF NOT EXISTS (SELECT 1 FROM content_lessons WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'les_math12_c5_b3' AND ChapterId = N'chp_math12_c5' AND Status = 'published')
        THROW 52002, 'Invalid lesson/chapter mapping for R02_DRAFT_C5_B3_001.', 1;
    IF NOT EXISTS (SELECT 1 FROM content_questions WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'qst_r02_draft_c5_b3_001' OR Code = N'R02_DRAFT_C5_B3_001' OR QuestionKey = N'qkey_5106f91737274984936e868924b13058')
    BEGIN
        INSERT content_questions (Id, Code, LessonId, SubjectId, ChapterId, Grade, Topic, Difficulty, Type, Status, Prompt, OptionsJson, CorrectAnswer, Explanation, OrderIndex, AuthorId, CopyrightProofRef, CopyrightStatus, IsDeleted, SourceBatchId, SourceType, Version, ContentFingerprint, QuestionKey, CreatedAt, UpdatedAt)
        VALUES (N'qst_r02_draft_c5_b3_001', N'R02_DRAFT_C5_B3_001', N'les_math12_c5_b3', 'sub_math12', N'chp_math12_c5', '12', N'Góc giữa đường thẳng và mặt phẳng', N'medium', N'multiple-choice', 'draft', N'Đường thẳng có vectơ chỉ phương ' + NCHAR(36) + N'\vec u=(1;2;2)' + NCHAR(36) + N' và mặt phẳng có vectơ pháp tuyến ' + NCHAR(36) + N'\vec n=(2;-1;2)' + NCHAR(36) + N'. Sin của góc nhọn giữa đường thẳng và mặt phẳng bằng bao nhiêu?', N'["' + NCHAR(36) + N'\\frac{1}{3}' + NCHAR(36) + N'", "' + NCHAR(36) + N'\\frac{4}{9}' + NCHAR(36) + N'", "' + NCHAR(36) + N'\\frac{2}{3}' + NCHAR(36) + N'", "' + NCHAR(36) + N'\\frac{8}{9}' + NCHAR(36) + N'"]', N'' + NCHAR(36) + N'\frac{4}{9}' + NCHAR(36) + N'', N'Ta có ' + NCHAR(36) + N'\vec u\cdot\vec n=1\cdot2+2\cdot(-1)+2\cdot2=4' + NCHAR(36) + N', ' + NCHAR(36) + N'|\vec u|=3' + NCHAR(36) + N', ' + NCHAR(36) + N'|\vec n|=3' + NCHAR(36) + N'. Công thức góc giữa đường thẳng và mặt phẳng cho ' + NCHAR(36) + N'\sin\varphi=\frac{|\vec u\cdot\vec n|}{|\vec u||\vec n|}=\frac{4}{9}' + NCHAR(36) + N'.', 0, @authorId, N'Công thức góc đường thẳng-mặt phẳng trong Bài 16 của học liệu Toán 12 hiện có; vectơ được biên soạn mới.', 'verified_original', 0, N'r02-math12-new-drafts-2026-12-09', 'in_house_authored', 1, N'5ea0ccb16049a3bd218adc99f08b4c4c13f93b4f1bbb51c83bd46f4f7099ffbf', N'qkey_5106f91737274984936e868924b13058', @now, @now);
        INSERT staff_audit_logs (Id, ActorUserId, Action, TargetType, TargetId, Payload, CreatedAt) VALUES ('sal_' + REPLACE(CONVERT(nvarchar(36), NEWID()), '-', ''), @authorId, 'question_created', 'ContentQuestion', N'qst_r02_draft_c5_b3_001', N'{"code": "R02_DRAFT_C5_B3_001", "status": "draft", "lessonId": "les_math12_c5_b3"}', @now);
        SET @qInserted = @qInserted + 1;
    END;

    -- Question R02_DRAFT_C5_B4_001 -> les_math12_c5_b4
    IF NOT EXISTS (SELECT 1 FROM content_lessons WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'les_math12_c5_b4' AND ChapterId = N'chp_math12_c5' AND Status = 'published')
        THROW 52002, 'Invalid lesson/chapter mapping for R02_DRAFT_C5_B4_001.', 1;
    IF NOT EXISTS (SELECT 1 FROM content_questions WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'qst_r02_draft_c5_b4_001' OR Code = N'R02_DRAFT_C5_B4_001' OR QuestionKey = N'qkey_b8e23ea196a2424090719cfa5c9ce967')
    BEGIN
        INSERT content_questions (Id, Code, LessonId, SubjectId, ChapterId, Grade, Topic, Difficulty, Type, Status, Prompt, OptionsJson, CorrectAnswer, Explanation, OrderIndex, AuthorId, CopyrightProofRef, CopyrightStatus, IsDeleted, SourceBatchId, SourceType, Version, ContentFingerprint, QuestionKey, CreatedAt, UpdatedAt)
        VALUES (N'qst_r02_draft_c5_b4_001', N'R02_DRAFT_C5_B4_001', N'les_math12_c5_b4', 'sub_math12', N'chp_math12_c5', '12', N'Tâm và bán kính mặt cầu dạng tổng quát', N'easy', N'multiple-choice', 'draft', N'Mặt cầu ' + NCHAR(36) + N'x^2+y^2+z^2-4x+2y-6z-2=0' + NCHAR(36) + N' có tâm và bán kính nào?', N'["' + NCHAR(36) + N'I(2;-1;3), R=\\sqrt{14}' + NCHAR(36) + N'", "' + NCHAR(36) + N'I(-2;1;-3), R=4' + NCHAR(36) + N'", "' + NCHAR(36) + N'I(2;-1;3), R=4' + NCHAR(36) + N'", "' + NCHAR(36) + N'I(-2;1;-3), R=\\sqrt{14}' + NCHAR(36) + N'"]', N'' + NCHAR(36) + N'I(2;-1;3), R=4' + NCHAR(36) + N'', N'Hoàn thành bình phương: ' + NCHAR(36) + N'(x-2)^2+(y+1)^2+(z-3)^2=16' + NCHAR(36) + N'. Vậy tâm là ' + NCHAR(36) + N'I(2;-1;3)' + NCHAR(36) + N' và bán kính ' + NCHAR(36) + N'R=4' + NCHAR(36) + N'.', 0, @authorId, N'Dạng phương trình mặt cầu trong Bài 17 của học liệu Toán 12 hiện có; phương trình được biên soạn mới.', 'verified_original', 0, N'r02-math12-new-drafts-2026-12-09', 'in_house_authored', 1, N'01a89be0e89e6b131bb5ac6993acfed6050ae837d6195be8c653ce59519cb29f', N'qkey_b8e23ea196a2424090719cfa5c9ce967', @now, @now);
        INSERT staff_audit_logs (Id, ActorUserId, Action, TargetType, TargetId, Payload, CreatedAt) VALUES ('sal_' + REPLACE(CONVERT(nvarchar(36), NEWID()), '-', ''), @authorId, 'question_created', 'ContentQuestion', N'qst_r02_draft_c5_b4_001', N'{"code": "R02_DRAFT_C5_B4_001", "status": "draft", "lessonId": "les_math12_c5_b4"}', @now);
        SET @qInserted = @qInserted + 1;
    END;

    -- Replacement Assessment asm_r02_c1_b1 -> les_math12_c1_b1
    IF NOT EXISTS (SELECT 1 FROM content_lessons WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'les_math12_c1_b1' AND Status = 'published')
        THROW 52003, 'Invalid lesson for assessment asm_r02_c1_b1.', 1;
    IF NOT EXISTS (SELECT 1 FROM content_assessments WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'asm_r02_c1_b1' OR Title = N'[R02 Đề xuất] Kiểm tra Bài 1: Tính đơn điệu của hàm số')
    BEGIN
        INSERT content_assessments (Id, LessonId, Title, PassScore, DurationMinutes, Status, CreatedAt, UpdatedAt)
        VALUES (N'asm_r02_c1_b1', N'les_math12_c1_b1', N'[R02 Đề xuất] Kiểm tra Bài 1: Tính đơn điệu của hàm số', 60, 15, 'draft', @now, @now);
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c1_b1_01', N'asm_r02_c1_b1', q.Id, 1, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_m12_c1_exp_mc_01' AND q.LessonId = N'les_math12_c1_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_m12_c1_exp_mc_01 missing or not published in lesson les_math12_c1_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c1_b1_02', N'asm_r02_c1_b1', q.Id, 2, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c1_mc_003' AND q.LessonId = N'les_math12_c1_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c1_mc_003 missing or not published in lesson les_math12_c1_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c1_b1_03', N'asm_r02_c1_b1', q.Id, 3, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c1_mc_006' AND q.LessonId = N'les_math12_c1_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c1_mc_006 missing or not published in lesson les_math12_c1_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c1_b1_04', N'asm_r02_c1_b1', q.Id, 4, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c1_mc_009' AND q.LessonId = N'les_math12_c1_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c1_mc_009 missing or not published in lesson les_math12_c1_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c1_b1_05', N'asm_r02_c1_b1', q.Id, 5, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c1_mc_012' AND q.LessonId = N'les_math12_c1_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c1_mc_012 missing or not published in lesson les_math12_c1_b1.', 1;
        INSERT staff_audit_logs (Id, ActorUserId, Action, TargetType, TargetId, Payload, CreatedAt) VALUES ('sal_' + REPLACE(CONVERT(nvarchar(36), NEWID()), '-', ''), @authorId, 'assessment_created', 'ContentAssessment', N'asm_r02_c1_b1', N'{"title": "[R02 Đề xuất] Kiểm tra Bài 1: Tính đơn điệu của hàm số", "status": "draft", "lessonId": "les_math12_c1_b1", "questionCount": 5}', @now);
        SET @aInserted = @aInserted + 1;
    END;

    -- Replacement Assessment asm_r02_c2_b1 -> les_math12_c2_b1
    IF NOT EXISTS (SELECT 1 FROM content_lessons WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'les_math12_c2_b1' AND Status = 'published')
        THROW 52003, 'Invalid lesson for assessment asm_r02_c2_b1.', 1;
    IF NOT EXISTS (SELECT 1 FROM content_assessments WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'asm_r02_c2_b1' OR Title = N'[R02 Đề xuất] Kiểm tra Bài 6: Vectơ trong không gian')
    BEGIN
        INSERT content_assessments (Id, LessonId, Title, PassScore, DurationMinutes, Status, CreatedAt, UpdatedAt)
        VALUES (N'asm_r02_c2_b1', N'les_math12_c2_b1', N'[R02 Đề xuất] Kiểm tra Bài 6: Vectơ trong không gian', 60, 15, 'draft', @now, @now);
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c2_b1_01', N'asm_r02_c2_b1', q.Id, 1, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c2_mc_003' AND q.LessonId = N'les_math12_c2_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c2_mc_003 missing or not published in lesson les_math12_c2_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c2_b1_02', N'asm_r02_c2_b1', q.Id, 2, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c2_mc_006' AND q.LessonId = N'les_math12_c2_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c2_mc_006 missing or not published in lesson les_math12_c2_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c2_b1_03', N'asm_r02_c2_b1', q.Id, 3, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c2_mc_009' AND q.LessonId = N'les_math12_c2_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c2_mc_009 missing or not published in lesson les_math12_c2_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c2_b1_04', N'asm_r02_c2_b1', q.Id, 4, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c2_mc_012' AND q.LessonId = N'les_math12_c2_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c2_mc_012 missing or not published in lesson les_math12_c2_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c2_b1_05', N'asm_r02_c2_b1', q.Id, 5, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c2_mc_015' AND q.LessonId = N'les_math12_c2_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c2_mc_015 missing or not published in lesson les_math12_c2_b1.', 1;
        INSERT staff_audit_logs (Id, ActorUserId, Action, TargetType, TargetId, Payload, CreatedAt) VALUES ('sal_' + REPLACE(CONVERT(nvarchar(36), NEWID()), '-', ''), @authorId, 'assessment_created', 'ContentAssessment', N'asm_r02_c2_b1', N'{"title": "[R02 Đề xuất] Kiểm tra Bài 6: Vectơ trong không gian", "status": "draft", "lessonId": "les_math12_c2_b1", "questionCount": 5}', @now);
        SET @aInserted = @aInserted + 1;
    END;

    -- Replacement Assessment asm_r02_c4_b1 -> les_math12_c4_b1
    IF NOT EXISTS (SELECT 1 FROM content_lessons WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'les_math12_c4_b1' AND Status = 'published')
        THROW 52003, 'Invalid lesson for assessment asm_r02_c4_b1.', 1;
    IF NOT EXISTS (SELECT 1 FROM content_assessments WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'asm_r02_c4_b1' OR Title = N'[R02 Đề xuất] Kiểm tra Bài 11: Nguyên hàm')
    BEGIN
        INSERT content_assessments (Id, LessonId, Title, PassScore, DurationMinutes, Status, CreatedAt, UpdatedAt)
        VALUES (N'asm_r02_c4_b1', N'les_math12_c4_b1', N'[R02 Đề xuất] Kiểm tra Bài 11: Nguyên hàm', 60, 15, 'draft', @now, @now);
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c4_b1_01', N'asm_r02_c4_b1', q.Id, 1, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c4_mc_003' AND q.LessonId = N'les_math12_c4_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c4_mc_003 missing or not published in lesson les_math12_c4_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c4_b1_02', N'asm_r02_c4_b1', q.Id, 2, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c4_mc_006' AND q.LessonId = N'les_math12_c4_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c4_mc_006 missing or not published in lesson les_math12_c4_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c4_b1_03', N'asm_r02_c4_b1', q.Id, 3, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c4_mc_009' AND q.LessonId = N'les_math12_c4_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c4_mc_009 missing or not published in lesson les_math12_c4_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c4_b1_04', N'asm_r02_c4_b1', q.Id, 4, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c4_mc_012' AND q.LessonId = N'les_math12_c4_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c4_mc_012 missing or not published in lesson les_math12_c4_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c4_b1_05', N'asm_r02_c4_b1', q.Id, 5, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c4_mc_015' AND q.LessonId = N'les_math12_c4_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c4_mc_015 missing or not published in lesson les_math12_c4_b1.', 1;
        INSERT staff_audit_logs (Id, ActorUserId, Action, TargetType, TargetId, Payload, CreatedAt) VALUES ('sal_' + REPLACE(CONVERT(nvarchar(36), NEWID()), '-', ''), @authorId, 'assessment_created', 'ContentAssessment', N'asm_r02_c4_b1', N'{"title": "[R02 Đề xuất] Kiểm tra Bài 11: Nguyên hàm", "status": "draft", "lessonId": "les_math12_c4_b1", "questionCount": 5}', @now);
        SET @aInserted = @aInserted + 1;
    END;

    -- Replacement Assessment asm_r02_c5_b1 -> les_math12_c5_b1
    IF NOT EXISTS (SELECT 1 FROM content_lessons WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'les_math12_c5_b1' AND Status = 'published')
        THROW 52003, 'Invalid lesson for assessment asm_r02_c5_b1.', 1;
    IF NOT EXISTS (SELECT 1 FROM content_assessments WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'asm_r02_c5_b1' OR Title = N'[R02 Đề xuất] Kiểm tra Bài 14: Phương trình mặt phẳng')
    BEGIN
        INSERT content_assessments (Id, LessonId, Title, PassScore, DurationMinutes, Status, CreatedAt, UpdatedAt)
        VALUES (N'asm_r02_c5_b1', N'les_math12_c5_b1', N'[R02 Đề xuất] Kiểm tra Bài 14: Phương trình mặt phẳng', 60, 15, 'draft', @now, @now);
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c5_b1_01', N'asm_r02_c5_b1', q.Id, 1, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c5_sa_001' AND q.LessonId = N'les_math12_c5_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c5_sa_001 missing or not published in lesson les_math12_c5_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c5_b1_02', N'asm_r02_c5_b1', q.Id, 2, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c5_sa_002' AND q.LessonId = N'les_math12_c5_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c5_sa_002 missing or not published in lesson les_math12_c5_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c5_b1_03', N'asm_r02_c5_b1', q.Id, 3, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c5_sa_003' AND q.LessonId = N'les_math12_c5_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c5_sa_003 missing or not published in lesson les_math12_c5_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c5_b1_04', N'asm_r02_c5_b1', q.Id, 4, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c5_sa_004' AND q.LessonId = N'les_math12_c5_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c5_sa_004 missing or not published in lesson les_math12_c5_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c5_b1_05', N'asm_r02_c5_b1', q.Id, 5, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c5_sa_005' AND q.LessonId = N'les_math12_c5_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c5_sa_005 missing or not published in lesson les_math12_c5_b1.', 1;
        INSERT staff_audit_logs (Id, ActorUserId, Action, TargetType, TargetId, Payload, CreatedAt) VALUES ('sal_' + REPLACE(CONVERT(nvarchar(36), NEWID()), '-', ''), @authorId, 'assessment_created', 'ContentAssessment', N'asm_r02_c5_b1', N'{"title": "[R02 Đề xuất] Kiểm tra Bài 14: Phương trình mặt phẳng", "status": "draft", "lessonId": "les_math12_c5_b1", "questionCount": 5}', @now);
        SET @aInserted = @aInserted + 1;
    END;

    -- Replacement Assessment asm_r02_c6_b1 -> les_math12_c6_b1
    IF NOT EXISTS (SELECT 1 FROM content_lessons WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'les_math12_c6_b1' AND Status = 'published')
        THROW 52003, 'Invalid lesson for assessment asm_r02_c6_b1.', 1;
    IF NOT EXISTS (SELECT 1 FROM content_assessments WITH (UPDLOCK, HOLDLOCK) WHERE Id = N'asm_r02_c6_b1' OR Title = N'[R02 Đề xuất] Kiểm tra Bài 18: Xác suất có điều kiện')
    BEGIN
        INSERT content_assessments (Id, LessonId, Title, PassScore, DurationMinutes, Status, CreatedAt, UpdatedAt)
        VALUES (N'asm_r02_c6_b1', N'les_math12_c6_b1', N'[R02 Đề xuất] Kiểm tra Bài 18: Xác suất có điều kiện', 60, 15, 'draft', @now, @now);
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c6_b1_01', N'asm_r02_c6_b1', q.Id, 1, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c6_mc_002' AND q.LessonId = N'les_math12_c6_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c6_mc_002 missing or not published in lesson les_math12_c6_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c6_b1_02', N'asm_r02_c6_b1', q.Id, 2, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c6_mc_004' AND q.LessonId = N'les_math12_c6_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c6_mc_004 missing or not published in lesson les_math12_c6_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c6_b1_03', N'asm_r02_c6_b1', q.Id, 3, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c6_mc_006' AND q.LessonId = N'les_math12_c6_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c6_mc_006 missing or not published in lesson les_math12_c6_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c6_b1_04', N'asm_r02_c6_b1', q.Id, 4, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c6_mc_008' AND q.LessonId = N'les_math12_c6_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c6_mc_008 missing or not published in lesson les_math12_c6_b1.', 1;
        INSERT assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, PinnedQuestionType, PinnedOptionsJson, PinnedCorrectAnswer, Points, CreatedAt)
        SELECT N'aq_r02_c6_b1_05', N'asm_r02_c6_b1', q.Id, 5, q.Version, q.ContentFingerprint, q.Type, q.OptionsJson, q.CorrectAnswer, 20, @now
        FROM content_questions q WHERE q.Id = N'q_v12_c6_mc_010' AND q.LessonId = N'les_math12_c6_b1' AND q.Status = 'published' AND q.IsDeleted = 0;
        IF @@ROWCOUNT <> 1 THROW 52004, 'Candidate question q_v12_c6_mc_010 missing or not published in lesson les_math12_c6_b1.', 1;
        INSERT staff_audit_logs (Id, ActorUserId, Action, TargetType, TargetId, Payload, CreatedAt) VALUES ('sal_' + REPLACE(CONVERT(nvarchar(36), NEWID()), '-', ''), @authorId, 'assessment_created', 'ContentAssessment', N'asm_r02_c6_b1', N'{"title": "[R02 Đề xuất] Kiểm tra Bài 18: Xác suất có điều kiện", "status": "draft", "lessonId": "les_math12_c6_b1", "questionCount": 5}', @now);
        SET @aInserted = @aInserted + 1;
    END;

    DECLARE t2 CURSOR LOCAL FAST_FORWARD FOR SELECT name FROM @tables;
    OPEN t2; FETCH NEXT FROM t2 INTO @table;
    WHILE @@FETCH_STATUS = 0 BEGIN
        SET @sql = N'SELECT @n = COUNT_BIG(*), @c = CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM dbo.' + QUOTENAME(@table) + N' WITH (HOLDLOCK)';
        EXEC sp_executesql @sql, N'@n bigint OUTPUT, @c int OUTPUT', @n OUTPUT, @c OUTPUT;
        INSERT @after VALUES (@table, @n, @c);
        FETCH NEXT FROM t2 INTO @table;
    END; CLOSE t2; DEALLOCATE t2;

    IF EXISTS (SELECT name, n, c FROM @before EXCEPT SELECT name, n, c FROM @after) OR EXISTS (SELECT name, n, c FROM @after EXCEPT SELECT name, n, c FROM @before)
        THROW 52009, 'Protected table modified unexpectedly.', 1;

    COMMIT;
    SELECT @qInserted AS QuestionsInserted, @aInserted AS AssessmentsInserted;
    PRINT 'R02 draft intake committed.';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    THROW;
END CATCH;