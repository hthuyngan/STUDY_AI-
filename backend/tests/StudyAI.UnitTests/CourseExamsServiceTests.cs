using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Features.Student;
using StudyAI.Models;

namespace StudyAI.UnitTests;

public sealed class CourseExamsServiceTests
{
    [Fact]
    public async Task CourseExamListIdentifiesCourseAndExcludesLegacyClassroomMembership()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>()
            .UseInMemoryDatabase($"course-exams-{Guid.NewGuid():N}")
            .Options;
        await using var db = new StudyAIDbContext(options);
        db.TeacherCourses.Add(new TeacherCourse { Id = "course_1", TeacherId = "teacher_1", Title = "Toán 12", Status = "approved" });
        db.CourseEnrollments.Add(new CourseEnrollment { CourseId = "course_1", StudentId = "student_1", TeacherId = "teacher_1", TuitionVnd = 0, Status = "active" });
        db.Classrooms.Add(new Classroom { Id = "class_1", TeacherId = "teacher_1", Name = "12A" });
        db.ClassroomStudents.Add(new ClassroomStudent { Id = "roster_1", ClassroomId = "class_1", StudentId = "student_1" });
        db.TeacherExams.AddRange(
            new TeacherExam { Id = "exam_course", CourseId = "course_1", TeacherId = "teacher_1", Title = "Đề khóa học", Status = "published" },
            new TeacherExam { Id = "exam_legacy", ClassroomId = "class_1", TeacherId = "teacher_1", Title = "Đề lớp cũ", Status = "published" });
        await db.SaveChangesAsync();

        var result = await new CourseExamsService(db).ListAsync("student_1", CancellationToken.None);
        using var json = JsonDocument.Parse(JsonSerializer.Serialize(result, new JsonSerializerOptions(JsonSerializerDefaults.Web)));
        var exam = Assert.Single(json.RootElement.EnumerateArray());

        Assert.Equal("exam_course", exam.GetProperty("id").GetString());
        Assert.Equal("course_1", exam.GetProperty("courseId").GetString());
        Assert.Equal("Toán 12", exam.GetProperty("courseTitle").GetString());
    }
}
