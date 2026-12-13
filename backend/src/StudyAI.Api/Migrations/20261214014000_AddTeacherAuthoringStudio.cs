using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StudyAI.Migrations
{
    /// <inheritdoc />
    public partial class AddTeacherAuthoringStudio : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ContentHtml",
                table: "classroom_materials",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Description",
                table: "classroom_materials",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MaterialType",
                table: "classroom_materials",
                type: "nvarchar(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "file");

            migrationBuilder.AddColumn<string>(
                name: "Status",
                table: "classroom_materials",
                type: "nvarchar(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "published");

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "UpdatedAt",
                table: "classroom_materials",
                type: "datetimeoffset",
                nullable: false,
                defaultValue: new DateTimeOffset(new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Unspecified), TimeSpan.Zero));

            migrationBuilder.Sql(
                "UPDATE classroom_materials SET UpdatedAt = CreatedAt, Status = CASE WHEN IsRevoked = 1 THEN 'revoked' ELSE 'published' END");

            migrationBuilder.AddColumn<string>(
                name: "Description",
                table: "teacher_exams",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Instructions",
                table: "teacher_exams",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AnswersJson",
                table: "assignment_submissions",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AttachmentName",
                table: "assignment_submissions",
                type: "nvarchar(255)",
                maxLength: 255,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AttachmentUrl",
                table: "assignment_submissions",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "QuestionGradesJson",
                table: "assignment_submissions",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "GradingStatus",
                table: "assessment_attempts",
                type: "nvarchar(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "auto_graded");

            migrationBuilder.AddColumn<string>(
                name: "TeacherFeedback",
                table: "assessment_attempts",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "PointsEarned",
                table: "assessment_responses",
                type: "float",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TeacherFeedback",
                table: "assessment_responses",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "teacher_assessment_questions",
                columns: table => new
                {
                    Id = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    OwnerType = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    OwnerId = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    OrderIndex = table.Column<int>(type: "int", nullable: false),
                    QuestionType = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    Prompt = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ImageUrl = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    OptionsJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CorrectAnswer = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    AcceptedAnswersJson = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Points = table.Column<double>(type: "float", nullable: false),
                    Explanation = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CreatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_teacher_assessment_questions", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_teacher_assessment_questions_OwnerType_OwnerId_OrderIndex",
                table: "teacher_assessment_questions",
                columns: new[] { "OwnerType", "OwnerId", "OrderIndex" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "teacher_assessment_questions");

            migrationBuilder.DropColumn(
                name: "ContentHtml",
                table: "classroom_materials");

            migrationBuilder.DropColumn(
                name: "Description",
                table: "classroom_materials");

            migrationBuilder.DropColumn(
                name: "MaterialType",
                table: "classroom_materials");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "classroom_materials");

            migrationBuilder.DropColumn(
                name: "UpdatedAt",
                table: "classroom_materials");

            migrationBuilder.DropColumn(
                name: "Description",
                table: "teacher_exams");

            migrationBuilder.DropColumn(
                name: "Instructions",
                table: "teacher_exams");

            migrationBuilder.DropColumn(
                name: "AnswersJson",
                table: "assignment_submissions");

            migrationBuilder.DropColumn(
                name: "AttachmentName",
                table: "assignment_submissions");

            migrationBuilder.DropColumn(
                name: "AttachmentUrl",
                table: "assignment_submissions");

            migrationBuilder.DropColumn(
                name: "QuestionGradesJson",
                table: "assignment_submissions");

            migrationBuilder.DropColumn(
                name: "GradingStatus",
                table: "assessment_attempts");

            migrationBuilder.DropColumn(
                name: "TeacherFeedback",
                table: "assessment_attempts");

            migrationBuilder.DropColumn(
                name: "PointsEarned",
                table: "assessment_responses");

            migrationBuilder.DropColumn(
                name: "TeacherFeedback",
                table: "assessment_responses");
        }
    }
}
