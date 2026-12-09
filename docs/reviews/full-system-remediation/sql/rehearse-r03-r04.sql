SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME() NOT LIKE 'StudyAIDb_Clean_%' THROW 51000, 'Guard: remediation rehearsal is restricted to Clean clone databases.', 1;

DECLARE @scoreCandidates TABLE (Id nvarchar(64) PRIMARY KEY, ExpectedScoreMax float NOT NULL, ExpectedScoreRaw float NOT NULL, ExpectedRowVersion binary(8) NOT NULL);
INSERT INTO @scoreCandidates (Id, ExpectedScoreMax, ExpectedScoreRaw, ExpectedRowVersion)
SELECT a.Id, SUM(j.MaxPoints), SUM(j.PointsEarned), a.RowVersion
FROM assessment_attempts a
CROSS APPLY OPENJSON(CASE WHEN ISJSON(a.SuspendDataJson)=1 THEN JSON_QUERY(a.SuspendDataJson,'$.resultBreakdown') ELSE NULL END)
WITH (QuestionId nvarchar(128) '$.QuestionId', StudentAnswer nvarchar(max) '$.StudentAnswer', CorrectAnswer nvarchar(max) '$.CorrectAnswer', PointsEarned float '$.PointsEarned', MaxPoints float '$.MaxPoints') j
WHERE a.CompletionStatus='completed' AND a.ScoreRaw>a.ScoreMax
GROUP BY a.Id,a.ScoreRaw,a.ScoreMax,a.ScoreScaled,a.RowVersion
HAVING COUNT(*)>0
 AND COUNT(j.QuestionId)=COUNT(*) AND COUNT(j.StudentAnswer)=COUNT(*) AND COUNT(j.CorrectAnswer)=COUNT(*)
 AND COUNT(j.PointsEarned)=COUNT(*) AND COUNT(j.MaxPoints)=COUNT(*)
 AND ABS(SUM(j.PointsEarned)-a.ScoreRaw)<0.0001
 AND SUM(j.MaxPoints)>=a.ScoreRaw AND ABS(SUM(j.MaxPoints)-a.ScoreMax)>0.0001
 AND ABS(ROUND(SUM(j.PointsEarned)/SUM(j.MaxPoints)*10.0,1)-a.ScoreScaled)<0.0001;
DECLARE @timeCandidates TABLE (Id nvarchar(64) PRIMARY KEY, ExpectedCompletedAt datetimeoffset NOT NULL, ExpectedRowVersion binary(8) NOT NULL);
INSERT INTO @timeCandidates SELECT Id, FinalizedAt, RowVersion FROM assessment_attempts
WHERE CompletionStatus='completed' AND CompletedAt IS NULL AND FinalizedAt IS NOT NULL
 AND FinalizedAt=LastActivityAt AND IsFinalized=1 AND ScoreRaw IS NOT NULL;
IF (SELECT COUNT(*) FROM @scoreCandidates)<>15 THROW 51001, 'Score candidate count mismatch; expected exactly 15.', 1;
IF (SELECT COUNT(*) FROM @timeCandidates)<>9 THROW 51002, 'Timestamp candidate count mismatch; expected exactly 9.', 1;

BEGIN TRANSACTION;
INSERT INTO staff_audit_logs (Id,ActorUserId,Action,TargetType,TargetId,Payload,CreatedAt)
SELECT CONCAT('rm-r03-',REPLACE(CONVERT(varchar(36),NEWID()),'-','')), 'system-remediation', 'score-denominator-repair', 'AssessmentAttempt', c.Id,
 (SELECT a.ScoreRaw oldScoreRaw,a.ScoreMax oldScoreMax,a.ScoreScaled preservedScoreScaled,c.ExpectedScoreMax newScoreMax,c.ExpectedScoreRaw verifiedScoreRaw FOR JSON PATH,WITHOUT_ARRAY_WRAPPER), SYSUTCDATETIME()
FROM @scoreCandidates c JOIN assessment_attempts a ON a.Id=c.Id AND a.RowVersion=c.ExpectedRowVersion;
IF @@ROWCOUNT<>15 THROW 51003, 'Score audit row count mismatch/concurrent change.', 1;
INSERT INTO staff_audit_logs (Id,ActorUserId,Action,TargetType,TargetId,Payload,CreatedAt)
SELECT CONCAT('rm-r04-',REPLACE(CONVERT(varchar(36),NEWID()),'-','')), 'system-remediation', 'completion-time-repair', 'AssessmentAttempt', c.Id,
 (SELECT a.CompletedAt oldCompletedAt,c.ExpectedCompletedAt sourceFinalizedAt,c.ExpectedCompletedAt newCompletedAt FOR JSON PATH,WITHOUT_ARRAY_WRAPPER), SYSUTCDATETIME()
FROM @timeCandidates c JOIN assessment_attempts a ON a.Id=c.Id AND a.RowVersion=c.ExpectedRowVersion;
IF @@ROWCOUNT<>9 THROW 51004, 'Timestamp audit row count mismatch/concurrent change.', 1;
UPDATE a SET ScoreMax=c.ExpectedScoreMax FROM assessment_attempts a JOIN @scoreCandidates c ON c.Id=a.Id AND c.ExpectedRowVersion=a.RowVersion WHERE a.ScoreRaw=c.ExpectedScoreRaw AND a.ScoreMax<>c.ExpectedScoreMax;
IF @@ROWCOUNT<>15 THROW 51005, 'Score update count mismatch/concurrent change.', 1;
UPDATE a SET CompletedAt=c.ExpectedCompletedAt FROM assessment_attempts a JOIN @timeCandidates c ON c.Id=a.Id AND c.ExpectedRowVersion=a.RowVersion WHERE a.CompletedAt IS NULL AND a.FinalizedAt=c.ExpectedCompletedAt AND a.LastActivityAt=c.ExpectedCompletedAt AND a.IsFinalized=1;
IF @@ROWCOUNT<>9 THROW 51006, 'Timestamp update count mismatch/concurrent change.', 1;
IF EXISTS (SELECT 1 FROM @scoreCandidates c JOIN assessment_attempts a ON a.Id=c.Id WHERE a.ScoreMax<>c.ExpectedScoreMax OR a.ScoreRaw<>c.ExpectedScoreRaw OR ABS(a.ScoreScaled-ROUND(c.ExpectedScoreRaw/c.ExpectedScoreMax*10.0,1))>=0.0001)
 THROW 51007, 'Post-update score verification failed.', 1;
IF EXISTS (SELECT 1 FROM @timeCandidates c JOIN assessment_attempts a ON a.Id=c.Id WHERE a.CompletedAt<>c.ExpectedCompletedAt)
 THROW 51008, 'Post-update timestamp verification failed.', 1;
SELECT 'REHEARSAL_APPLIED' Stage,(SELECT COUNT(*) FROM @scoreCandidates) ScoreDenominators,(SELECT COUNT(*) FROM @timeCandidates) CompletionTimes,
 (SELECT COUNT(*) FROM staff_audit_logs WHERE Action='score-denominator-repair' AND CreatedAt>=DATEADD(minute,-1,SYSUTCDATETIME())) ScoreAuditRows,
 (SELECT COUNT(*) FROM staff_audit_logs WHERE Action='completion-time-repair' AND CreatedAt>=DATEADD(minute,-1,SYSUTCDATETIME())) TimeAuditRows;
ROLLBACK TRANSACTION;
IF (SELECT COUNT(*) FROM assessment_attempts WHERE CompletionStatus='completed' AND ScoreRaw>ScoreMax AND Id IN (SELECT Id FROM @scoreCandidates))<>15 THROW 51009, 'Rollback failed to restore score anomaly baseline.', 1;
IF EXISTS (SELECT 1 FROM assessment_attempts WHERE Id IN (SELECT Id FROM @timeCandidates) AND CompletedAt IS NOT NULL) THROW 51010, 'Rollback failed to restore timestamp baseline.', 1;
SELECT 'ROLLBACK_VERIFIED' Stage,(SELECT COUNT(*) FROM assessment_attempts WHERE CompletionStatus='completed' AND ScoreRaw>ScoreMax) ScoreAnomaliesRemaining,(SELECT COUNT(*) FROM assessment_attempts WHERE CompletionStatus='completed' AND CompletedAt IS NULL) MissingCompletionTimesRemaining;
