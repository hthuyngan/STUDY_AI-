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

