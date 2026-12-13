IF OBJECT_ID(N'[__EFMigrationsHistory]') IS NULL
BEGIN
    CREATE TABLE [__EFMigrationsHistory] (
        [MigrationId] nvarchar(150) NOT NULL,
        [ProductVersion] nvarchar(32) NOT NULL,
        CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])
    );
END;
GO

BEGIN TRANSACTION;
CREATE TABLE [assessment_attempts] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [AssessmentId] nvarchar(64) NOT NULL,
    [LessonId] nvarchar(64) NOT NULL,
    [SubjectId] nvarchar(64) NOT NULL,
    [AttemptNumber] int NOT NULL,
    [StartedAt] datetimeoffset NOT NULL,
    [LastActivityAt] datetimeoffset NOT NULL,
    [CompletedAt] datetimeoffset NULL,
    [CompletionStatus] nvarchar(32) NOT NULL DEFAULT N'not-attempted',
    [SuccessStatus] nvarchar(32) NOT NULL DEFAULT N'unknown',
    [ProgressMeasure] float NOT NULL,
    [ScoreRaw] float NULL,
    [ScoreMin] float NOT NULL,
    [ScoreMax] float NOT NULL,
    [ScoreScaled] float NULL,
    [SessionTimeMs] int NOT NULL,
    [CurrentQuestionId] nvarchar(64) NULL,
    [ExitReason] nvarchar(64) NULL,
    [SuspendDataJson] nvarchar(max) NULL,
    [SchemaVersion] int NOT NULL,
    CONSTRAINT [PK_assessment_attempts] PRIMARY KEY ([Id])
);

CREATE TABLE [content_subjects] (
    [Id] nvarchar(64) NOT NULL,
    [Name] nvarchar(128) NOT NULL,
    [Code] nvarchar(32) NOT NULL,
    [Description] nvarchar(max) NULL,
    [Grade] nvarchar(32) NOT NULL,
    [IsActive] bit NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_content_subjects] PRIMARY KEY ([Id])
);

CREATE TABLE [learning_events] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [AttemptId] nvarchar(64) NULL,
    [LessonId] nvarchar(64) NOT NULL,
    [SubjectId] nvarchar(64) NOT NULL,
    [Timestamp] datetimeoffset NOT NULL,
    [Type] nvarchar(64) NOT NULL,
    [PayloadJson] nvarchar(max) NULL,
    [SchemaVersion] int NOT NULL,
    CONSTRAINT [PK_learning_events] PRIMARY KEY ([Id])
);

CREATE TABLE [lesson_progress] (
    [Id] int NOT NULL IDENTITY,
    [UserId] nvarchar(64) NOT NULL,
    [LessonId] nvarchar(64) NOT NULL,
    [SubjectId] nvarchar(64) NOT NULL,
    [ContentProgress] int NOT NULL,
    [OverallProgress] int NOT NULL,
    [AssessmentStatus] nvarchar(32) NOT NULL DEFAULT N'not-attempted',
    [AssessmentAttemptId] nvarchar(64) NULL,
    [AssessmentScore] float NULL,
    [CompletedSectionIdsJson] nvarchar(max) NOT NULL DEFAULT N'[]',
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_lesson_progress] PRIMARY KEY ([Id])
);

CREATE TABLE [staff_audit_logs] (
    [Id] nvarchar(64) NOT NULL,
    [ActorUserId] nvarchar(64) NOT NULL,
    [Action] nvarchar(64) NOT NULL,
    [TargetType] nvarchar(64) NOT NULL,
    [TargetId] nvarchar(64) NOT NULL,
    [Payload] nvarchar(max) NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_staff_audit_logs] PRIMARY KEY ([Id])
);

CREATE TABLE [users] (
    [Id] nvarchar(64) NOT NULL,
    [Email] nvarchar(255) NULL,
    [EmailNormalized] nvarchar(255) NULL,
    [PasswordHash] nvarchar(255) NULL,
    [DisplayName] nvarchar(128) NULL,
    [Grade] nvarchar(32) NULL,
    [Role] nvarchar(32) NOT NULL DEFAULT N'learner',
    [Status] nvarchar(32) NOT NULL DEFAULT N'active',
    [LastLoginAt] datetimeoffset NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_users] PRIMARY KEY ([Id])
);

CREATE TABLE [assessment_responses] (
    [Id] int NOT NULL IDENTITY,
    [AttemptId] nvarchar(64) NOT NULL,
    [QuestionId] nvarchar(64) NOT NULL,
    [SelectedOptionIdsJson] nvarchar(max) NOT NULL DEFAULT N'[]',
    [FirstAnsweredAt] datetimeoffset NULL,
    [LastAnsweredAt] datetimeoffset NULL,
    [ChangeCount] int NOT NULL,
    [TimeSpentMs] int NOT NULL,
    [IsCorrect] bit NULL,
    CONSTRAINT [PK_assessment_responses] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_assessment_responses_assessment_attempts_AttemptId] FOREIGN KEY ([AttemptId]) REFERENCES [assessment_attempts] ([Id]) ON DELETE CASCADE
);

CREATE TABLE [content_chapters] (
    [Id] nvarchar(64) NOT NULL,
    [SubjectId] nvarchar(64) NOT NULL,
    [Title] nvarchar(255) NOT NULL,
    [OrderIndex] int NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_content_chapters] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_content_chapters_content_subjects_SubjectId] FOREIGN KEY ([SubjectId]) REFERENCES [content_subjects] ([Id]) ON DELETE CASCADE
);

CREATE TABLE [refresh_sessions] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [TokenHash] nvarchar(64) NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [ExpiresAt] datetimeoffset NOT NULL,
    [RevokedAt] datetimeoffset NULL,
    [LastUsedAt] datetimeoffset NULL,
    [UserAgent] nvarchar(255) NULL,
    CONSTRAINT [PK_refresh_sessions] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_refresh_sessions_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id]) ON DELETE CASCADE
);

CREATE TABLE [content_lessons] (
    [Id] nvarchar(64) NOT NULL,
    [ChapterId] nvarchar(64) NOT NULL,
    [Title] nvarchar(255) NOT NULL,
    [Slug] nvarchar(128) NOT NULL,
    [OrderIndex] int NOT NULL,
    [Status] nvarchar(32) NOT NULL DEFAULT N'draft',
    [AuthorId] nvarchar(64) NOT NULL,
    [ReviewedBy] nvarchar(64) NULL,
    [Introduction] nvarchar(max) NULL,
    [DefinitionsJson] nvarchar(max) NULL,
    [FormulasJson] nvarchar(max) NULL,
    [ExamplesJson] nvarchar(max) NULL,
    [ImportantNotesJson] nvarchar(max) NULL,
    [SummaryPointsJson] nvarchar(max) NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_content_lessons] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_content_lessons_content_chapters_ChapterId] FOREIGN KEY ([ChapterId]) REFERENCES [content_chapters] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_content_lessons_users_AuthorId] FOREIGN KEY ([AuthorId]) REFERENCES [users] ([Id]) ON DELETE CASCADE
);

CREATE TABLE [content_assessments] (
    [Id] nvarchar(64) NOT NULL,
    [LessonId] nvarchar(64) NOT NULL,
    [Title] nvarchar(255) NOT NULL,
    [PassScore] int NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_content_assessments] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_content_assessments_content_lessons_LessonId] FOREIGN KEY ([LessonId]) REFERENCES [content_lessons] ([Id]) ON DELETE CASCADE
);

CREATE TABLE [content_questions] (
    [Id] nvarchar(64) NOT NULL,
    [AssessmentId] nvarchar(64) NOT NULL,
    [Prompt] nvarchar(max) NOT NULL,
    [OptionsJson] nvarchar(max) NOT NULL,
    [CorrectAnswer] nvarchar(max) NOT NULL,
    [Explanation] nvarchar(max) NULL,
    [OrderIndex] int NOT NULL,
    CONSTRAINT [PK_content_questions] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_content_questions_content_assessments_AssessmentId] FOREIGN KEY ([AssessmentId]) REFERENCES [content_assessments] ([Id]) ON DELETE CASCADE
);

CREATE INDEX [IX_assessment_attempts_UserId_AssessmentId] ON [assessment_attempts] ([UserId], [AssessmentId]);

CREATE INDEX [IX_assessment_attempts_UserId_LessonId] ON [assessment_attempts] ([UserId], [LessonId]);

CREATE UNIQUE INDEX [IX_assessment_responses_AttemptId_QuestionId] ON [assessment_responses] ([AttemptId], [QuestionId]);

CREATE INDEX [IX_content_assessments_LessonId] ON [content_assessments] ([LessonId]);

CREATE INDEX [IX_content_chapters_SubjectId] ON [content_chapters] ([SubjectId]);

CREATE INDEX [IX_content_lessons_AuthorId] ON [content_lessons] ([AuthorId]);

CREATE INDEX [IX_content_lessons_ChapterId] ON [content_lessons] ([ChapterId]);

CREATE INDEX [IX_content_lessons_Slug] ON [content_lessons] ([Slug]);

CREATE INDEX [IX_content_questions_AssessmentId] ON [content_questions] ([AssessmentId]);

CREATE UNIQUE INDEX [IX_content_subjects_Code] ON [content_subjects] ([Code]);

CREATE INDEX [IX_learning_events_UserId_LessonId] ON [learning_events] ([UserId], [LessonId]);

CREATE INDEX [IX_learning_events_UserId_SubjectId] ON [learning_events] ([UserId], [SubjectId]);

CREATE INDEX [IX_learning_events_UserId_Timestamp] ON [learning_events] ([UserId], [Timestamp]);

CREATE UNIQUE INDEX [IX_lesson_progress_UserId_LessonId] ON [lesson_progress] ([UserId], [LessonId]);

CREATE INDEX [IX_lesson_progress_UserId_SubjectId] ON [lesson_progress] ([UserId], [SubjectId]);

CREATE INDEX [IX_refresh_sessions_TokenHash] ON [refresh_sessions] ([TokenHash]);

CREATE INDEX [IX_refresh_sessions_UserId] ON [refresh_sessions] ([UserId]);

CREATE INDEX [IX_staff_audit_logs_Action] ON [staff_audit_logs] ([Action]);

CREATE INDEX [IX_staff_audit_logs_ActorUserId] ON [staff_audit_logs] ([ActorUserId]);

CREATE INDEX [IX_staff_audit_logs_CreatedAt] ON [staff_audit_logs] ([CreatedAt]);

CREATE INDEX [IX_staff_audit_logs_TargetId] ON [staff_audit_logs] ([TargetId]);

CREATE UNIQUE INDEX [IX_users_EmailNormalized] ON [users] ([EmailNormalized]) WHERE [EmailNormalized] IS NOT NULL;

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261107094945_InitialSqlServerCreate', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
ALTER TABLE [users] ADD [DeletedAt] datetimeoffset NULL;

ALTER TABLE [users] ADD [IsDeleted] bit NOT NULL DEFAULT CAST(0 AS bit);

CREATE INDEX [IX_users_IsDeleted] ON [users] ([IsDeleted]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261108144723_AddUserSoftDelete', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
ALTER TABLE [content_subjects] ADD [OrderIndex] int NOT NULL DEFAULT 0;

ALTER TABLE [content_subjects] ADD [UpdatedAt] datetimeoffset NOT NULL DEFAULT (SYSDATETIMEOFFSET());

ALTER TABLE [content_chapters] ADD [Description] nvarchar(max) NULL;

ALTER TABLE [content_chapters] ADD [IsActive] bit NOT NULL DEFAULT CAST(1 AS bit);

ALTER TABLE [content_chapters] ADD [UpdatedAt] datetimeoffset NOT NULL DEFAULT (SYSDATETIMEOFFSET());

DECLARE @var nvarchar(max);
SELECT @var = QUOTENAME([d].[name])
FROM [sys].[default_constraints] [d]
INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
WHERE ([d].[parent_object_id] = OBJECT_ID(N'[content_questions]') AND [c].[name] = N'AssessmentId');
IF @var IS NOT NULL EXEC(N'ALTER TABLE [content_questions] DROP CONSTRAINT ' + @var + ';');
ALTER TABLE [content_questions] ALTER COLUMN [AssessmentId] nvarchar(64) NULL;

ALTER TABLE [content_questions] ADD [LessonId] nvarchar(64) NULL;

ALTER TABLE [content_questions] ADD [SubjectId] nvarchar(64) NULL;

ALTER TABLE [content_questions] ADD [ChapterId] nvarchar(64) NULL;

ALTER TABLE [content_questions] ADD [Topic] nvarchar(128) NULL;

ALTER TABLE [content_questions] ADD [Difficulty] nvarchar(32) NOT NULL DEFAULT N'medium';

ALTER TABLE [content_questions] ADD [Type] nvarchar(32) NOT NULL DEFAULT N'multiple-choice';

ALTER TABLE [content_questions] ADD [Status] nvarchar(32) NOT NULL DEFAULT N'published';

ALTER TABLE [content_questions] ADD [CreatedAt] datetimeoffset NOT NULL DEFAULT (SYSDATETIMEOFFSET());

ALTER TABLE [content_questions] ADD [UpdatedAt] datetimeoffset NOT NULL DEFAULT (SYSDATETIMEOFFSET());

CREATE INDEX [IX_content_questions_LessonId] ON [content_questions] ([LessonId]);

CREATE INDEX [IX_content_questions_SubjectId] ON [content_questions] ([SubjectId]);

CREATE INDEX [IX_content_questions_ChapterId] ON [content_questions] ([ChapterId]);

CREATE INDEX [IX_content_questions_Status] ON [content_questions] ([Status]);

ALTER TABLE [content_questions] ADD CONSTRAINT [FK_content_questions_content_lessons_LessonId] FOREIGN KEY ([LessonId]) REFERENCES [content_lessons] ([Id]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261108162500_EnhanceCurriculumAndQuestions', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;

IF NOT EXISTS (
    SELECT 1 FROM sys.default_constraints dc
    JOIN sys.columns c ON dc.parent_object_id = c.object_id AND dc.parent_column_id = c.column_id
    WHERE dc.parent_object_id = OBJECT_ID(N'[content_subjects]') AND c.name = N'IsActive'
)
BEGIN
    ALTER TABLE [content_subjects] ADD CONSTRAINT [DF_content_subjects_IsActive] DEFAULT CAST(1 AS bit) FOR [IsActive];
END;



IF NOT EXISTS (
    SELECT 1 FROM sys.default_constraints dc
    JOIN sys.columns c ON dc.parent_object_id = c.object_id AND dc.parent_column_id = c.column_id
    WHERE dc.parent_object_id = OBJECT_ID(N'[content_chapters]') AND c.name = N'OrderIndex'
)
BEGIN
    ALTER TABLE [content_chapters] ADD CONSTRAINT [DF_content_chapters_OrderIndex] DEFAULT 0 FOR [OrderIndex];
END;



IF NOT EXISTS (
    SELECT 1 FROM sys.default_constraints dc
    JOIN sys.columns c ON dc.parent_object_id = c.object_id AND dc.parent_column_id = c.column_id
    WHERE dc.parent_object_id = OBJECT_ID(N'[content_lessons]') AND c.name = N'OrderIndex'
)
BEGIN
    ALTER TABLE [content_lessons] ADD CONSTRAINT [DF_content_lessons_OrderIndex] DEFAULT 0 FOR [OrderIndex];
END;



IF NOT EXISTS (
    SELECT 1 FROM sys.default_constraints dc
    JOIN sys.columns c ON dc.parent_object_id = c.object_id AND dc.parent_column_id = c.column_id
    WHERE dc.parent_object_id = OBJECT_ID(N'[content_questions]') AND c.name = N'OrderIndex'
)
BEGIN
    ALTER TABLE [content_questions] ADD CONSTRAINT [DF_content_questions_OrderIndex] DEFAULT 0 FOR [OrderIndex];
END;


INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261109001500_FixContentDefaultConstraints', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [ai_conversations] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [Title] nvarchar(255) NOT NULL,
    [Subject] nvarchar(64) NULL,
    [LessonId] nvarchar(64) NULL,
    [AssistanceMode] nvarchar(32) NOT NULL DEFAULT N'explain',
    [LearningContextJson] nvarchar(max) NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_ai_conversations] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ai_conversations_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_ai_conversations_content_lessons_LessonId] FOREIGN KEY ([LessonId]) REFERENCES [content_lessons] ([Id])
);

CREATE TABLE [ai_messages] (
    [Id] nvarchar(64) NOT NULL,
    [ConversationId] nvarchar(64) NOT NULL,
    [Role] nvarchar(32) NOT NULL,
    [Content] nvarchar(max) NOT NULL,
    [SuggestedActionsJson] nvarchar(max) NULL,
    [LearningContextSnapshotJson] nvarchar(max) NULL,
    [AssistanceMode] nvarchar(32) NULL,
    [TokensUsed] int NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_ai_messages] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ai_messages_ai_conversations_ConversationId] FOREIGN KEY ([ConversationId]) REFERENCES [ai_conversations] ([Id]) ON DELETE CASCADE
);

CREATE INDEX [IX_ai_conversations_UserId] ON [ai_conversations] ([UserId]);

CREATE INDEX [IX_ai_conversations_LessonId] ON [ai_conversations] ([LessonId]);

CREATE INDEX [IX_ai_conversations_UserId_UpdatedAt] ON [ai_conversations] ([UserId], [UpdatedAt]);

CREATE INDEX [IX_ai_messages_ConversationId] ON [ai_messages] ([ConversationId]);

CREATE INDEX [IX_ai_messages_ConversationId_CreatedAt] ON [ai_messages] ([ConversationId], [CreatedAt]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261110001600_AddAiChatConversationsAndMessages', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [classrooms] (
    [Id] nvarchar(64) NOT NULL,
    [Name] nvarchar(128) NOT NULL,
    [Code] nvarchar(64) NULL,
    [Grade] nvarchar(64) NULL,
    [Subject] nvarchar(128) NULL,
    [TeacherId] nvarchar(64) NOT NULL,
    [TeacherName] nvarchar(128) NULL,
    [Description] nvarchar(1000) NULL,
    [Room] nvarchar(64) NULL,
    [AcademicYear] nvarchar(64) NULL,
    [Status] nvarchar(32) NOT NULL DEFAULT N'active',
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_classrooms] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_classrooms_users_TeacherId] FOREIGN KEY ([TeacherId]) REFERENCES [users] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [classroom_students] (
    [Id] nvarchar(64) NOT NULL,
    [ClassroomId] nvarchar(64) NOT NULL,
    [StudentId] nvarchar(64) NOT NULL,
    [EnrolledAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_classroom_students] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_classroom_students_classrooms_ClassroomId] FOREIGN KEY ([ClassroomId]) REFERENCES [classrooms] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_classroom_students_users_StudentId] FOREIGN KEY ([StudentId]) REFERENCES [users] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [assignments] (
    [Id] nvarchar(64) NOT NULL,
    [ClassroomId] nvarchar(64) NOT NULL,
    [Title] nvarchar(255) NOT NULL,
    [Description] nvarchar(max) NULL,
    [Instructions] nvarchar(max) NULL,
    [DueDate] datetimeoffset NOT NULL,
    [MaxScore] float NOT NULL DEFAULT 10.0E0,
    [Status] nvarchar(32) NOT NULL DEFAULT N'active',
    [CreatedByTeacherId] nvarchar(64) NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_assignments] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_assignments_classrooms_ClassroomId] FOREIGN KEY ([ClassroomId]) REFERENCES [classrooms] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_assignments_users_CreatedByTeacherId] FOREIGN KEY ([CreatedByTeacherId]) REFERENCES [users] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [assignment_submissions] (
    [Id] nvarchar(64) NOT NULL,
    [AssignmentId] nvarchar(64) NOT NULL,
    [StudentId] nvarchar(64) NOT NULL,
    [Content] nvarchar(max) NOT NULL,
    [SubmittedAt] datetimeoffset NOT NULL,
    [Status] nvarchar(32) NOT NULL DEFAULT N'submitted',
    [Score] float NULL,
    [Feedback] nvarchar(max) NULL,
    [GradedAt] datetimeoffset NULL,
    [GradedByTeacherId] nvarchar(64) NULL,
    CONSTRAINT [PK_assignment_submissions] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_assignment_submissions_assignments_AssignmentId] FOREIGN KEY ([AssignmentId]) REFERENCES [assignments] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_assignment_submissions_users_StudentId] FOREIGN KEY ([StudentId]) REFERENCES [users] ([Id]) ON DELETE NO ACTION
);

CREATE INDEX [IX_classrooms_Status] ON [classrooms] ([Status]);

CREATE INDEX [IX_classrooms_TeacherId] ON [classrooms] ([TeacherId]);

CREATE UNIQUE INDEX [IX_classroom_students_ClassroomId_StudentId] ON [classroom_students] ([ClassroomId], [StudentId]);

CREATE INDEX [IX_classroom_students_StudentId] ON [classroom_students] ([StudentId]);

CREATE INDEX [IX_assignments_ClassroomId] ON [assignments] ([ClassroomId]);

CREATE INDEX [IX_assignments_CreatedByTeacherId] ON [assignments] ([CreatedByTeacherId]);

CREATE INDEX [IX_assignments_DueDate] ON [assignments] ([DueDate]);

CREATE INDEX [IX_assignments_Status] ON [assignments] ([Status]);

CREATE UNIQUE INDEX [IX_assignment_submissions_AssignmentId_StudentId] ON [assignment_submissions] ([AssignmentId], [StudentId]);

CREATE INDEX [IX_assignment_submissions_Status] ON [assignment_submissions] ([Status]);

CREATE INDEX [IX_assignment_submissions_StudentId] ON [assignment_submissions] ([StudentId]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261111072919_AddClassroomsAndAssignments', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
ALTER TABLE [content_questions] ADD [AuthorId] nvarchar(64) NULL;

ALTER TABLE [content_questions] ADD [Code] nvarchar(64) NULL;

ALTER TABLE [content_questions] ADD [CopyrightProofRef] nvarchar(255) NULL;

ALTER TABLE [content_questions] ADD [CopyrightStatus] nvarchar(64) NOT NULL DEFAULT N'proprietary';

ALTER TABLE [content_questions] ADD [DeletedAt] datetimeoffset NULL;

ALTER TABLE [content_questions] ADD [DeletedBy] nvarchar(64) NULL;

ALTER TABLE [content_questions] ADD [Grade] nvarchar(32) NULL;

ALTER TABLE [content_questions] ADD [ImageUrl] nvarchar(1000) NULL;

ALTER TABLE [content_questions] ADD [IsDeleted] bit NOT NULL DEFAULT CAST(0 AS bit);

ALTER TABLE [content_questions] ADD [MetadataJson] nvarchar(max) NULL;

ALTER TABLE [content_questions] ADD [RejectionReason] nvarchar(500) NULL;

ALTER TABLE [content_questions] ADD [ReviewedBy] nvarchar(64) NULL;

ALTER TABLE [content_questions] ADD [SourceBatchId] nvarchar(64) NULL;

ALTER TABLE [content_questions] ADD [SourceType] nvarchar(64) NOT NULL DEFAULT N'manual';

ALTER TABLE [content_questions] ADD [SourceUrl] nvarchar(1000) NULL;

ALTER TABLE [content_questions] ADD [Version] int NOT NULL DEFAULT 1;

CREATE INDEX [IX_content_questions_AuthorId] ON [content_questions] ([AuthorId]);

CREATE INDEX [IX_content_questions_Code] ON [content_questions] ([Code]);

CREATE INDEX [IX_content_questions_IsDeleted] ON [content_questions] ([IsDeleted]);

CREATE INDEX [IX_content_questions_SourceType] ON [content_questions] ([SourceType]);

ALTER TABLE [content_questions] ADD CONSTRAINT [FK_content_questions_users_AuthorId] FOREIGN KEY ([AuthorId]) REFERENCES [users] ([Id]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261112144701_AddContentQuestionBankEnhancements', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('content_lessons') AND name = 'LearningObjectivesJson')
BEGIN
    ALTER TABLE [content_lessons] ADD [LearningObjectivesJson] nvarchar(max) NULL;
END

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('content_lessons') AND name = 'TopicId')
BEGIN
    ALTER TABLE [content_lessons] ADD [TopicId] nvarchar(64) NULL;
END

IF OBJECT_ID('content_topics', 'U') IS NULL
BEGIN
    CREATE TABLE [content_topics] (
        [Id] nvarchar(64) NOT NULL,
        [ChapterId] nvarchar(64) NOT NULL,
        [Title] nvarchar(255) NOT NULL,
        [Description] nvarchar(max) NULL,
        [OrderIndex] int NOT NULL DEFAULT 0,
        [IsActive] bit NOT NULL DEFAULT 1,
        [CreatedAt] datetimeoffset NOT NULL,
        [UpdatedAt] datetimeoffset NOT NULL,
        CONSTRAINT [PK_content_topics] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_content_topics_content_chapters_ChapterId] FOREIGN KEY ([ChapterId]) REFERENCES [content_chapters] ([Id]) ON DELETE CASCADE
    );
    CREATE INDEX [IX_content_topics_ChapterId] ON [content_topics] ([ChapterId]);
END

IF OBJECT_ID('content_lesson_videos', 'U') IS NULL
BEGIN
    CREATE TABLE [content_lesson_videos] (
        [Id] nvarchar(64) NOT NULL,
        [LessonId] nvarchar(64) NOT NULL,
        [Title] nvarchar(255) NOT NULL,
        [Description] nvarchar(max) NULL,
        [Provider] nvarchar(64) NOT NULL DEFAULT 'youtube',
        [SourceUrl] nvarchar(500) NOT NULL,
        [EmbedUrl] nvarchar(500) NULL,
        [YouTubeVideoId] nvarchar(64) NULL,
        [Language] nvarchar(16) NOT NULL DEFAULT 'vi',
        [DurationSeconds] int NOT NULL DEFAULT 0,
        [ThumbnailUrl] nvarchar(500) NULL,
        [SortOrder] int NOT NULL DEFAULT 1,
        [EmbedAllowed] bit NOT NULL DEFAULT 1,
        [VerificationStatus] nvarchar(32) NOT NULL DEFAULT 'verified',
        [VerifiedAt] datetimeoffset NULL,
        [IsPublished] bit NOT NULL DEFAULT 1,
        [CreatedAt] datetimeoffset NOT NULL,
        [UpdatedAt] datetimeoffset NOT NULL,
        CONSTRAINT [PK_content_lesson_videos] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_content_lesson_videos_content_lessons_LessonId] FOREIGN KEY ([LessonId]) REFERENCES [content_lessons] ([Id]) ON DELETE CASCADE
    );
    CREATE INDEX [IX_content_lesson_videos_LessonId] ON [content_lesson_videos] ([LessonId]);
END

CREATE TABLE [ai_hint_usage] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [QuestionId] nvarchar(64) NOT NULL,
    [SessionId] nvarchar(64) NULL,
    [HintLevel] int NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_ai_hint_usage] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ai_hint_usage_content_questions_QuestionId] FOREIGN KEY ([QuestionId]) REFERENCES [content_questions] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_ai_hint_usage_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id])
);

CREATE TABLE [ai_learning_recommendations] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [LessonId] nvarchar(64) NOT NULL,
    [TopicId] nvarchar(64) NULL,
    [Reason] nvarchar(500) NOT NULL,
    [Priority] nvarchar(32) NOT NULL DEFAULT N'standard',
    [Status] nvarchar(32) NOT NULL DEFAULT N'pending',
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_ai_learning_recommendations] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ai_learning_recommendations_content_lessons_LessonId] FOREIGN KEY ([LessonId]) REFERENCES [content_lessons] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_ai_learning_recommendations_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id])
);

CREATE TABLE [ai_usage_logs] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [Feature] nvarchar(32) NOT NULL,
    [Provider] nvarchar(32) NOT NULL,
    [Model] nvarchar(64) NOT NULL,
    [InputTokens] int NOT NULL,
    [OutputTokens] int NOT NULL,
    [EstimatedCostUsd] decimal(10,6) NOT NULL,
    [LatencyMs] int NOT NULL,
    [Status] nvarchar(32) NOT NULL DEFAULT N'success',
    [ErrorMessage] nvarchar(500) NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_ai_usage_logs] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ai_usage_logs_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id]) ON DELETE CASCADE
);

CREATE TABLE [student_topic_mastery] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [SubjectId] nvarchar(64) NOT NULL,
    [TopicId] nvarchar(64) NULL,
    [TopicName] nvarchar(255) NOT NULL,
    [AttemptCount] int NOT NULL,
    [CorrectCount] int NOT NULL,
    [HintCount] int NOT NULL,
    [MasteryScore] float NOT NULL,
    [Status] nvarchar(32) NOT NULL DEFAULT N'insufficient_data',
    [LastAttemptAt] datetimeoffset NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_student_topic_mastery] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_student_topic_mastery_content_subjects_SubjectId] FOREIGN KEY ([SubjectId]) REFERENCES [content_subjects] ([Id]),
    CONSTRAINT [FK_student_topic_mastery_content_topics_TopicId] FOREIGN KEY ([TopicId]) REFERENCES [content_topics] ([Id]),
    CONSTRAINT [FK_student_topic_mastery_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id])
);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_content_lessons_TopicId' AND object_id = OBJECT_ID('content_lessons'))
BEGIN
    CREATE INDEX [IX_content_lessons_TopicId] ON [content_lessons] ([TopicId]);
END

CREATE INDEX [IX_ai_hint_usage_CreatedAt] ON [ai_hint_usage] ([CreatedAt]);

CREATE INDEX [IX_ai_hint_usage_QuestionId] ON [ai_hint_usage] ([QuestionId]);

CREATE INDEX [IX_ai_hint_usage_UserId_QuestionId] ON [ai_hint_usage] ([UserId], [QuestionId]);

CREATE INDEX [IX_ai_learning_recommendations_LessonId] ON [ai_learning_recommendations] ([LessonId]);

CREATE INDEX [IX_ai_learning_recommendations_UserId_Priority] ON [ai_learning_recommendations] ([UserId], [Priority]);

CREATE INDEX [IX_ai_learning_recommendations_UserId_Status] ON [ai_learning_recommendations] ([UserId], [Status]);

CREATE INDEX [IX_ai_usage_logs_CreatedAt] ON [ai_usage_logs] ([CreatedAt]);

CREATE INDEX [IX_ai_usage_logs_Feature] ON [ai_usage_logs] ([Feature]);

CREATE INDEX [IX_ai_usage_logs_UserId] ON [ai_usage_logs] ([UserId]);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_content_lesson_videos_LessonId' AND object_id = OBJECT_ID('content_lesson_videos'))
BEGIN
    CREATE INDEX [IX_content_lesson_videos_LessonId] ON [content_lesson_videos] ([LessonId]);
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_content_topics_ChapterId' AND object_id = OBJECT_ID('content_topics'))
BEGIN
    CREATE INDEX [IX_content_topics_ChapterId] ON [content_topics] ([ChapterId]);
END

CREATE INDEX [IX_student_topic_mastery_Status] ON [student_topic_mastery] ([Status]);

CREATE INDEX [IX_student_topic_mastery_SubjectId] ON [student_topic_mastery] ([SubjectId]);

CREATE INDEX [IX_student_topic_mastery_TopicId] ON [student_topic_mastery] ([TopicId]);

CREATE INDEX [IX_student_topic_mastery_UserId] ON [student_topic_mastery] ([UserId]);

CREATE UNIQUE INDEX [IX_student_topic_mastery_UserId_SubjectId_TopicName] ON [student_topic_mastery] ([UserId], [SubjectId], [TopicName]);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_content_lessons_content_topics_TopicId')
BEGIN
    ALTER TABLE [content_lessons] ADD CONSTRAINT [FK_content_lessons_content_topics_TopicId] FOREIGN KEY ([TopicId]) REFERENCES [content_topics] ([Id]) ON DELETE NO ACTION;
END

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261115200026_AddAiIntelligenceTables', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
ALTER TABLE [ai_hint_usage] DROP CONSTRAINT [FK_ai_hint_usage_users_UserId];

ALTER TABLE [ai_learning_recommendations] DROP CONSTRAINT [FK_ai_learning_recommendations_users_UserId];

ALTER TABLE [content_lessons] DROP CONSTRAINT [FK_content_lessons_content_topics_TopicId];

ALTER TABLE [student_topic_mastery] DROP CONSTRAINT [FK_student_topic_mastery_users_UserId];

CREATE TABLE [TeacherProfiles] (
    [Id] nvarchar(450) NOT NULL,
    [TeacherId] nvarchar(64) NOT NULL,
    [Phone] nvarchar(32) NULL,
    [Qualifications] nvarchar(256) NULL,
    [ExperienceYears] int NOT NULL,
    [Bio] nvarchar(2000) NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_TeacherProfiles] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_TeacherProfiles_users_TeacherId] FOREIGN KEY ([TeacherId]) REFERENCES [users] ([Id]) ON DELETE CASCADE
);

CREATE UNIQUE INDEX [IX_TeacherProfiles_TeacherId] ON [TeacherProfiles] ([TeacherId]);

ALTER TABLE [ai_hint_usage] ADD CONSTRAINT [FK_ai_hint_usage_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id]);

ALTER TABLE [ai_learning_recommendations] ADD CONSTRAINT [FK_ai_learning_recommendations_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id]);

ALTER TABLE [content_lessons] ADD CONSTRAINT [FK_content_lessons_content_topics_TopicId] FOREIGN KEY ([TopicId]) REFERENCES [content_topics] ([Id]);

ALTER TABLE [student_topic_mastery] ADD CONSTRAINT [FK_student_topic_mastery_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261120032910_AddTeacherProfiles', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE INDEX [IX_staff_audit_logs_TargetType_Action_CreatedAt] ON [staff_audit_logs] ([TargetType], [Action], [CreatedAt]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261121014815_AddStaffAuditLogCompositeIndex', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [content_revisions] (
    [Id] nvarchar(64) NOT NULL,
    [ContentId] nvarchar(64) NOT NULL,
    [ContentType] nvarchar(32) NOT NULL,
    [Version] int NOT NULL,
    [Status] nvarchar(32) NOT NULL,
    [Title] nvarchar(256) NOT NULL,
    [SnapshotJson] nvarchar(max) NOT NULL,
    [AuthorId] nvarchar(64) NULL,
    [CreatedBy] nvarchar(64) NULL,
    [Reason] nvarchar(500) NULL,
    [SourceRevisionId] nvarchar(64) NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_content_revisions] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_content_revisions_users_AuthorId] FOREIGN KEY ([AuthorId]) REFERENCES [users] ([Id])
);

CREATE INDEX [IX_content_revisions_AuthorId] ON [content_revisions] ([AuthorId]);

CREATE INDEX [IX_content_revisions_ContentId_Version] ON [content_revisions] ([ContentId], [Version]);

CREATE INDEX [IX_content_revisions_CreatedAt] ON [content_revisions] ([CreatedAt]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261121140925_AddContentRevisions', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [classroom_alerts] (
    [Id] nvarchar(64) NOT NULL,
    [ClassroomId] nvarchar(64) NOT NULL,
    [StudentId] nvarchar(64) NOT NULL,
    [Type] nvarchar(32) NOT NULL,
    [Severity] nvarchar(16) NOT NULL,
    [Message] nvarchar(500) NOT NULL,
    [Status] nvarchar(32) NOT NULL,
    [ResolutionNote] nvarchar(500) NULL,
    [ResolvedByTeacherId] nvarchar(64) NULL,
    [ResolvedAt] datetimeoffset NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_classroom_alerts] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_classroom_alerts_classrooms_ClassroomId] FOREIGN KEY ([ClassroomId]) REFERENCES [classrooms] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_classroom_alerts_users_ResolvedByTeacherId] FOREIGN KEY ([ResolvedByTeacherId]) REFERENCES [users] ([Id]),
    CONSTRAINT [FK_classroom_alerts_users_StudentId] FOREIGN KEY ([StudentId]) REFERENCES [users] ([Id]) ON DELETE NO ACTION
);

CREATE INDEX [IX_classroom_alerts_ClassroomId] ON [classroom_alerts] ([ClassroomId]);

CREATE INDEX [IX_classroom_alerts_ResolvedByTeacherId] ON [classroom_alerts] ([ResolvedByTeacherId]);

CREATE INDEX [IX_classroom_alerts_Status] ON [classroom_alerts] ([Status]);

CREATE INDEX [IX_classroom_alerts_StudentId] ON [classroom_alerts] ([StudentId]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261121141742_AddClassroomAlerts', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
DROP INDEX [IX_content_revisions_ContentId_Version] ON [content_revisions];

ALTER TABLE [content_assessments] ADD [DurationMinutes] int NOT NULL DEFAULT 15;

ALTER TABLE [content_assessments] ADD [Status] nvarchar(32) NOT NULL DEFAULT N'draft';

ALTER TABLE [content_assessments] ADD [UpdatedAt] datetimeoffset NOT NULL DEFAULT '0001-01-01T00:00:00.0000000+00:00';

WITH ranked AS
(
    SELECT Id,
           ROW_NUMBER() OVER (
               PARTITION BY ContentId
               ORDER BY CreatedAt, Id
           ) AS NewVersion
    FROM content_revisions
)
UPDATE revisions
SET Version = ranked.NewVersion
FROM content_revisions AS revisions
INNER JOIN ranked ON ranked.Id = revisions.Id;

CREATE UNIQUE INDEX [IX_content_revisions_ContentId_Version] ON [content_revisions] ([ContentId], [Version]);

CREATE INDEX [IX_content_assessments_Status] ON [content_assessments] ([Status]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261121164154_AddAssessmentMetadataAndUniqueRevisionIndex', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
ALTER TABLE [content_lessons] ADD [SourceLicense] nvarchar(255) NULL;

ALTER TABLE [content_lessons] ADD [SourceName] nvarchar(255) NULL;

ALTER TABLE [content_lessons] ADD [SourceUrl] nvarchar(500) NULL;

ALTER TABLE [content_lesson_videos] ADD [AttributionText] nvarchar(500) NULL;

ALTER TABLE [content_lesson_videos] ADD [ChannelName] nvarchar(255) NULL;

ALTER TABLE [content_lesson_videos] ADD [IsPrimary] bit NOT NULL DEFAULT CAST(0 AS bit);

ALTER TABLE [content_lesson_videos] ADD [LastVerifiedAt] datetimeoffset NULL;

ALTER TABLE [content_chapters] ADD [SourceName] nvarchar(255) NULL;

ALTER TABLE [content_chapters] ADD [SourceUrl] nvarchar(500) NULL;

ALTER TABLE [content_chapters] ADD [Status] nvarchar(32) NOT NULL DEFAULT N'published';

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261122073548_AddCurriculumHierarchyAndVideoMetadata', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [system_settings] (
    [Id] nvarchar(64) NOT NULL,
    [Payload] nvarchar(max) NOT NULL,
    [Version] nvarchar(64) NOT NULL,
    [UpdatedBy] nvarchar(128) NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    [RowVersion] rowversion NULL,
    CONSTRAINT [PK_system_settings] PRIMARY KEY ([Id])
);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261124162618_AddSystemSettingsTable', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [user_section_bookmarks] (
    [Id] nvarchar(128) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [LessonId] nvarchar(64) NOT NULL,
    [SubjectId] nvarchar(64) NULL,
    [LessonTitle] nvarchar(256) NULL,
    [SubjectName] nvarchar(256) NULL,
    [SectionId] nvarchar(64) NOT NULL,
    [SectionTitle] nvarchar(256) NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_user_section_bookmarks] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_user_section_bookmarks_content_lessons_LessonId] FOREIGN KEY ([LessonId]) REFERENCES [content_lessons] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_user_section_bookmarks_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id])
);

CREATE TABLE [user_study_notes] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [LessonId] nvarchar(64) NOT NULL,
    [SubjectId] nvarchar(64) NULL,
    [LessonTitle] nvarchar(256) NULL,
    [SubjectName] nvarchar(256) NULL,
    [SectionId] nvarchar(64) NULL,
    [SectionTitle] nvarchar(256) NULL,
    [Content] nvarchar(max) NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_user_study_notes] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_user_study_notes_content_lessons_LessonId] FOREIGN KEY ([LessonId]) REFERENCES [content_lessons] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_user_study_notes_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id])
);

CREATE INDEX [IX_user_section_bookmarks_LessonId] ON [user_section_bookmarks] ([LessonId]);

CREATE UNIQUE INDEX [IX_user_section_bookmarks_UserId_LessonId_SectionId] ON [user_section_bookmarks] ([UserId], [LessonId], [SectionId]);

CREATE INDEX [IX_user_study_notes_LessonId] ON [user_study_notes] ([LessonId]);

CREATE INDEX [IX_user_study_notes_UserId_LessonId] ON [user_study_notes] ([UserId], [LessonId]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261124164959_AddUserNotesAndBookmarksTables', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [catalog_subjects] (
    [Id] nvarchar(64) NOT NULL,
    [Code] nvarchar(32) NOT NULL,
    [Name] nvarchar(128) NOT NULL,
    [Description] nvarchar(1000) NULL,
    [Status] nvarchar(32) NOT NULL DEFAULT N'draft',
    [RowVersion] rowversion NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_catalog_subjects] PRIMARY KEY ([Id])
);

CREATE TABLE [grade_levels] (
    [Id] nvarchar(64) NOT NULL,
    [Code] nvarchar(32) NOT NULL,
    [Name] nvarchar(128) NOT NULL,
    [OrderIndex] int NOT NULL DEFAULT 0,
    [Status] nvarchar(32) NOT NULL DEFAULT N'draft',
    [RowVersion] rowversion NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_grade_levels] PRIMARY KEY ([Id])
);

CREATE TABLE [textbook_series] (
    [Id] nvarchar(64) NOT NULL,
    [Code] nvarchar(64) NOT NULL,
    [Name] nvarchar(200) NOT NULL,
    [Publisher] nvarchar(200) NOT NULL,
    [Description] nvarchar(1000) NULL,
    [Status] nvarchar(32) NOT NULL DEFAULT N'draft',
    [SourceName] nvarchar(256) NULL,
    [SourceUrl] nvarchar(512) NULL,
    [SourceLicense] nvarchar(256) NULL,
    [RowVersion] rowversion NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_textbook_series] PRIMARY KEY ([Id])
);

CREATE TABLE [curricula] (
    [Id] nvarchar(64) NOT NULL,
    [Code] nvarchar(64) NOT NULL,
    [GradeLevelId] nvarchar(64) NOT NULL,
    [SubjectId] nvarchar(64) NOT NULL,
    [Name] nvarchar(200) NOT NULL,
    [Framework] nvarchar(128) NOT NULL,
    [AcademicYearFrom] int NULL,
    [AcademicYearTo] int NULL,
    [Status] nvarchar(32) NOT NULL DEFAULT N'draft',
    [SourceName] nvarchar(256) NULL,
    [SourceUrl] nvarchar(512) NULL,
    [SourceLicense] nvarchar(256) NULL,
    [RowVersion] rowversion NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_curricula] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_curricula_catalog_subjects_SubjectId] FOREIGN KEY ([SubjectId]) REFERENCES [catalog_subjects] ([Id]) ON DELETE NO ACTION,
    CONSTRAINT [FK_curricula_grade_levels_GradeLevelId] FOREIGN KEY ([GradeLevelId]) REFERENCES [grade_levels] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [curriculum_editions] (
    [Id] nvarchar(64) NOT NULL,
    [Code] nvarchar(64) NOT NULL,
    [CurriculumId] nvarchar(64) NOT NULL,
    [TextbookSeriesId] nvarchar(64) NULL,
    [EditionName] nvarchar(200) NOT NULL,
    [Volume] nvarchar(64) NULL,
    [Version] nvarchar(64) NULL,
    [PublicationYear] int NULL,
    [Status] nvarchar(32) NOT NULL DEFAULT N'draft',
    [SourceName] nvarchar(256) NULL,
    [SourceUrl] nvarchar(512) NULL,
    [SourceLicense] nvarchar(256) NULL,
    [ReviewedBy] nvarchar(64) NULL,
    [ReviewedAt] datetimeoffset NULL,
    [RowVersion] rowversion NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_curriculum_editions] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_curriculum_editions_curricula_CurriculumId] FOREIGN KEY ([CurriculumId]) REFERENCES [curricula] ([Id]) ON DELETE NO ACTION,
    CONSTRAINT [FK_curriculum_editions_textbook_series_TextbookSeriesId] FOREIGN KEY ([TextbookSeriesId]) REFERENCES [textbook_series] ([Id]) ON DELETE NO ACTION
);

CREATE UNIQUE INDEX [IX_catalog_subjects_Code] ON [catalog_subjects] ([Code]);

CREATE INDEX [IX_catalog_subjects_Status_Name] ON [catalog_subjects] ([Status], [Name]);

CREATE UNIQUE INDEX [IX_curricula_Code] ON [curricula] ([Code]);

CREATE UNIQUE INDEX [IX_curricula_GradeLevelId_SubjectId_Framework_AcademicYearFrom_AcademicYearTo] ON [curricula] ([GradeLevelId], [SubjectId], [Framework], [AcademicYearFrom], [AcademicYearTo]) WHERE [Status] <> 'archived';

CREATE INDEX [IX_curricula_SubjectId] ON [curricula] ([SubjectId]);

CREATE UNIQUE INDEX [IX_curriculum_editions_Code] ON [curriculum_editions] ([Code]);

CREATE UNIQUE INDEX [IX_curriculum_editions_CurriculumId_TextbookSeriesId_Version_Volume_PublicationYear] ON [curriculum_editions] ([CurriculumId], [TextbookSeriesId], [Version], [Volume], [PublicationYear]) WHERE [Status] <> 'archived';

CREATE INDEX [IX_curriculum_editions_TextbookSeriesId] ON [curriculum_editions] ([TextbookSeriesId]);

CREATE UNIQUE INDEX [IX_grade_levels_Code] ON [grade_levels] ([Code]);

CREATE INDEX [IX_grade_levels_Status_OrderIndex] ON [grade_levels] ([Status], [OrderIndex]);

CREATE UNIQUE INDEX [IX_textbook_series_Code] ON [textbook_series] ([Code]);

CREATE INDEX [IX_textbook_series_Status_Name] ON [textbook_series] ([Status], [Name]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261125023144_AddMultiSubjectCatalogFoundations', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
ALTER TABLE [content_lessons] ADD [Code] nvarchar(64) NULL;

ALTER TABLE [content_lessons] ADD [RowVersion] rowversion NOT NULL;

DECLARE @var1 nvarchar(max);
SELECT @var1 = QUOTENAME([d].[name])
FROM [sys].[default_constraints] [d]
INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
WHERE ([d].[parent_object_id] = OBJECT_ID(N'[content_chapters]') AND [c].[name] = N'SubjectId');
IF @var1 IS NOT NULL EXEC(N'ALTER TABLE [content_chapters] DROP CONSTRAINT ' + @var1 + ';');
ALTER TABLE [content_chapters] ALTER COLUMN [SubjectId] nvarchar(64) NULL;

ALTER TABLE [content_chapters] ADD [Code] nvarchar(64) NULL;

ALTER TABLE [content_chapters] ADD [CurriculumEditionId] nvarchar(64) NULL;

ALTER TABLE [content_chapters] ADD [RowVersion] rowversion NOT NULL;

CREATE UNIQUE INDEX [IX_content_lessons_ChapterId_Code] ON [content_lessons] ([ChapterId], [Code]) WHERE [Code] IS NOT NULL AND [Status] <> 'archived';

CREATE UNIQUE INDEX [IX_content_lessons_ChapterId_Slug] ON [content_lessons] ([ChapterId], [Slug]) WHERE [Status] <> 'archived';

CREATE INDEX [IX_content_chapters_CurriculumEditionId] ON [content_chapters] ([CurriculumEditionId]);

CREATE UNIQUE INDEX [IX_content_chapters_CurriculumEditionId_Code] ON [content_chapters] ([CurriculumEditionId], [Code]) WHERE [CurriculumEditionId] IS NOT NULL AND [Code] IS NOT NULL AND [Status] <> 'archived';

ALTER TABLE [content_chapters] ADD CONSTRAINT [FK_content_chapters_curriculum_editions_CurriculumEditionId] FOREIGN KEY ([CurriculumEditionId]) REFERENCES [curriculum_editions] ([Id]) ON DELETE NO ACTION;

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261125134024_AddCurriculumLifecycleChaptersLessons', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
ALTER TABLE [content_revisions] ADD [SnapshotSchemaVersion] int NOT NULL DEFAULT 1;

CREATE TABLE [knowledge_units] (
    [Id] nvarchar(64) NOT NULL,
    [CurriculumId] nvarchar(64) NOT NULL,
    [Code] nvarchar(64) NOT NULL,
    [Title] nvarchar(256) NOT NULL,
    [Description] nvarchar(2000) NULL,
    [Status] nvarchar(32) NOT NULL DEFAULT N'draft',
    [SourceName] nvarchar(256) NULL,
    [SourceUrl] nvarchar(512) NULL,
    [SourceLicense] nvarchar(256) NULL,
    [ReviewedBy] nvarchar(64) NULL,
    [ReviewedAt] datetimeoffset NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_knowledge_units] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_knowledge_units_curricula_CurriculumId] FOREIGN KEY ([CurriculumId]) REFERENCES [curricula] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [learning_objectives] (
    [Id] nvarchar(64) NOT NULL,
    [CurriculumId] nvarchar(64) NOT NULL,
    [Code] nvarchar(64) NOT NULL,
    [Title] nvarchar(256) NOT NULL,
    [Description] nvarchar(2000) NULL,
    [CognitiveLevel] nvarchar(64) NULL,
    [Status] nvarchar(32) NOT NULL DEFAULT N'draft',
    [SourceName] nvarchar(256) NULL,
    [SourceUrl] nvarchar(512) NULL,
    [SourceLicense] nvarchar(256) NULL,
    [ReviewedBy] nvarchar(64) NULL,
    [ReviewedAt] datetimeoffset NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_learning_objectives] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_learning_objectives_curricula_CurriculumId] FOREIGN KEY ([CurriculumId]) REFERENCES [curricula] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [lesson_content_blocks] (
    [Id] nvarchar(64) NOT NULL,
    [LessonId] nvarchar(64) NOT NULL,
    [BlockType] nvarchar(32) NOT NULL,
    [SchemaVersion] int NOT NULL DEFAULT 1,
    [PayloadJson] nvarchar(max) NOT NULL,
    [OrderIndex] int NOT NULL,
    [Status] nvarchar(32) NOT NULL DEFAULT N'draft',
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_lesson_content_blocks] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_lesson_content_blocks_content_lessons_LessonId] FOREIGN KEY ([LessonId]) REFERENCES [content_lessons] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [lesson_prerequisites] (
    [Id] nvarchar(64) NOT NULL,
    [LessonId] nvarchar(64) NOT NULL,
    [PrerequisiteLessonId] nvarchar(64) NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_lesson_prerequisites] PRIMARY KEY ([Id]),
    CONSTRAINT [CK_lesson_prerequisites_no_self] CHECK ([LessonId] <> [PrerequisiteLessonId]),
    CONSTRAINT [FK_lesson_prerequisites_content_lessons_LessonId] FOREIGN KEY ([LessonId]) REFERENCES [content_lessons] ([Id]) ON DELETE NO ACTION,
    CONSTRAINT [FK_lesson_prerequisites_content_lessons_PrerequisiteLessonId] FOREIGN KEY ([PrerequisiteLessonId]) REFERENCES [content_lessons] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [skills] (
    [Id] nvarchar(64) NOT NULL,
    [CurriculumId] nvarchar(64) NOT NULL,
    [Code] nvarchar(64) NOT NULL,
    [Title] nvarchar(256) NOT NULL,
    [Description] nvarchar(2000) NULL,
    [Status] nvarchar(32) NOT NULL DEFAULT N'draft',
    [SourceName] nvarchar(256) NULL,
    [SourceUrl] nvarchar(512) NULL,
    [SourceLicense] nvarchar(256) NULL,
    [ReviewedBy] nvarchar(64) NULL,
    [ReviewedAt] datetimeoffset NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_skills] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_skills_curricula_CurriculumId] FOREIGN KEY ([CurriculumId]) REFERENCES [curricula] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [lesson_knowledge_units] (
    [Id] nvarchar(64) NOT NULL,
    [LessonId] nvarchar(64) NOT NULL,
    [KnowledgeUnitId] nvarchar(64) NOT NULL,
    [OrderIndex] int NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_lesson_knowledge_units] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_lesson_knowledge_units_content_lessons_LessonId] FOREIGN KEY ([LessonId]) REFERENCES [content_lessons] ([Id]) ON DELETE NO ACTION,
    CONSTRAINT [FK_lesson_knowledge_units_knowledge_units_KnowledgeUnitId] FOREIGN KEY ([KnowledgeUnitId]) REFERENCES [knowledge_units] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [lesson_objectives] (
    [Id] nvarchar(64) NOT NULL,
    [LessonId] nvarchar(64) NOT NULL,
    [ObjectiveId] nvarchar(64) NOT NULL,
    [OrderIndex] int NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_lesson_objectives] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_lesson_objectives_content_lessons_LessonId] FOREIGN KEY ([LessonId]) REFERENCES [content_lessons] ([Id]) ON DELETE NO ACTION,
    CONSTRAINT [FK_lesson_objectives_learning_objectives_ObjectiveId] FOREIGN KEY ([ObjectiveId]) REFERENCES [learning_objectives] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [lesson_skills] (
    [Id] nvarchar(64) NOT NULL,
    [LessonId] nvarchar(64) NOT NULL,
    [SkillId] nvarchar(64) NOT NULL,
    [OrderIndex] int NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_lesson_skills] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_lesson_skills_content_lessons_LessonId] FOREIGN KEY ([LessonId]) REFERENCES [content_lessons] ([Id]) ON DELETE NO ACTION,
    CONSTRAINT [FK_lesson_skills_skills_SkillId] FOREIGN KEY ([SkillId]) REFERENCES [skills] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [question_skills] (
    [Id] nvarchar(64) NOT NULL,
    [QuestionId] nvarchar(64) NOT NULL,
    [SkillId] nvarchar(64) NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_question_skills] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_question_skills_content_questions_QuestionId] FOREIGN KEY ([QuestionId]) REFERENCES [content_questions] ([Id]) ON DELETE NO ACTION,
    CONSTRAINT [FK_question_skills_skills_SkillId] FOREIGN KEY ([SkillId]) REFERENCES [skills] ([Id]) ON DELETE NO ACTION
);

CREATE UNIQUE INDEX [IX_knowledge_units_CurriculumId_Code] ON [knowledge_units] ([CurriculumId], [Code]) WHERE [Status] <> 'archived';

CREATE UNIQUE INDEX [IX_learning_objectives_CurriculumId_Code] ON [learning_objectives] ([CurriculumId], [Code]) WHERE [Status] <> 'archived';

CREATE UNIQUE INDEX [IX_lesson_content_blocks_LessonId_OrderIndex] ON [lesson_content_blocks] ([LessonId], [OrderIndex]) WHERE [Status] <> 'archived';

CREATE INDEX [IX_lesson_content_blocks_LessonId_Status_OrderIndex] ON [lesson_content_blocks] ([LessonId], [Status], [OrderIndex]);

CREATE INDEX [IX_lesson_knowledge_units_KnowledgeUnitId] ON [lesson_knowledge_units] ([KnowledgeUnitId]);

CREATE UNIQUE INDEX [IX_lesson_knowledge_units_LessonId_KnowledgeUnitId] ON [lesson_knowledge_units] ([LessonId], [KnowledgeUnitId]);

CREATE UNIQUE INDEX [IX_lesson_objectives_LessonId_ObjectiveId] ON [lesson_objectives] ([LessonId], [ObjectiveId]);

CREATE INDEX [IX_lesson_objectives_ObjectiveId] ON [lesson_objectives] ([ObjectiveId]);

CREATE UNIQUE INDEX [IX_lesson_prerequisites_LessonId_PrerequisiteLessonId] ON [lesson_prerequisites] ([LessonId], [PrerequisiteLessonId]);

CREATE INDEX [IX_lesson_prerequisites_PrerequisiteLessonId] ON [lesson_prerequisites] ([PrerequisiteLessonId]);

CREATE UNIQUE INDEX [IX_lesson_skills_LessonId_SkillId] ON [lesson_skills] ([LessonId], [SkillId]);

CREATE INDEX [IX_lesson_skills_SkillId] ON [lesson_skills] ([SkillId]);

CREATE UNIQUE INDEX [IX_question_skills_QuestionId_SkillId] ON [question_skills] ([QuestionId], [SkillId]);

CREATE INDEX [IX_question_skills_SkillId] ON [question_skills] ([SkillId]);

CREATE UNIQUE INDEX [IX_skills_CurriculumId_Code] ON [skills] ([CurriculumId], [Code]) WHERE [Status] <> 'archived';

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261126100005_AddValidatedLessonComposition', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
ALTER TABLE [content_lesson_videos] ADD [ArchivedAt] datetimeoffset NULL;

ALTER TABLE [content_lesson_videos] ADD [ArchivedBy] nvarchar(64) NULL;

ALTER TABLE [content_lesson_videos] ADD [Checksum] nvarchar(128) NULL;

ALTER TABLE [content_lesson_videos] ADD [CreatedBy] nvarchar(64) NULL;

ALTER TABLE [content_lesson_videos] ADD [IsArchived] bit NOT NULL DEFAULT CAST(0 AS bit);

ALTER TABLE [content_lesson_videos] ADD [MimeType] nvarchar(128) NULL;

ALTER TABLE [content_lesson_videos] ADD [RejectionReason] nvarchar(1000) NULL;

ALTER TABLE [content_lesson_videos] ADD [ResourceType] nvarchar(32) NOT NULL DEFAULT N'video';

ALTER TABLE [content_lesson_videos] ADD [ReviewedAt] datetimeoffset NULL;

ALTER TABLE [content_lesson_videos] ADD [ReviewedBy] nvarchar(64) NULL;

ALTER TABLE [content_lesson_videos] ADD [RowVersion] rowversion NOT NULL;

ALTER TABLE [content_lesson_videos] ADD [SourceLicense] nvarchar(255) NULL;

ALTER TABLE [content_lesson_videos] ADD [SourceName] nvarchar(255) NULL;

ALTER TABLE [content_lesson_videos] ADD [Status] nvarchar(32) NOT NULL DEFAULT N'draft';

ALTER TABLE [content_lesson_videos] ADD [StorageKey] nvarchar(500) NULL;

CREATE INDEX [IX_content_lesson_videos_LessonId_IsArchived_SortOrder] ON [content_lesson_videos] ([LessonId], [IsArchived], [SortOrder]);

CREATE INDEX [IX_content_lesson_videos_LessonId_ResourceType_Status] ON [content_lesson_videos] ([LessonId], [ResourceType], [Status]);

UPDATE content_lesson_videos
SET ResourceType = 'video',
    Status = CASE
        WHEN IsPublished = 1 AND VerificationStatus = 'verified' THEN 'published'
        WHEN VerificationStatus = 'verified' THEN 'verified'
        WHEN VerificationStatus = 'rejected' THEN 'rejected'
        ELSE 'draft'
    END;

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261126125233_AddGeneralizedLessonResources', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
ALTER TABLE [content_questions] ADD [ContentFingerprint] nvarchar(128) NULL;

ALTER TABLE [content_questions] ADD [QuestionKey] nvarchar(64) NULL;

ALTER TABLE [content_questions] ADD [RowVersion] rowversion NOT NULL;

ALTER TABLE [content_assessments] ADD [RowVersion] rowversion NOT NULL;

ALTER TABLE [assessment_attempts] ADD [FinalizedAt] datetimeoffset NULL;

ALTER TABLE [assessment_attempts] ADD [IsFinalized] bit NOT NULL DEFAULT CAST(0 AS bit);

ALTER TABLE [assessment_attempts] ADD [RowVersion] rowversion NOT NULL;

CREATE TABLE [assessment_questions] (
    [Id] nvarchar(64) NOT NULL,
    [AssessmentId] nvarchar(64) NOT NULL,
    [QuestionId] nvarchar(64) NOT NULL,
    [OrderIndex] int NOT NULL DEFAULT 1,
    [PinnedVersion] int NOT NULL DEFAULT 1,
    [PinnedFingerprint] nvarchar(128) NULL,
    [PinnedQuestionType] nvarchar(32) NULL,
    [PinnedOptionsJson] nvarchar(max) NULL,
    [PinnedCorrectAnswer] nvarchar(max) NULL,
    [Points] int NOT NULL DEFAULT 1,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_assessment_questions] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_assessment_questions_content_assessments_AssessmentId] FOREIGN KEY ([AssessmentId]) REFERENCES [content_assessments] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_assessment_questions_content_questions_QuestionId] FOREIGN KEY ([QuestionId]) REFERENCES [content_questions] ([Id]) ON DELETE NO ACTION
);

CREATE UNIQUE INDEX [IX_content_questions_QuestionKey] ON [content_questions] ([QuestionKey]) WHERE [QuestionKey] IS NOT NULL;

CREATE INDEX [IX_content_questions_SubjectId_ContentFingerprint_IsDeleted] ON [content_questions] ([SubjectId], [ContentFingerprint], [IsDeleted]);

CREATE INDEX [IX_assessment_questions_AssessmentId_OrderIndex] ON [assessment_questions] ([AssessmentId], [OrderIndex]);

CREATE UNIQUE INDEX [IX_assessment_questions_AssessmentId_QuestionId] ON [assessment_questions] ([AssessmentId], [QuestionId]);

CREATE INDEX [IX_assessment_questions_QuestionId] ON [assessment_questions] ([QuestionId]);

UPDATE content_questions
SET QuestionKey = LEFT(CONCAT('qkey_', Id), 64)
WHERE QuestionKey IS NULL;

UPDATE assessment_attempts
SET IsFinalized = 1,
    FinalizedAt = COALESCE(CompletedAt, LastActivityAt)
WHERE CompletionStatus = 'completed' AND IsFinalized = 0;

INSERT INTO assessment_questions (Id, AssessmentId, QuestionId, OrderIndex, PinnedVersion, PinnedFingerprint, Points, CreatedAt)
SELECT LEFT(CONCAT('aq_', q.Id), 64), q.AssessmentId, q.Id, q.OrderIndex, q.Version, q.ContentFingerprint, 1, q.CreatedAt
FROM content_questions q
INNER JOIN content_assessments a ON a.Id = q.AssessmentId
WHERE q.AssessmentId IS NOT NULL AND q.IsDeleted = 0
  AND NOT EXISTS (SELECT 1 FROM assessment_questions aq WHERE aq.AssessmentId = q.AssessmentId AND aq.QuestionId = q.Id);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261126142439_AddQuestionMappingAndAssessmentIntegrity', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [support_tickets] (
    [Id] nvarchar(64) NOT NULL,
    [TicketCode] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [Subject] nvarchar(200) NOT NULL,
    [Category] nvarchar(40) NOT NULL,
    [Priority] nvarchar(20) NOT NULL,
    [Status] nvarchar(32) NOT NULL,
    [AssignedToUserId] nvarchar(64) NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    [ResolvedAt] datetimeoffset NULL,
    [ClosedAt] datetimeoffset NULL,
    CONSTRAINT [PK_support_tickets] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_support_tickets_users_AssignedToUserId] FOREIGN KEY ([AssignedToUserId]) REFERENCES [users] ([Id]) ON DELETE SET NULL,
    CONSTRAINT [FK_support_tickets_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [support_ticket_messages] (
    [Id] nvarchar(64) NOT NULL,
    [TicketId] nvarchar(64) NOT NULL,
    [SenderUserId] nvarchar(64) NOT NULL,
    [SenderRole] nvarchar(32) NOT NULL,
    [Body] nvarchar(4000) NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_support_ticket_messages] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_support_ticket_messages_support_tickets_TicketId] FOREIGN KEY ([TicketId]) REFERENCES [support_tickets] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_support_ticket_messages_users_SenderUserId] FOREIGN KEY ([SenderUserId]) REFERENCES [users] ([Id]) ON DELETE NO ACTION
);

CREATE INDEX [IX_support_ticket_messages_SenderUserId] ON [support_ticket_messages] ([SenderUserId]);

CREATE INDEX [IX_support_ticket_messages_TicketId_CreatedAt] ON [support_ticket_messages] ([TicketId], [CreatedAt]);

CREATE INDEX [IX_support_tickets_AssignedToUserId] ON [support_tickets] ([AssignedToUserId]);

CREATE INDEX [IX_support_tickets_Status_Priority_UpdatedAt] ON [support_tickets] ([Status], [Priority], [UpdatedAt]);

CREATE UNIQUE INDEX [IX_support_tickets_TicketCode] ON [support_tickets] ([TicketCode]);

CREATE INDEX [IX_support_tickets_UserId_Status] ON [support_tickets] ([UserId], [Status]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261127164144_AddSupportCenterTickets', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
ALTER TABLE [support_ticket_messages] ADD [ClientMessageId] nvarchar(64) NULL;

CREATE UNIQUE INDEX [IX_support_ticket_messages_TicketId_SenderUserId_ClientMessageId] ON [support_ticket_messages] ([TicketId], [SenderUserId], [ClientMessageId]) WHERE [ClientMessageId] IS NOT NULL;

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261127174103_AddSupportCenterClientMessageId', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [ai_knowledge_sources] (
    [Id] nvarchar(64) NOT NULL,
    [Title] nvarchar(200) NOT NULL,
    [SourceType] nvarchar(32) NOT NULL,
    [SourceRefId] nvarchar(64) NOT NULL,
    [ChapterCode] nvarchar(32) NULL,
    [Status] nvarchar(32) NOT NULL,
    [ChunkCount] int NOT NULL,
    [LastIndexedAt] datetimeoffset NULL,
    [LastError] nvarchar(500) NULL,
    [CreatedByUserId] nvarchar(64) NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_ai_knowledge_sources] PRIMARY KEY ([Id])
);

CREATE TABLE [content_error_reports] (
    [Id] nvarchar(64) NOT NULL,
    [ReportCode] nvarchar(32) NOT NULL,
    [TargetType] nvarchar(40) NOT NULL,
    [TargetId] nvarchar(64) NULL,
    [Title] nvarchar(200) NOT NULL,
    [Description] nvarchar(2000) NOT NULL,
    [Severity] nvarchar(20) NOT NULL,
    [Classification] nvarchar(40) NOT NULL,
    [Status] nvarchar(32) NOT NULL,
    [ReportedByUserId] nvarchar(64) NOT NULL,
    [AssignedToUserId] nvarchar(64) NULL,
    [ResolutionNote] nvarchar(1000) NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    [ResolvedAt] datetimeoffset NULL,
    CONSTRAINT [PK_content_error_reports] PRIMARY KEY ([Id])
);

CREATE TABLE [content_materials] (
    [Id] nvarchar(64) NOT NULL,
    [Title] nvarchar(200) NOT NULL,
    [Category] nvarchar(40) NOT NULL,
    [ChapterCode] nvarchar(32) NULL,
    [ChapterTitle] nvarchar(200) NULL,
    [FileName] nvarchar(255) NOT NULL,
    [MimeType] nvarchar(120) NOT NULL,
    [FileSizeBytes] bigint NOT NULL,
    [FileHashSha256] nvarchar(64) NULL,
    [StoragePathOrUrl] nvarchar(500) NOT NULL,
    [Status] nvarchar(32) NOT NULL,
    [CreatedByUserId] nvarchar(64) NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_content_materials] PRIMARY KEY ([Id])
);

CREATE TABLE [ai_knowledge_chunks] (
    [Id] nvarchar(64) NOT NULL,
    [SourceId] nvarchar(64) NOT NULL,
    [ChunkIndex] int NOT NULL,
    [Title] nvarchar(200) NOT NULL,
    [ContentText] nvarchar(max) NOT NULL,
    [TokenEstimate] int NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_ai_knowledge_chunks] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ai_knowledge_chunks_ai_knowledge_sources_SourceId] FOREIGN KEY ([SourceId]) REFERENCES [ai_knowledge_sources] ([Id]) ON DELETE CASCADE
);

CREATE INDEX [IX_ai_knowledge_chunks_SourceId] ON [ai_knowledge_chunks] ([SourceId]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261127191136_AddMath12ContentWorkspace', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [classroom_announcements] (
    [Id] nvarchar(64) NOT NULL,
    [ClassroomId] nvarchar(64) NOT NULL,
    [TeacherId] nvarchar(64) NOT NULL,
    [Title] nvarchar(200) NOT NULL,
    [Body] nvarchar(2000) NOT NULL,
    [IsPinned] bit NOT NULL,
    [AttachmentUrl] nvarchar(500) NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_classroom_announcements] PRIMARY KEY ([Id])
);

CREATE TABLE [classroom_materials] (
    [Id] nvarchar(64) NOT NULL,
    [ClassroomId] nvarchar(64) NOT NULL,
    [TeacherId] nvarchar(64) NOT NULL,
    [Title] nvarchar(200) NOT NULL,
    [Category] nvarchar(40) NOT NULL,
    [FileName] nvarchar(255) NOT NULL,
    [MimeType] nvarchar(120) NOT NULL,
    [FileSizeBytes] bigint NOT NULL,
    [StoragePathOrUrl] nvarchar(500) NOT NULL,
    [IsRevoked] bit NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_classroom_materials] PRIMARY KEY ([Id])
);

CREATE TABLE [teacher_exams] (
    [Id] nvarchar(64) NOT NULL,
    [ClassroomId] nvarchar(64) NOT NULL,
    [TeacherId] nvarchar(64) NOT NULL,
    [SourceAssessmentId] nvarchar(64) NULL,
    [Title] nvarchar(200) NOT NULL,
    [DurationMinutes] int NOT NULL,
    [ShuffleQuestions] bit NOT NULL,
    [OpenAt] datetimeoffset NULL,
    [CloseAt] datetimeoffset NULL,
    [PublishResults] bit NOT NULL,
    [Status] nvarchar(32) NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_teacher_exams] PRIMARY KEY ([Id])
);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261127192818_AddMath12TeacherWorkspace', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
ALTER TABLE [teacher_exams] ADD [LinkedAssignmentId] nvarchar(64) NULL;

ALTER TABLE [content_materials] ADD [ExtractedText] nvarchar(max) NULL;

ALTER TABLE [classroom_materials] ADD [FileHashSha256] nvarchar(64) NULL;

ALTER TABLE [assessment_responses] ADD [IsMistakeResolved] bit NOT NULL DEFAULT CAST(0 AS bit);

CREATE INDEX [IX_teacher_exams_ClassroomId] ON [teacher_exams] ([ClassroomId]);

CREATE INDEX [IX_teacher_exams_LinkedAssignmentId] ON [teacher_exams] ([LinkedAssignmentId]);

CREATE INDEX [IX_teacher_exams_SourceAssessmentId] ON [teacher_exams] ([SourceAssessmentId]);

CREATE INDEX [IX_classroom_materials_ClassroomId] ON [classroom_materials] ([ClassroomId]);

CREATE INDEX [IX_classroom_announcements_ClassroomId] ON [classroom_announcements] ([ClassroomId]);

CREATE UNIQUE INDEX [IX_ai_knowledge_sources_SourceType_SourceRefId] ON [ai_knowledge_sources] ([SourceType], [SourceRefId]);

ALTER TABLE [classroom_announcements] ADD CONSTRAINT [FK_classroom_announcements_classrooms_ClassroomId] FOREIGN KEY ([ClassroomId]) REFERENCES [classrooms] ([Id]) ON DELETE CASCADE;

ALTER TABLE [classroom_materials] ADD CONSTRAINT [FK_classroom_materials_classrooms_ClassroomId] FOREIGN KEY ([ClassroomId]) REFERENCES [classrooms] ([Id]) ON DELETE CASCADE;

ALTER TABLE [teacher_exams] ADD CONSTRAINT [FK_teacher_exams_classrooms_ClassroomId] FOREIGN KEY ([ClassroomId]) REFERENCES [classrooms] ([Id]) ON DELETE CASCADE;

ALTER TABLE [teacher_exams] ADD CONSTRAINT [FK_teacher_exams_content_assessments_SourceAssessmentId] FOREIGN KEY ([SourceAssessmentId]) REFERENCES [content_assessments] ([Id]) ON DELETE SET NULL;

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261128012615_AddRound06IntegrityAndStorage', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [subscription_plans] (
    [Id] nvarchar(32) NOT NULL,
    [Name] nvarchar(64) NOT NULL,
    [PriceVndMonthly] bigint NOT NULL,
    [DailyAiRequestLimit] int NOT NULL,
    [BenefitsJson] nvarchar(max) NOT NULL,
    [IsActive] bit NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_subscription_plans] PRIMARY KEY ([Id])
);

CREATE TABLE [user_subscriptions] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [PlanId] nvarchar(32) NOT NULL,
    [StartsAt] datetimeoffset NOT NULL,
    [ExpiresAt] datetimeoffset NULL,
    [Status] nvarchar(24) NOT NULL,
    [RowVersion] rowversion NULL,
    CONSTRAINT [PK_user_subscriptions] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_user_subscriptions_subscription_plans_PlanId] FOREIGN KEY ([PlanId]) REFERENCES [subscription_plans] ([Id]) ON DELETE NO ACTION,
    CONSTRAINT [FK_user_subscriptions_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id]) ON DELETE CASCADE
);

CREATE TABLE [subscription_requests] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [PlanId] nvarchar(32) NOT NULL,
    [Status] nvarchar(24) NOT NULL,
    [ReviewedBy] nvarchar(max) NULL,
    [ReviewNote] nvarchar(500) NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [ReviewedAt] datetimeoffset NULL,
    CONSTRAINT [PK_subscription_requests] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_subscription_requests_subscription_plans_PlanId] FOREIGN KEY ([PlanId]) REFERENCES [subscription_plans] ([Id]) ON DELETE NO ACTION,
    CONSTRAINT [FK_subscription_requests_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id]) ON DELETE CASCADE
);

CREATE TABLE [subscription_history] (
    [Id] bigint NOT NULL IDENTITY,
    [UserId] nvarchar(64) NOT NULL,
    [FromPlanId] nvarchar(32) NULL,
    [ToPlanId] nvarchar(32) NOT NULL,
    [ActorId] nvarchar(64) NOT NULL,
    [Action] nvarchar(32) NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_subscription_history] PRIMARY KEY ([Id])
);

CREATE UNIQUE INDEX [IX_subscription_plans_Name] ON [subscription_plans] ([Name]) WHERE [Name] IS NOT NULL;

CREATE INDEX [IX_user_subscriptions_UserId_Status_ExpiresAt] ON [user_subscriptions] ([UserId], [Status], [ExpiresAt]);

CREATE INDEX [IX_user_subscriptions_PlanId] ON [user_subscriptions] ([PlanId]);

CREATE INDEX [IX_subscription_requests_UserId_Status] ON [subscription_requests] ([UserId], [Status]);

CREATE INDEX [IX_subscription_requests_PlanId] ON [subscription_requests] ([PlanId]);

CREATE INDEX [IX_subscription_history_UserId_CreatedAt] ON [subscription_history] ([UserId], [CreatedAt]);

IF NOT EXISTS (SELECT 1 FROM subscription_plans WHERE Id='free') INSERT INTO subscription_plans (Id,Name,PriceVndMonthly,DailyAiRequestLimit,BenefitsJson,IsActive,UpdatedAt) VALUES ('free','Free',0,10,N'["10 lượt AI mỗi ngày","Bài học và luyện tập cơ bản"]',1,SYSUTCDATETIME()); IF NOT EXISTS (SELECT 1 FROM subscription_plans WHERE Id='plus') INSERT INTO subscription_plans (Id,Name,PriceVndMonthly,DailyAiRequestLimit,BenefitsJson,IsActive,UpdatedAt) VALUES ('plus','Plus',49000,50,N'["50 lượt AI mỗi ngày","Phân tích điểm yếu"]',1,SYSUTCDATETIME()); IF NOT EXISTS (SELECT 1 FROM subscription_plans WHERE Id='premium') INSERT INTO subscription_plans (Id,Name,PriceVndMonthly,DailyAiRequestLimit,BenefitsJson,IsActive,UpdatedAt) VALUES ('premium','Premium',99000,200,N'["200 lượt AI mỗi ngày","Quyền lợi học tập nâng cao"]',1,SYSUTCDATETIME());

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261130100000_AddSubscriptions', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [wallets] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [BalanceVnd] decimal(19,0) NOT NULL,
    [TotalDepositedVnd] decimal(19,0) NOT NULL,
    [TotalSpentVnd] decimal(19,0) NOT NULL,
    [RowVersion] rowversion NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_wallets] PRIMARY KEY ([Id]),
    CONSTRAINT [CK_wallets_BalanceVnd_NonNegative] CHECK ([BalanceVnd] >= 0),
    CONSTRAINT [FK_wallets_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [payment_orders] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [Purpose] nvarchar(32) NOT NULL,
    [IdempotencyKey] nvarchar(128) NOT NULL,
    [AmountVnd] decimal(19,0) NOT NULL,
    [BankBinSnapshot] nvarchar(16) NOT NULL,
    [AccountNumberSnapshot] nvarchar(32) NOT NULL,
    [AccountHolderSnapshot] nvarchar(128) NOT NULL,
    [TransferReference] nvarchar(32) NOT NULL,
    [Status] nvarchar(32) NOT NULL,
    [BankTransactionReference] nvarchar(128) NULL,
    [ReviewNote] nvarchar(500) NULL,
    [ReviewedBy] nvarchar(64) NULL,
    [ExpiresAt] datetimeoffset NOT NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [ReviewedAt] datetimeoffset NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_payment_orders] PRIMARY KEY ([Id]),
    CONSTRAINT [CK_payment_orders_AmountVnd_Positive] CHECK ([AmountVnd] > 0),
    CONSTRAINT [FK_payment_orders_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [wallet_transactions] (
    [Id] bigint NOT NULL IDENTITY,
    [WalletId] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [Type] nvarchar(24) NOT NULL,
    [AmountVnd] decimal(19,0) NOT NULL,
    [BalanceAfterVnd] decimal(19,0) NOT NULL,
    [Reference] nvarchar(96) NOT NULL,
    [Description] nvarchar(500) NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_wallet_transactions] PRIMARY KEY ([Id]),
    CONSTRAINT [CK_wallet_transactions_AmountVnd_Positive] CHECK ([AmountVnd] > 0),
    CONSTRAINT [FK_wallet_transactions_wallets_WalletId] FOREIGN KEY ([WalletId]) REFERENCES [wallets] ([Id]) ON DELETE NO ACTION,
    CONSTRAINT [FK_wallet_transactions_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id]) ON DELETE NO ACTION
);

CREATE TABLE [bank_account_configs] (
    [Id] int NOT NULL,
    [BankBin] nvarchar(16) NOT NULL,
    [AccountNumber] nvarchar(32) NOT NULL,
    [AccountHolder] nvarchar(128) NOT NULL,
    [IsActive] bit NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_bank_account_configs] PRIMARY KEY ([Id]),
    CONSTRAINT [CK_bank_account_configs_Singleton] CHECK ([Id] = 1)
);

CREATE TABLE [financial_audit_logs] (
    [Id] bigint NOT NULL IDENTITY,
    [ActorId] nvarchar(64) NOT NULL,
    [Action] nvarchar(64) NOT NULL,
    [EntityId] nvarchar(64) NOT NULL,
    [Detail] nvarchar(1000) NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_financial_audit_logs] PRIMARY KEY ([Id])
);

CREATE UNIQUE INDEX [IX_wallets_UserId] ON [wallets] ([UserId]) WHERE [UserId] IS NOT NULL;

CREATE UNIQUE INDEX [IX_payment_orders_TransferReference] ON [payment_orders] ([TransferReference]) WHERE [TransferReference] IS NOT NULL;

CREATE UNIQUE INDEX [IX_payment_orders_UserId_IdempotencyKey] ON [payment_orders] ([UserId], [IdempotencyKey]) WHERE [UserId] IS NOT NULL AND [IdempotencyKey] IS NOT NULL;

CREATE UNIQUE INDEX [IX_payment_orders_BankTransactionReference] ON [payment_orders] ([BankTransactionReference]) WHERE [BankTransactionReference] IS NOT NULL;

CREATE INDEX [IX_payment_orders_UserId_CreatedAt] ON [payment_orders] ([UserId], [CreatedAt]);

CREATE UNIQUE INDEX [IX_wallet_transactions_Reference] ON [wallet_transactions] ([Reference]) WHERE [Reference] IS NOT NULL;

CREATE INDEX [IX_wallet_transactions_UserId_CreatedAt] ON [wallet_transactions] ([UserId], [CreatedAt]);

CREATE INDEX [IX_financial_audit_logs_EntityId_CreatedAt] ON [financial_audit_logs] ([EntityId], [CreatedAt]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261204100000_AddWalletAndPaymentOrders', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
ALTER TABLE [payment_orders] ADD [PlanIdSnapshot] nvarchar(32) NULL;

ALTER TABLE [payment_orders] ADD [DurationDaysSnapshot] int NULL;

ALTER TABLE [payment_orders] ADD [BenefitsJsonSnapshot] nvarchar(max) NULL;

ALTER TABLE [payment_orders] ADD [PaymentSnapshot] nvarchar(max) NULL;

ALTER TABLE [payment_orders] ADD [LateTransferReference] nvarchar(128) NULL;

ALTER TABLE [payment_orders] ADD [LateTransferAmountVnd] decimal(19,0) NULL;

ALTER TABLE [payment_orders] ADD [LateTransferEvidence] nvarchar(1000) NULL;

ALTER TABLE [payment_orders] ADD [LateTransferResolution] nvarchar(40) NULL;

ALTER TABLE [payment_orders] ADD [LateTransferResolvedBy] nvarchar(64) NULL;

ALTER TABLE [payment_orders] ADD [LateTransferRecordedAt] datetimeoffset NULL;

ALTER TABLE [payment_orders] ADD [LateTransferResolvedAt] datetimeoffset NULL;

ALTER TABLE [user_subscriptions] ADD [PurchaseId] nvarchar(64) NULL;

ALTER TABLE [user_subscriptions] ADD [BenefitsSnapshotJson] nvarchar(max) NULL;

CREATE TABLE [subscription_purchases] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [PlanId] nvarchar(32) NOT NULL,
    [PaymentOrderId] nvarchar(64) NOT NULL,
    [PaymentMethod] nvarchar(24) NOT NULL,
    [AmountVnd] decimal(19,0) NOT NULL,
    [DurationDays] int NOT NULL,
    [BenefitsJson] nvarchar(max) NOT NULL,
    [SubscriptionId] nvarchar(64) NOT NULL,
    [PurchasedAt] datetimeoffset NOT NULL,
    CONSTRAINT [PK_subscription_purchases] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_subscription_purchases_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id]) ON DELETE NO ACTION,
    CONSTRAINT [FK_subscription_purchases_subscription_plans_PlanId] FOREIGN KEY ([PlanId]) REFERENCES [subscription_plans] ([Id]) ON DELETE NO ACTION
);

CREATE UNIQUE INDEX [IX_payment_orders_LateTransferReference] ON [payment_orders] ([LateTransferReference]) WHERE [LateTransferReference] IS NOT NULL;

CREATE UNIQUE INDEX [IX_subscription_purchases_PaymentOrderId] ON [subscription_purchases] ([PaymentOrderId]) WHERE [PaymentOrderId] IS NOT NULL;

CREATE INDEX [IX_subscription_purchases_UserId_PurchasedAt] ON [subscription_purchases] ([UserId], [PurchasedAt]);

CREATE INDEX [IX_subscription_purchases_PlanId] ON [subscription_purchases] ([PlanId]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261204110000_AddSubscriptionCheckoutAndReconciliation', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [refund_requests] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [PaymentOrderId] nvarchar(64) NOT NULL,
    [AmountVnd] bigint NOT NULL,
    [Destination] nvarchar(32) NOT NULL,
    [Reason] nvarchar(500) NOT NULL,
    [Status] nvarchar(32) NOT NULL,
    [IdempotencyKey] nvarchar(128) NOT NULL,
    [ReviewerId] nvarchar(64) NULL,
    [ReviewNote] nvarchar(500) NULL,
    [BankRefundEvidenceRef] nvarchar(128) NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [UpdatedAt] datetimeoffset NOT NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_refund_requests] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_refund_requests_payment_orders_PaymentOrderId] FOREIGN KEY ([PaymentOrderId]) REFERENCES [payment_orders] ([Id]) ON DELETE NO ACTION
);

CREATE UNIQUE INDEX [IX_refund_requests_UserId_IdempotencyKey] ON [refund_requests] ([UserId], [IdempotencyKey]) WHERE [UserId] IS NOT NULL AND [IdempotencyKey] IS NOT NULL;

CREATE INDEX [IX_refund_requests_PaymentOrderId] ON [refund_requests] ([PaymentOrderId]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261205100000_AddRefundRequestsFoundation', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [teacher_courses] (
    [Id] nvarchar(64) NOT NULL,
    [TeacherId] nvarchar(64) NOT NULL,
    [Title] nvarchar(200) NOT NULL,
    [Description] nvarchar(2000) NOT NULL,
    [Subject] nvarchar(100) NOT NULL,
    [Grade] nvarchar(32) NOT NULL,
    [PriceVnd] decimal(18,0) NOT NULL,
    [Status] nvarchar(32) NOT NULL,
    [RejectionReason] nvarchar(1000) NULL,
    [SubmittedAt] datetime2 NULL,
    [ReviewedAt] datetime2 NULL,
    [ReviewedBy] nvarchar(64) NULL,
    [PublishedAt] datetime2 NULL,
    [CreatedAt] datetime2 NOT NULL,
    [UpdatedAt] datetime2 NOT NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_teacher_courses] PRIMARY KEY ([Id])
);

CREATE INDEX [IX_teacher_courses_Status] ON [teacher_courses] ([Status]);

CREATE INDEX [IX_teacher_courses_TeacherId] ON [teacher_courses] ([TeacherId]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261206155921_AddTeacherCoursesApproval', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE INDEX [IX_refund_requests_PaymentOrderId_Status] ON [refund_requests] ([PaymentOrderId], [Status]);

ALTER TABLE [refund_requests] ADD CONSTRAINT [CK_refund_requests_AmountVnd_Positive] CHECK ([AmountVnd] > 0);

ALTER TABLE [refund_requests] ADD CONSTRAINT [CK_refund_requests_Status_Allowed] CHECK ([Status] IN ('pending_policy_gate', 'rejected', 'completed'));

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261207023012_RM00_RefundTableConstraints', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;

IF OBJECT_ID(N'dbo.user_study_notes_archive', N'U') IS NOT NULL
    THROW 51000, 'The archived study-notes table already exists; migration stopped to preserve data.', 1;
IF OBJECT_ID(N'dbo.user_study_notes', N'U') IS NOT NULL
    EXEC sys.sp_rename N'dbo.user_study_notes', N'user_study_notes_archive';

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261208162226_RemoveStudentNotes', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [course_enrollments] (
    [Id] bigint NOT NULL IDENTITY,
    [CourseId] nvarchar(64) NOT NULL,
    [StudentId] nvarchar(64) NOT NULL,
    [TeacherId] nvarchar(64) NOT NULL,
    [TuitionVnd] decimal(19,0) NOT NULL,
    [Status] nvarchar(24) NOT NULL,
    [EnrolledAt] datetimeoffset NOT NULL,
    [ResolvedAt] datetimeoffset NULL,
    CONSTRAINT [PK_course_enrollments] PRIMARY KEY ([Id]),
    CONSTRAINT [CK_course_enrollments_Status_Allowed] CHECK ([Status] IN ('active','settled','refunded')),
    CONSTRAINT [CK_course_enrollments_TuitionVnd_NonNegative] CHECK ([TuitionVnd] >= 0),
    CONSTRAINT [FK_course_enrollments_teacher_courses_CourseId] FOREIGN KEY ([CourseId]) REFERENCES [teacher_courses] ([Id]) ON DELETE NO ACTION,
    CONSTRAINT [FK_course_enrollments_users_StudentId] FOREIGN KEY ([StudentId]) REFERENCES [users] ([Id]) ON DELETE NO ACTION,
    CONSTRAINT [FK_course_enrollments_users_TeacherId] FOREIGN KEY ([TeacherId]) REFERENCES [users] ([Id]) ON DELETE NO ACTION
);

CREATE UNIQUE INDEX [IX_course_enrollments_CourseId_StudentId] ON [course_enrollments] ([CourseId], [StudentId]);

CREATE INDEX [IX_course_enrollments_StudentId] ON [course_enrollments] ([StudentId]);

CREATE INDEX [IX_course_enrollments_TeacherId_Status] ON [course_enrollments] ([TeacherId], [Status]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261210040523_AddCourseEnrollmentHeldTuition', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE TABLE [wallet_withdrawals] (
    [Id] nvarchar(64) NOT NULL,
    [UserId] nvarchar(64) NOT NULL,
    [AmountVnd] decimal(19,0) NOT NULL,
    [BankName] nvarchar(80) NOT NULL,
    [AccountNumber] nvarchar(40) NOT NULL,
    [AccountHolder] nvarchar(120) NOT NULL,
    [Status] nvarchar(24) NOT NULL,
    [IdempotencyKey] nvarchar(128) NOT NULL,
    [ProviderReference] nvarchar(96) NOT NULL,
    [ResolutionNote] nvarchar(500) NULL,
    [CreatedAt] datetimeoffset NOT NULL,
    [ResolvedAt] datetimeoffset NULL,
    CONSTRAINT [PK_wallet_withdrawals] PRIMARY KEY ([Id]),
    CONSTRAINT [CK_wallet_withdrawals_AmountVnd_Positive] CHECK ([AmountVnd] > 0),
    CONSTRAINT [CK_wallet_withdrawals_Status_Allowed] CHECK ([Status] IN ('processing','succeeded','failed','unknown')),
    CONSTRAINT [FK_wallet_withdrawals_users_UserId] FOREIGN KEY ([UserId]) REFERENCES [users] ([Id]) ON DELETE NO ACTION
);

CREATE INDEX [IX_wallet_withdrawals_UserId_CreatedAt] ON [wallet_withdrawals] ([UserId], [CreatedAt]);

CREATE UNIQUE INDEX [IX_wallet_withdrawals_UserId_IdempotencyKey] ON [wallet_withdrawals] ([UserId], [IdempotencyKey]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261210041251_AddWalletWithdrawals', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
CREATE UNIQUE INDEX [IX_wallet_withdrawals_ProviderReference] ON [wallet_withdrawals] ([ProviderReference]) WHERE [ProviderReference] IS NOT NULL AND [ProviderReference] <> '';

ALTER TABLE [wallet_transactions] ADD CONSTRAINT [CK_wallet_transactions_Type_Allowed] CHECK ([Type] IN ('credit','debit'));

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261210063055_AddFinancialHardeningConstraints', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
ALTER TABLE [teacher_courses] ADD [ClassroomId] nvarchar(64) NULL;

CREATE INDEX [IX_teacher_courses_ClassroomId] ON [teacher_courses] ([ClassroomId]);

ALTER TABLE [teacher_courses] ADD CONSTRAINT [FK_teacher_courses_classrooms_ClassroomId] FOREIGN KEY ([ClassroomId]) REFERENCES [classrooms] ([Id]) ON DELETE NO ACTION;

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261210065038_AddTeacherCourseClassroomLink', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
ALTER TABLE [content_assessments] DROP CONSTRAINT [FK_content_assessments_content_lessons_LessonId];

DROP INDEX [IX_content_assessments_LessonId] ON [content_assessments];

DECLARE @var2 nvarchar(max);
SELECT @var2 = QUOTENAME([d].[name])
FROM [sys].[default_constraints] [d]
INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
WHERE ([d].[parent_object_id] = OBJECT_ID(N'[content_assessments]') AND [c].[name] = N'LessonId');
IF @var2 IS NOT NULL EXEC(N'ALTER TABLE [content_assessments] DROP CONSTRAINT ' + @var2 + ';');
ALTER TABLE [content_assessments] ALTER COLUMN [LessonId] nvarchar(64) NULL;

ALTER TABLE [content_assessments] ADD [AssessmentPurpose] nvarchar(32) NOT NULL DEFAULT N'lesson_assessment';

ALTER TABLE [content_assessments] ADD [ChapterId] nvarchar(64) NULL;

ALTER TABLE [content_assessments] ADD [TemplateScope] nvarchar(32) NOT NULL DEFAULT N'lesson';

CREATE INDEX [IX_content_assessments_AssessmentPurpose_TemplateScope_Status] ON [content_assessments] ([AssessmentPurpose], [TemplateScope], [Status]);

CREATE INDEX [IX_content_assessments_ChapterId] ON [content_assessments] ([ChapterId]);


                UPDATE a
                SET a.AssessmentPurpose = 'exam_template',
                    a.TemplateScope = 'chapter',
                    a.ChapterId = l.ChapterId
                FROM dbo.content_assessments a
                LEFT JOIN dbo.content_lessons l ON l.Id = a.LessonId
                WHERE a.Id LIKE 'asm_m12_c%';

                UPDATE dbo.content_assessments
                SET AssessmentPurpose = 'exam_template',
                    TemplateScope = 'curriculum'
                WHERE Id LIKE 'asm_m12_mock%';

                UPDATE a
                SET a.AssessmentPurpose = 'exam_template',
                    a.TemplateScope = 'lesson'
                FROM dbo.content_assessments a
                WHERE a.AssessmentPurpose = 'lesson_assessment'
                  AND EXISTS (SELECT 1 FROM dbo.teacher_exams te WHERE te.SourceAssessmentId = a.Id);
            

CREATE UNIQUE INDEX [IX_content_assessments_lesson_assessment_unique] ON [content_assessments] ([LessonId]) WHERE [AssessmentPurpose] = 'lesson_assessment' AND [LessonId] IS NOT NULL;

ALTER TABLE [content_assessments] ADD CONSTRAINT [FK_content_assessments_content_chapters_ChapterId] FOREIGN KEY ([ChapterId]) REFERENCES [content_chapters] ([Id]);

ALTER TABLE [content_assessments] ADD CONSTRAINT [FK_content_assessments_content_lessons_LessonId] FOREIGN KEY ([LessonId]) REFERENCES [content_lessons] ([Id]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261211022212_SeparateLessonAssessmentsAndExamTemplates', N'10.0.14');

COMMIT;
GO

BEGIN TRANSACTION;
DECLARE @var3 nvarchar(max);
SELECT @var3 = QUOTENAME([d].[name])
FROM [sys].[default_constraints] [d]
INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
WHERE ([d].[parent_object_id] = OBJECT_ID(N'[teacher_exams]') AND [c].[name] = N'ClassroomId');
IF @var3 IS NOT NULL EXEC(N'ALTER TABLE [teacher_exams] DROP CONSTRAINT ' + @var3 + ';');
ALTER TABLE [teacher_exams] ALTER COLUMN [ClassroomId] nvarchar(64) NULL;

ALTER TABLE [teacher_exams] ADD [CourseId] nvarchar(64) NULL;

ALTER TABLE [teacher_courses] ADD [EndDate] datetimeoffset NULL;

ALTER TABLE [teacher_courses] ADD [LearningObjectives] nvarchar(2000) NULL;

ALTER TABLE [teacher_courses] ADD [LegacyClassroomId] nvarchar(64) NULL;

ALTER TABLE [teacher_courses] ADD [MaxStudents] int NULL;

ALTER TABLE [teacher_courses] ADD [ScheduleJson] nvarchar(max) NULL;

ALTER TABLE [teacher_courses] ADD [StartDate] datetimeoffset NULL;

DECLARE @var4 nvarchar(max);
SELECT @var4 = QUOTENAME([d].[name])
FROM [sys].[default_constraints] [d]
INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
WHERE ([d].[parent_object_id] = OBJECT_ID(N'[classroom_materials]') AND [c].[name] = N'ClassroomId');
IF @var4 IS NOT NULL EXEC(N'ALTER TABLE [classroom_materials] DROP CONSTRAINT ' + @var4 + ';');
ALTER TABLE [classroom_materials] ALTER COLUMN [ClassroomId] nvarchar(64) NULL;

ALTER TABLE [classroom_materials] ADD [CourseId] nvarchar(64) NULL;

DECLARE @var5 nvarchar(max);
SELECT @var5 = QUOTENAME([d].[name])
FROM [sys].[default_constraints] [d]
INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
WHERE ([d].[parent_object_id] = OBJECT_ID(N'[classroom_announcements]') AND [c].[name] = N'ClassroomId');
IF @var5 IS NOT NULL EXEC(N'ALTER TABLE [classroom_announcements] DROP CONSTRAINT ' + @var5 + ';');
ALTER TABLE [classroom_announcements] ALTER COLUMN [ClassroomId] nvarchar(64) NULL;

ALTER TABLE [classroom_announcements] ADD [CourseId] nvarchar(64) NULL;

DECLARE @var6 nvarchar(max);
SELECT @var6 = QUOTENAME([d].[name])
FROM [sys].[default_constraints] [d]
INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
WHERE ([d].[parent_object_id] = OBJECT_ID(N'[classroom_alerts]') AND [c].[name] = N'ClassroomId');
IF @var6 IS NOT NULL EXEC(N'ALTER TABLE [classroom_alerts] DROP CONSTRAINT ' + @var6 + ';');
ALTER TABLE [classroom_alerts] ALTER COLUMN [ClassroomId] nvarchar(64) NULL;

ALTER TABLE [classroom_alerts] ADD [CourseId] nvarchar(64) NULL;

DECLARE @var7 nvarchar(max);
SELECT @var7 = QUOTENAME([d].[name])
FROM [sys].[default_constraints] [d]
INNER JOIN [sys].[columns] [c] ON [d].[parent_column_id] = [c].[column_id] AND [d].[parent_object_id] = [c].[object_id]
WHERE ([d].[parent_object_id] = OBJECT_ID(N'[assignments]') AND [c].[name] = N'ClassroomId');
IF @var7 IS NOT NULL EXEC(N'ALTER TABLE [assignments] DROP CONSTRAINT ' + @var7 + ';');
ALTER TABLE [assignments] ALTER COLUMN [ClassroomId] nvarchar(64) NULL;

ALTER TABLE [assignments] ADD [CourseId] nvarchar(64) NULL;

CREATE INDEX [IX_teacher_exams_CourseId] ON [teacher_exams] ([CourseId]);

CREATE INDEX [IX_teacher_courses_LegacyClassroomId] ON [teacher_courses] ([LegacyClassroomId]);

CREATE INDEX [IX_classroom_materials_CourseId] ON [classroom_materials] ([CourseId]);

CREATE INDEX [IX_classroom_announcements_CourseId] ON [classroom_announcements] ([CourseId]);

CREATE INDEX [IX_classroom_alerts_CourseId] ON [classroom_alerts] ([CourseId]);

CREATE INDEX [IX_assignments_CourseId] ON [assignments] ([CourseId]);

ALTER TABLE [assignments] ADD CONSTRAINT [FK_assignments_teacher_courses_CourseId] FOREIGN KEY ([CourseId]) REFERENCES [teacher_courses] ([Id]) ON DELETE NO ACTION;

ALTER TABLE [classroom_alerts] ADD CONSTRAINT [FK_classroom_alerts_teacher_courses_CourseId] FOREIGN KEY ([CourseId]) REFERENCES [teacher_courses] ([Id]) ON DELETE NO ACTION;

ALTER TABLE [classroom_announcements] ADD CONSTRAINT [FK_classroom_announcements_teacher_courses_CourseId] FOREIGN KEY ([CourseId]) REFERENCES [teacher_courses] ([Id]) ON DELETE NO ACTION;

ALTER TABLE [classroom_materials] ADD CONSTRAINT [FK_classroom_materials_teacher_courses_CourseId] FOREIGN KEY ([CourseId]) REFERENCES [teacher_courses] ([Id]) ON DELETE NO ACTION;

ALTER TABLE [teacher_exams] ADD CONSTRAINT [FK_teacher_exams_teacher_courses_CourseId] FOREIGN KEY ([CourseId]) REFERENCES [teacher_courses] ([Id]) ON DELETE NO ACTION;


UPDATE tc
SET tc.LegacyClassroomId = tc.ClassroomId
FROM teacher_courses tc
WHERE tc.ClassroomId IS NOT NULL AND tc.LegacyClassroomId IS NULL;

INSERT INTO teacher_courses (Id, TeacherId, Title, Description, Subject, Grade, PriceVnd, Status, PublishedAt, CreatedAt, UpdatedAt, ClassroomId, LegacyClassroomId)
SELECT
    LEFT(CONCAT('crs_cls_', c.Id), 64),
    c.TeacherId,
    LEFT(c.Name, 200),
    LEFT(COALESCE(c.Description, N''), 2000),
    LEFT(COALESCE(c.Subject, N'Toán học'), 100),
    LEFT(COALESCE(c.Grade, N'12'), 32),
    0,
    'draft',
    NULL,
    CAST(c.CreatedAt AS datetime2),
    CAST(c.UpdatedAt AS datetime2),
    c.Id,
    c.Id
FROM classrooms c
WHERE NOT EXISTS (SELECT 1 FROM teacher_courses tc WHERE tc.ClassroomId = c.Id)
  AND NOT EXISTS (SELECT 1 FROM teacher_courses tc2 WHERE tc2.Id = LEFT(CONCAT('crs_cls_', c.Id), 64));

-- Keep classroom_students as the authoritative legacy roster/history. Do not create
-- course_enrollments here: that table is a financial entitlement with tuition snapshots.
-- Converting a legacy roster requires an explicit, audited tuition/enrollment decision.

UPDATE a
SET a.CourseId = tc.Id
FROM assignments a
JOIN (SELECT ClassroomId, MIN(Id) AS Id FROM teacher_courses WHERE ClassroomId IS NOT NULL GROUP BY ClassroomId HAVING COUNT_BIG(*) = 1) tc
  ON tc.ClassroomId = a.ClassroomId
WHERE a.CourseId IS NULL AND a.ClassroomId IS NOT NULL;

UPDATE e
SET e.CourseId = tc.Id
FROM teacher_exams e
JOIN (SELECT ClassroomId, MIN(Id) AS Id FROM teacher_courses WHERE ClassroomId IS NOT NULL GROUP BY ClassroomId HAVING COUNT_BIG(*) = 1) tc
  ON tc.ClassroomId = e.ClassroomId
WHERE e.CourseId IS NULL AND e.ClassroomId IS NOT NULL;

UPDATE m
SET m.CourseId = tc.Id
FROM classroom_materials m
JOIN (SELECT ClassroomId, MIN(Id) AS Id FROM teacher_courses WHERE ClassroomId IS NOT NULL GROUP BY ClassroomId HAVING COUNT_BIG(*) = 1) tc
  ON tc.ClassroomId = m.ClassroomId
WHERE m.CourseId IS NULL AND m.ClassroomId IS NOT NULL;

UPDATE n
SET n.CourseId = tc.Id
FROM classroom_announcements n
JOIN (SELECT ClassroomId, MIN(Id) AS Id FROM teacher_courses WHERE ClassroomId IS NOT NULL GROUP BY ClassroomId HAVING COUNT_BIG(*) = 1) tc
  ON tc.ClassroomId = n.ClassroomId
WHERE n.CourseId IS NULL AND n.ClassroomId IS NOT NULL;

UPDATE al
SET al.CourseId = tc.Id
FROM classroom_alerts al
JOIN (SELECT ClassroomId, MIN(Id) AS Id FROM teacher_courses WHERE ClassroomId IS NOT NULL GROUP BY ClassroomId HAVING COUNT_BIG(*) = 1) tc
  ON tc.ClassroomId = al.ClassroomId
WHERE al.CourseId IS NULL AND al.ClassroomId IS NOT NULL;


INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261212173657_UnifyCourseAggregate', N'10.0.14');

COMMIT;
GO

