using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StudyAI.Migrations
{
    /// <inheritdoc />
    public partial class AddTeacherCourseClassroomLink : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ClassroomId",
                table: "teacher_courses",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_teacher_courses_ClassroomId",
                table: "teacher_courses",
                column: "ClassroomId");

            migrationBuilder.AddForeignKey(
                name: "FK_teacher_courses_classrooms_ClassroomId",
                table: "teacher_courses",
                column: "ClassroomId",
                principalTable: "classrooms",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_teacher_courses_classrooms_ClassroomId",
                table: "teacher_courses");

            migrationBuilder.DropIndex(
                name: "IX_teacher_courses_ClassroomId",
                table: "teacher_courses");

            migrationBuilder.DropColumn(
                name: "ClassroomId",
                table: "teacher_courses");
        }
    }
}
