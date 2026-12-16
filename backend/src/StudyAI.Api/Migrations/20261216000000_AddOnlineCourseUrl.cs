using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using StudyAI.Data;

#nullable disable

namespace StudyAI.Migrations
{
    [DbContext(typeof(StudyAIDbContext))]
    [Migration("20261216000000_AddOnlineCourseUrl")]
    public partial class AddOnlineCourseUrl : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder) => migrationBuilder.AddColumn<string>(
            name: "OnlineCourseUrl", table: "teacher_courses", type: "nvarchar(2048)", maxLength: 2048, nullable: true);

        protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.DropColumn(
            name: "OnlineCourseUrl", table: "teacher_courses");
    }
}
