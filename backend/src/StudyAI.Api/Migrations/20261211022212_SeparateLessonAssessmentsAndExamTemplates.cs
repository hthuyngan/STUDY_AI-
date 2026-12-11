using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StudyAI.Migrations
{
    /// <inheritdoc />
    public partial class SeparateLessonAssessmentsAndExamTemplates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_content_assessments_content_lessons_LessonId",
                table: "content_assessments");

            migrationBuilder.DropIndex(
                name: "IX_content_assessments_LessonId",
                table: "content_assessments");

            migrationBuilder.AlterColumn<string>(
                name: "LessonId",
                table: "content_assessments",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64);

            migrationBuilder.AddColumn<string>(
                name: "AssessmentPurpose",
                table: "content_assessments",
                type: "nvarchar(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "lesson_assessment");

            migrationBuilder.AddColumn<string>(
                name: "ChapterId",
                table: "content_assessments",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TemplateScope",
                table: "content_assessments",
                type: "nvarchar(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "lesson");

            migrationBuilder.CreateIndex(
                name: "IX_content_assessments_AssessmentPurpose_TemplateScope_Status",
                table: "content_assessments",
                columns: new[] { "AssessmentPurpose", "TemplateScope", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_content_assessments_ChapterId",
                table: "content_assessments",
                column: "ChapterId");

            migrationBuilder.Sql(@"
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
            ");

            migrationBuilder.CreateIndex(
                name: "IX_content_assessments_lesson_assessment_unique",
                table: "content_assessments",
                column: "LessonId",
                unique: true,
                filter: "[AssessmentPurpose] = 'lesson_assessment' AND [LessonId] IS NOT NULL");

            migrationBuilder.AddForeignKey(
                name: "FK_content_assessments_content_chapters_ChapterId",
                table: "content_assessments",
                column: "ChapterId",
                principalTable: "content_chapters",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_content_assessments_content_lessons_LessonId",
                table: "content_assessments",
                column: "LessonId",
                principalTable: "content_lessons",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_content_assessments_content_chapters_ChapterId",
                table: "content_assessments");

            migrationBuilder.DropForeignKey(
                name: "FK_content_assessments_content_lessons_LessonId",
                table: "content_assessments");

            migrationBuilder.DropIndex(
                name: "IX_content_assessments_AssessmentPurpose_TemplateScope_Status",
                table: "content_assessments");

            migrationBuilder.DropIndex(
                name: "IX_content_assessments_ChapterId",
                table: "content_assessments");

            migrationBuilder.DropIndex(
                name: "IX_content_assessments_lesson_assessment_unique",
                table: "content_assessments");

            migrationBuilder.DropColumn(
                name: "AssessmentPurpose",
                table: "content_assessments");

            migrationBuilder.DropColumn(
                name: "ChapterId",
                table: "content_assessments");

            migrationBuilder.DropColumn(
                name: "TemplateScope",
                table: "content_assessments");

            migrationBuilder.AlterColumn<string>(
                name: "LessonId",
                table: "content_assessments",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64,
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_content_assessments_LessonId",
                table: "content_assessments",
                column: "LessonId");

            migrationBuilder.AddForeignKey(
                name: "FK_content_assessments_content_lessons_LessonId",
                table: "content_assessments",
                column: "LessonId",
                principalTable: "content_lessons",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
