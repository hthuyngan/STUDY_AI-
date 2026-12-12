using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StudyAI.Migrations
{
    /// <inheritdoc />
    public partial class UnifyCourseAggregate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "ClassroomId",
                table: "teacher_exams",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64);

            migrationBuilder.AddColumn<string>(
                name: "CourseId",
                table: "teacher_exams",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "EndDate",
                table: "teacher_courses",
                type: "datetimeoffset",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LearningObjectives",
                table: "teacher_courses",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LegacyClassroomId",
                table: "teacher_courses",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "MaxStudents",
                table: "teacher_courses",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ScheduleJson",
                table: "teacher_courses",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "StartDate",
                table: "teacher_courses",
                type: "datetimeoffset",
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "ClassroomId",
                table: "classroom_materials",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64);

            migrationBuilder.AddColumn<string>(
                name: "CourseId",
                table: "classroom_materials",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "ClassroomId",
                table: "classroom_announcements",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64);

            migrationBuilder.AddColumn<string>(
                name: "CourseId",
                table: "classroom_announcements",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "ClassroomId",
                table: "classroom_alerts",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64);

            migrationBuilder.AddColumn<string>(
                name: "CourseId",
                table: "classroom_alerts",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "ClassroomId",
                table: "assignments",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64);

            migrationBuilder.AddColumn<string>(
                name: "CourseId",
                table: "assignments",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_teacher_exams_CourseId",
                table: "teacher_exams",
                column: "CourseId");

            migrationBuilder.CreateIndex(
                name: "IX_teacher_courses_LegacyClassroomId",
                table: "teacher_courses",
                column: "LegacyClassroomId");

            migrationBuilder.CreateIndex(
                name: "IX_classroom_materials_CourseId",
                table: "classroom_materials",
                column: "CourseId");

            migrationBuilder.CreateIndex(
                name: "IX_classroom_announcements_CourseId",
                table: "classroom_announcements",
                column: "CourseId");

            migrationBuilder.CreateIndex(
                name: "IX_classroom_alerts_CourseId",
                table: "classroom_alerts",
                column: "CourseId");

            migrationBuilder.CreateIndex(
                name: "IX_assignments_CourseId",
                table: "assignments",
                column: "CourseId");

            migrationBuilder.AddForeignKey(
                name: "FK_assignments_teacher_courses_CourseId",
                table: "assignments",
                column: "CourseId",
                principalTable: "teacher_courses",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_classroom_alerts_teacher_courses_CourseId",
                table: "classroom_alerts",
                column: "CourseId",
                principalTable: "teacher_courses",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_classroom_announcements_teacher_courses_CourseId",
                table: "classroom_announcements",
                column: "CourseId",
                principalTable: "teacher_courses",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_classroom_materials_teacher_courses_CourseId",
                table: "classroom_materials",
                column: "CourseId",
                principalTable: "teacher_courses",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_teacher_exams_teacher_courses_CourseId",
                table: "teacher_exams",
                column: "CourseId",
                principalTable: "teacher_courses",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.Sql(@"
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
    CASE WHEN c.Status = 'active' THEN 'approved' ELSE 'rejected' END,
    CASE WHEN c.Status = 'active' THEN CAST(c.CreatedAt AS datetime2) ELSE NULL END,
    CAST(c.CreatedAt AS datetime2),
    CAST(c.UpdatedAt AS datetime2),
    c.Id,
    c.Id
FROM classrooms c
WHERE NOT EXISTS (SELECT 1 FROM teacher_courses tc WHERE tc.ClassroomId = c.Id)
  AND NOT EXISTS (SELECT 1 FROM teacher_courses tc2 WHERE tc2.Id = LEFT(CONCAT('crs_cls_', c.Id), 64));

INSERT INTO course_enrollments (CourseId, StudentId, TeacherId, TuitionVnd, Status, EnrolledAt)
SELECT
    tc.Id,
    cs.StudentId,
    tc.TeacherId,
    0,
    'active',
    cs.EnrolledAt
FROM classroom_students cs
CROSS APPLY (
    SELECT TOP 1 t.Id, t.TeacherId
    FROM teacher_courses t
    WHERE t.ClassroomId = cs.ClassroomId
    ORDER BY t.CreatedAt ASC, t.Id ASC
) tc
WHERE NOT EXISTS (
    SELECT 1 FROM course_enrollments ce
    WHERE ce.CourseId = tc.Id AND ce.StudentId = cs.StudentId
);

UPDATE a
SET a.CourseId = tc.Id
FROM assignments a
CROSS APPLY (
    SELECT TOP 1 t.Id FROM teacher_courses t WHERE t.ClassroomId = a.ClassroomId ORDER BY t.CreatedAt ASC, t.Id ASC
) tc
WHERE a.CourseId IS NULL AND a.ClassroomId IS NOT NULL;

UPDATE e
SET e.CourseId = tc.Id
FROM teacher_exams e
CROSS APPLY (
    SELECT TOP 1 t.Id FROM teacher_courses t WHERE t.ClassroomId = e.ClassroomId ORDER BY t.CreatedAt ASC, t.Id ASC
) tc
WHERE e.CourseId IS NULL AND e.ClassroomId IS NOT NULL;

UPDATE m
SET m.CourseId = tc.Id
FROM classroom_materials m
CROSS APPLY (
    SELECT TOP 1 t.Id FROM teacher_courses t WHERE t.ClassroomId = m.ClassroomId ORDER BY t.CreatedAt ASC, t.Id ASC
) tc
WHERE m.CourseId IS NULL AND m.ClassroomId IS NOT NULL;

UPDATE n
SET n.CourseId = tc.Id
FROM classroom_announcements n
CROSS APPLY (
    SELECT TOP 1 t.Id FROM teacher_courses t WHERE t.ClassroomId = n.ClassroomId ORDER BY t.CreatedAt ASC, t.Id ASC
) tc
WHERE n.CourseId IS NULL AND n.ClassroomId IS NOT NULL;

UPDATE al
SET al.CourseId = tc.Id
FROM classroom_alerts al
CROSS APPLY (
    SELECT TOP 1 t.Id FROM teacher_courses t WHERE t.ClassroomId = al.ClassroomId ORDER BY t.CreatedAt ASC, t.Id ASC
) tc
WHERE al.CourseId IS NULL AND al.ClassroomId IS NOT NULL;
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_assignments_teacher_courses_CourseId",
                table: "assignments");

            migrationBuilder.DropForeignKey(
                name: "FK_classroom_alerts_teacher_courses_CourseId",
                table: "classroom_alerts");

            migrationBuilder.DropForeignKey(
                name: "FK_classroom_announcements_teacher_courses_CourseId",
                table: "classroom_announcements");

            migrationBuilder.DropForeignKey(
                name: "FK_classroom_materials_teacher_courses_CourseId",
                table: "classroom_materials");

            migrationBuilder.DropForeignKey(
                name: "FK_teacher_exams_teacher_courses_CourseId",
                table: "teacher_exams");

            migrationBuilder.DropIndex(
                name: "IX_teacher_exams_CourseId",
                table: "teacher_exams");

            migrationBuilder.DropIndex(
                name: "IX_teacher_courses_LegacyClassroomId",
                table: "teacher_courses");

            migrationBuilder.DropIndex(
                name: "IX_classroom_materials_CourseId",
                table: "classroom_materials");

            migrationBuilder.DropIndex(
                name: "IX_classroom_announcements_CourseId",
                table: "classroom_announcements");

            migrationBuilder.DropIndex(
                name: "IX_classroom_alerts_CourseId",
                table: "classroom_alerts");

            migrationBuilder.DropIndex(
                name: "IX_assignments_CourseId",
                table: "assignments");

            migrationBuilder.DropColumn(
                name: "CourseId",
                table: "teacher_exams");

            migrationBuilder.DropColumn(
                name: "EndDate",
                table: "teacher_courses");

            migrationBuilder.DropColumn(
                name: "LearningObjectives",
                table: "teacher_courses");

            migrationBuilder.DropColumn(
                name: "LegacyClassroomId",
                table: "teacher_courses");

            migrationBuilder.DropColumn(
                name: "MaxStudents",
                table: "teacher_courses");

            migrationBuilder.DropColumn(
                name: "ScheduleJson",
                table: "teacher_courses");

            migrationBuilder.DropColumn(
                name: "StartDate",
                table: "teacher_courses");

            migrationBuilder.DropColumn(
                name: "CourseId",
                table: "classroom_materials");

            migrationBuilder.DropColumn(
                name: "CourseId",
                table: "classroom_announcements");

            migrationBuilder.DropColumn(
                name: "CourseId",
                table: "classroom_alerts");

            migrationBuilder.DropColumn(
                name: "CourseId",
                table: "assignments");

            migrationBuilder.AlterColumn<string>(
                name: "ClassroomId",
                table: "teacher_exams",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "ClassroomId",
                table: "classroom_materials",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "ClassroomId",
                table: "classroom_announcements",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "ClassroomId",
                table: "classroom_alerts",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "ClassroomId",
                table: "assignments",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "nvarchar(64)",
                oldMaxLength: 64,
                oldNullable: true);
        }
    }
}
