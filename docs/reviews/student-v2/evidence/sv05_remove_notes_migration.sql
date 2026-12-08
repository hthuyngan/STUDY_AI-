BEGIN TRANSACTION;
DROP TABLE [user_study_notes];

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261208162226_RemoveStudentNotes', N'10.0.14');

COMMIT;
GO

