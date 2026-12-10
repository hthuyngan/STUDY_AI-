/* Read-only, aggregate-only checks for the documented findings. */
SET NOCOUNT ON;
SET LOCK_TIMEOUT 5000;
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

SELECT N'CATALOG' AS Section, g.Code AS GradeCode, s.Code AS SubjectCode,
       c.Code AS CurriculumCode, c.Framework, c.Status AS CurriculumStatus,
       e.Code AS EditionCode, e.Status AS EditionStatus,
       COUNT(DISTINCT ch.Id) AS Chapters, COUNT(DISTINCT t.Id) AS Topics,
       COUNT(DISTINCT l.Id) AS Lessons
FROM dbo.curricula c
LEFT JOIN dbo.grade_levels g ON g.Id=c.GradeLevelId
LEFT JOIN dbo.catalog_subjects s ON s.Id=c.SubjectId
LEFT JOIN dbo.curriculum_editions e ON e.CurriculumId=c.Id
LEFT JOIN dbo.content_chapters ch ON ch.CurriculumEditionId=e.Id
LEFT JOIN dbo.content_topics t ON t.ChapterId=ch.Id
LEFT JOIN dbo.content_lessons l ON l.TopicId=t.Id
GROUP BY g.Code,s.Code,c.Code,c.Framework,c.Status,e.Code,e.Status
ORDER BY g.Code,c.Code;

SELECT N'ASSESSMENT_DRAFT_LINKS' AS Section,
       COUNT(DISTINCT a.Id) AS PublishedAssessments,
       COUNT(DISTINCT CASE WHEN q.Status NOT IN (N'published',N'approved') THEN a.Id END) AS AffectedAssessments,
       SUM(CASE WHEN q.Status NOT IN (N'published',N'approved') THEN 1 ELSE 0 END) AS DraftLinks
FROM dbo.content_assessments a
JOIN dbo.assessment_questions aq ON aq.AssessmentId=a.Id
JOIN dbo.content_questions q ON q.Id=aq.QuestionId
WHERE a.Status=N'published';

SELECT N'ATTEMPT_SCORE_RANGE' AS Section, COUNT_BIG(*) AS InvalidRows
FROM dbo.assessment_attempts
WHERE ScoreRaw>ScoreMax AND CompletionStatus=N'completed' AND IsFinalized=1;

SELECT N'ATTEMPT_MISSING_COMPLETED_AT' AS Section, COUNT_BIG(*) AS Rows
FROM dbo.assessment_attempts
WHERE CompletionStatus=N'completed' AND CompletedAt IS NULL;

SELECT N'EXPIRED_UNREVOKED_SESSIONS' AS Section, COUNT_BIG(*) AS Rows
FROM dbo.refresh_sessions
WHERE ExpiresAt < SYSUTCDATETIME() AND RevokedAt IS NULL;

