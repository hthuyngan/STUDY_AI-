SET NOCOUNT ON;
SET XACT_ABORT ON;
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
IF DB_NAME()<>'StudyAIDb' AND (DB_NAME() NOT LIKE 'StudyAIDb_Clean_%' OR LEN(DB_NAME())<>48 OR SUBSTRING(DB_NAME(),17,32) LIKE '%[^0-9a-fA-F]%')
 THROW 51100, 'Guard: target must be StudyAIDb or exact Clean GUID clone.', 1;
DECLARE @scores TABLE (Id nvarchar(64) PRIMARY KEY, NewMax float NOT NULL, Raw float NOT NULL, RV binary(8) NOT NULL);
DECLARE @times TABLE (Id nvarchar(64) PRIMARY KEY, NewCompletedAt datetimeoffset NOT NULL, RV binary(8) NOT NULL);
BEGIN TRANSACTION;
INSERT INTO @scores
SELECT a.Id,SUM(j.MaxPoints),SUM(j.PointsEarned),a.RowVersion
FROM assessment_attempts a
CROSS APPLY OPENJSON(CASE WHEN ISJSON(a.SuspendDataJson)=1 THEN JSON_QUERY(a.SuspendDataJson,'$.resultBreakdown') ELSE NULL END)
WITH (QuestionId nvarchar(128) '$.QuestionId', StudentAnswer nvarchar(max) '$.StudentAnswer', CorrectAnswer nvarchar(max) '$.CorrectAnswer', PointsEarned float '$.PointsEarned', MaxPoints float '$.MaxPoints') j
WHERE a.CompletionStatus='completed' AND a.ScoreRaw>a.ScoreMax
GROUP BY a.Id,a.ScoreRaw,a.ScoreMax,a.ScoreScaled,a.RowVersion
HAVING COUNT(*)>0 AND COUNT(j.QuestionId)=COUNT(*) AND COUNT(j.StudentAnswer)=COUNT(*) AND COUNT(j.CorrectAnswer)=COUNT(*)
 AND COUNT(j.PointsEarned)=COUNT(*) AND COUNT(j.MaxPoints)=COUNT(*)
 AND ABS(SUM(j.PointsEarned)-a.ScoreRaw)<0.0001 AND SUM(j.MaxPoints)>=a.ScoreRaw
 AND ABS(SUM(j.MaxPoints)-a.ScoreMax)>0.0001
 AND ABS(ROUND(SUM(j.PointsEarned)/SUM(j.MaxPoints)*10.0,1)-a.ScoreScaled)<0.0001;
INSERT INTO @times SELECT Id,FinalizedAt,RowVersion FROM assessment_attempts
WHERE CompletionStatus='completed' AND CompletedAt IS NULL AND FinalizedAt IS NOT NULL AND FinalizedAt=LastActivityAt AND IsFinalized=1 AND ScoreRaw IS NOT NULL;
DECLARE @sn int=(SELECT COUNT(*) FROM @scores), @tn int=(SELECT COUNT(*) FROM @times);
DECLARE @an int=(SELECT COUNT(*) FROM assessment_attempts WHERE CompletionStatus='completed' AND ScoreRaw>ScoreMax);
DECLARE @mn int=(SELECT COUNT(*) FROM assessment_attempts WHERE CompletionStatus='completed' AND CompletedAt IS NULL);
IF NOT ((@sn=15 AND @tn=9 AND @an=21 AND @mn=9) OR (@sn=0 AND @tn=0 AND @an=6 AND @mn=0))
 THROW 51101, 'Guard: counts do not match verified pre-apply or idempotent post-apply baseline.', 1;
IF @sn>0
BEGIN
 INSERT INTO staff_audit_logs(Id,ActorUserId,Action,TargetType,TargetId,Payload,CreatedAt)
 SELECT CONCAT('rm-r03-',REPLACE(CONVERT(varchar(36),NEWID()),'-','')),'system-remediation','score-denominator-repair','AssessmentAttempt',c.Id,
 (SELECT a.ScoreRaw oldScoreRaw,a.ScoreMax oldScoreMax,a.ScoreScaled preservedScoreScaled,c.NewMax newScoreMax,c.Raw verifiedScoreRaw FOR JSON PATH,WITHOUT_ARRAY_WRAPPER),SYSUTCDATETIME()
 FROM @scores c JOIN assessment_attempts a ON a.Id=c.Id AND a.RowVersion=c.RV;
 IF @@ROWCOUNT<>15 THROW 51102, 'Guard: score audit row count or rowversion changed.', 1;
 UPDATE a SET ScoreMax=c.NewMax FROM assessment_attempts a JOIN @scores c ON c.Id=a.Id AND c.RV=a.RowVersion WHERE a.ScoreRaw=c.Raw AND a.ScoreMax<>c.NewMax;
 IF @@ROWCOUNT<>15 THROW 51103, 'Guard: score update row count or rowversion changed.', 1;
END;
IF @tn>0
BEGIN
 INSERT INTO staff_audit_logs(Id,ActorUserId,Action,TargetType,TargetId,Payload,CreatedAt)
 SELECT CONCAT('rm-r04-',REPLACE(CONVERT(varchar(36),NEWID()),'-','')),'system-remediation','completion-time-repair','AssessmentAttempt',c.Id,
 (SELECT a.CompletedAt oldCompletedAt,c.NewCompletedAt sourceFinalizedAt,c.NewCompletedAt newCompletedAt FOR JSON PATH,WITHOUT_ARRAY_WRAPPER),SYSUTCDATETIME()
 FROM @times c JOIN assessment_attempts a ON a.Id=c.Id AND a.RowVersion=c.RV;
 IF @@ROWCOUNT<>9 THROW 51104, 'Guard: timestamp audit row count or rowversion changed.', 1;
 UPDATE a SET CompletedAt=c.NewCompletedAt FROM assessment_attempts a JOIN @times c ON c.Id=a.Id AND c.RV=a.RowVersion
 WHERE a.CompletedAt IS NULL AND a.FinalizedAt=c.NewCompletedAt AND a.LastActivityAt=c.NewCompletedAt AND a.IsFinalized=1;
 IF @@ROWCOUNT<>9 THROW 51105, 'Guard: timestamp update row count or rowversion changed.', 1;
END;
IF EXISTS(SELECT 1 FROM @scores c JOIN assessment_attempts a ON a.Id=c.Id WHERE a.ScoreRaw<>c.Raw OR a.ScoreMax<>c.NewMax OR ABS(a.ScoreScaled-ROUND(c.Raw/c.NewMax*10.0,1))>=0.0001)
 THROW 51106, 'Guard: post-update score verification failed.', 1;
IF EXISTS(SELECT 1 FROM @times c JOIN assessment_attempts a ON a.Id=c.Id WHERE a.CompletedAt<>c.NewCompletedAt)
 THROW 51107, 'Guard: post-update completion verification failed.', 1;
IF (SELECT COUNT(*) FROM assessment_attempts WHERE CompletionStatus='completed' AND ScoreRaw>ScoreMax)<>6 OR (SELECT COUNT(*) FROM assessment_attempts WHERE CompletionStatus='completed' AND CompletedAt IS NULL)<>0
 THROW 51108, 'Guard: final finding counts differ from expected.', 1;
COMMIT TRANSACTION;
SELECT 'APPLY_COMMITTED' Stage,@sn ScoreDenominatorUpdates,@tn CompletionTimestampUpdates,
 (SELECT COUNT(*) FROM staff_audit_logs WHERE Action='score-denominator-repair') TotalScoreAuditRows,
 (SELECT COUNT(*) FROM staff_audit_logs WHERE Action='completion-time-repair') TotalTimeAuditRows,
 (SELECT COUNT(*) FROM assessment_attempts WHERE CompletionStatus='completed' AND ScoreRaw>ScoreMax) RemainingScoreAnomalies,
 (SELECT COUNT(*) FROM assessment_attempts WHERE CompletionStatus='completed' AND CompletedAt IS NULL) RemainingMissingCompletion;