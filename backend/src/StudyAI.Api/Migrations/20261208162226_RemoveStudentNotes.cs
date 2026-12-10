using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StudyAI.Migrations
{
    /// <inheritdoc />
    public partial class RemoveStudentNotes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF OBJECT_ID(N'dbo.user_study_notes_archive', N'U') IS NOT NULL
    THROW 51000, 'The archived study-notes table already exists; migration stopped to preserve data.', 1;
IF OBJECT_ID(N'dbo.user_study_notes', N'U') IS NOT NULL
    EXEC sys.sp_rename N'dbo.user_study_notes', N'user_study_notes_archive';");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF OBJECT_ID(N'dbo.user_study_notes', N'U') IS NOT NULL
    THROW 51000, 'The active study-notes table already exists; rollback stopped to preserve data.', 1;
IF OBJECT_ID(N'dbo.user_study_notes_archive', N'U') IS NOT NULL
    EXEC sys.sp_rename N'dbo.user_study_notes_archive', N'user_study_notes';");
        }
    }
}
