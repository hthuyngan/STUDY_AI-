using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;

namespace StudyAI.Features.Teacher;

public class TeacherAnalyticsService : ITeacherAnalyticsService
{
    private readonly IApplicationDbContext _db;
    private readonly ITeacherManagementService _teacherManagementService;
    private readonly ITeachingRecommendationService _recommendationService;

    public TeacherAnalyticsService(
        IApplicationDbContext db,
        ITeacherManagementService teacherManagementService,
        ITeachingRecommendationService recommendationService)
    {
        _db = db;
        _teacherManagementService = teacherManagementService;
        _recommendationService = recommendationService;
    }

    private static bool IsAdminRole(string userRole) =>
        string.Equals(userRole, "admin", StringComparison.OrdinalIgnoreCase);

    public async Task<List<TeacherClassroomSummaryDto>> GetClassroomsAsync(
        string userId,
        string userRole,
        CancellationToken cancellationToken = default)
    {
        return await _teacherManagementService.GetTeacherClassroomsAsync(userId, userRole, cancellationToken);
    }

    public async Task<ClassroomAnalyticsDto> GetClassroomAnalyticsAsync(
        string userId,
        string userRole,
        string classroomId,
        CancellationToken cancellationToken = default)
    {
        try
        {
            return await _teacherManagementService.GetClassroomAnalyticsAsync(userId, userRole, classroomId, cancellationToken);
        }
        catch (KeyNotFoundException ex)
        {
            throw new NotFoundException(ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            throw new ForbiddenException(ex.Message);
        }
    }

    public async Task<List<TeachingRecommendationDto>> GetRecommendationsAsync(
        string userId,
        string userRole,
        string classroomId,
        CancellationToken cancellationToken = default)
    {
        try
        {
            return await _recommendationService.GetCohortTeachingRecommendationsAsync(userId, userRole, classroomId, cancellationToken);
        }
        catch (KeyNotFoundException ex)
        {
            throw new NotFoundException(ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            throw new ForbiddenException(ex.Message);
        }
    }

    public Task<RemedialInterventionOutcomeDto> AssignInterventionAsync(
        string userId,
        string userRole,
        CreateRemedialInterventionRequestDto request,
        CancellationToken cancellationToken = default)
        => throw new CourseScopeRequiredException("Can thiệp học tập kiểu Classroom đã ngừng; giao bài và hỗ trợ học tập trong phạm vi Course.");

    public async Task<List<RemedialInterventionOutcomeDto>> GetInterventionsAsync(
        string userId,
        string userRole,
        string classroomId,
        CancellationToken cancellationToken = default)
    {
        try
        {
            return await _teacherManagementService.GetClassroomInterventionsAsync(userId, userRole, classroomId, cancellationToken);
        }
        catch (KeyNotFoundException ex)
        {
            throw new NotFoundException(ex.Message);
        }
        catch (UnauthorizedAccessException ex)
        {
            throw new ForbiddenException(ex.Message);
        }
    }

    public async Task<List<TeacherAlertItemDto>> GetAlertsAsync(
        string userId,
        string userRole,
        CancellationToken cancellationToken = default)
    {
        var teacherClassrooms = IsAdminRole(userRole)
            ? await _db.Classrooms.Include(c => c.Students).ThenInclude(cs => cs.Student).ToListAsync(cancellationToken)
            : await _db.Classrooms.Where(c => c.TeacherId == userId).Include(c => c.Students).ThenInclude(cs => cs.Student).ToListAsync(cancellationToken);

        var classroomIds = teacherClassrooms.Select(c => c.Id).Distinct().ToList();
        var persistedAlerts = await _db.ClassroomAlerts
            .AsNoTracking()
            .Include(a => a.Student)
            .Include(a => a.Classroom)
            .Where(a => classroomIds.Contains(a.ClassroomId))
            .OrderByDescending(a => a.CreatedAt)
            .ToListAsync(cancellationToken);

        return persistedAlerts.Select(a => new TeacherAlertItemDto
        {
            Id = a.Id,
            StudentId = a.StudentId,
            StudentName = a.Student?.DisplayName ?? "Học viên",
            ClassId = a.ClassroomId,
            ClassName = a.Classroom?.Name ?? "",
            Severity = a.Severity,
            Type = a.Type,
            Message = a.Message,
            CreatedAt = a.CreatedAt.ToString("o"),
            Status = a.Status,
            ResolutionNote = a.ResolutionNote
        }).ToList();
    }

    public Task<TeacherAlertUpdateResultDto> UpdateAlertAsync(
        string userId,
        string userRole,
        string alertId,
        JsonObject payload,
        CancellationToken cancellationToken = default)
        => throw new CourseScopeRequiredException("Cảnh báo học tập gắn Classroom chỉ còn đọc lịch sử.");

    public Task<TeacherAlertResolveAllResultDto> ResolveAllAlertsAsync(
        string userId,
        string userRole,
        CancellationToken cancellationToken = default)
        => throw new CourseScopeRequiredException("Không thể xử lý hàng loạt cảnh báo Classroom đã lưu trữ.");

    public async Task<TeacherStudentAcademicDetailDto> GetStudentAcademicDetailAsync(
        string userId,
        string userRole,
        string studentId,
        string? classroomId = null,
        string? courseId = null,
        CancellationToken cancellationToken = default)
    {
        if (!string.IsNullOrWhiteSpace(classroomId) && !string.IsNullOrWhiteSpace(courseId))
            throw new ForbiddenException("Chỉ được chọn một phạm vi học vụ.");
        string? subjectName = null;
        if (!IsAdminRole(userRole))
        {
            if (studentId == userId) { classroomId = null; courseId = null; }
            else if (!string.IsNullOrWhiteSpace(classroomId))
            {
                var ownsClassroom = await _db.Classrooms.AnyAsync(c => c.Id == classroomId && c.TeacherId == userId, cancellationToken);
                subjectName = await _db.Classrooms.AsNoTracking().Where(c => c.Id == classroomId && c.TeacherId == userId).Select(c => c.Subject).FirstOrDefaultAsync(cancellationToken);
                if (!ownsClassroom || !await _db.ClassroomStudents.AnyAsync(cs => cs.ClassroomId == classroomId && cs.StudentId == studentId, cancellationToken))
                    throw new ForbiddenException("Bạn không có quyền xem thông tin học vụ trong phạm vi lớp này.");
            }
            else if (!string.IsNullOrWhiteSpace(courseId))
            {
                var enrolledInCourse = await _db.CourseEnrollments.AnyAsync(enrollment => enrollment.CourseId == courseId && enrollment.StudentId == studentId && (enrollment.Status == "active" || enrollment.Status == "settled") && _db.TeacherCourses.Any(course => course.Id == enrollment.CourseId && course.TeacherId == userId), cancellationToken);
                subjectName = await (from course in _db.TeacherCourses.AsNoTracking()
                                     join enrollment in _db.CourseEnrollments.AsNoTracking() on course.Id equals enrollment.CourseId
                                     where course.Id == courseId && course.TeacherId == userId && enrollment.StudentId == studentId && (enrollment.Status == "active" || enrollment.Status == "settled")
                                     select course.Subject).FirstOrDefaultAsync(cancellationToken);
                if (!enrolledInCourse) throw new ForbiddenException("Bạn không có quyền xem thông tin học vụ trong phạm vi khóa học này.");
            }
            else
                throw new ForbiddenException("Bạn không có quyền xem thông tin học vụ của học viên này.");
        }
        else if (!string.IsNullOrWhiteSpace(classroomId))
            subjectName = await _db.Classrooms.AsNoTracking().Where(c => c.Id == classroomId).Select(c => c.Subject).FirstOrDefaultAsync(cancellationToken);
        else if (!string.IsNullOrWhiteSpace(courseId))
            subjectName = await _db.TeacherCourses.AsNoTracking().Where(c => c.Id == courseId).Select(c => c.Subject).FirstOrDefaultAsync(cancellationToken);

        var student = await _db.Users.FirstOrDefaultAsync(u => u.Id == studentId, cancellationToken);
        if (student == null)
            throw new NotFoundException("Không tìm thấy học viên.");

        var classroomStudentsQuery = _db.ClassroomStudents
            .Include(cs => cs.Classroom)
            .Where(cs => cs.StudentId == studentId);
        if (!string.IsNullOrWhiteSpace(classroomId)) classroomStudentsQuery = classroomStudentsQuery.Where(cs => cs.ClassroomId == classroomId);
        var classroomStudent = await classroomStudentsQuery.FirstOrDefaultAsync(cancellationToken);

        var courseEnrollmentsQuery =
            from enrollment in _db.CourseEnrollments.AsNoTracking()
            join course in _db.TeacherCourses.AsNoTracking() on enrollment.CourseId equals course.Id
            where enrollment.StudentId == studentId && (enrollment.Status == "active" || enrollment.Status == "settled")
            select new { enrollment.CourseId, course.Title, enrollment.EnrolledAt };
        if (!string.IsNullOrWhiteSpace(courseId)) courseEnrollmentsQuery = courseEnrollmentsQuery.Where(x => x.CourseId == courseId);
        var courseEnrollment = await courseEnrollmentsQuery.OrderByDescending(x => x.EnrolledAt).FirstOrDefaultAsync(cancellationToken);

        var scopedSubjectIds = string.IsNullOrWhiteSpace(classroomId) && string.IsNullOrWhiteSpace(courseId) ? null : await _db.ContentSubjects.AsNoTracking().Where(s => s.Id == subjectName || s.Name == subjectName || s.Code == subjectName).Select(s => s.Id).ToListAsync(cancellationToken);
        var progressesQuery = _db.LessonProgresses
            .AsNoTracking()
            .Where(p => p.UserId == studentId);
        if (scopedSubjectIds != null) progressesQuery = progressesQuery.Where(p => scopedSubjectIds.Contains(p.SubjectId));
        var progresses = await progressesQuery.OrderByDescending(p => p.UpdatedAt).Take(10).ToListAsync(cancellationToken);

        var lessonIds = progresses.Select(p => p.LessonId).Distinct().ToList();
        var lessonsDict = await _db.ContentLessons
            .AsNoTracking()
            .Where(l => lessonIds.Contains(l.Id))
            .ToDictionaryAsync(l => l.Id, l => l.Title, cancellationToken);

        var recentLessons = progresses.Select(p => new AcademicRecentLessonDto
        {
            Id = p.LessonId,
            Title = lessonsDict.TryGetValue(p.LessonId, out var title) ? title : p.LessonId,
            Progress = p.OverallProgress,
            LastActive = p.UpdatedAt.ToString("o")
        }).ToList();

        var attemptsQuery = _db.AssessmentAttempts
            .AsNoTracking()
            .Where(a => a.UserId == studentId);
        if (scopedSubjectIds != null) attemptsQuery = attemptsQuery.Where(a => scopedSubjectIds.Contains(a.SubjectId));
        var attempts = await attemptsQuery.OrderByDescending(a => a.CompletedAt).Take(10).ToListAsync(cancellationToken);

        var assessmentAttempts = attempts.Select(a => new AcademicAssessmentAttemptDto
        {
            Id = a.Id,
            Title = !string.IsNullOrEmpty(a.SubjectId) ? $"Luyện tập: {a.SubjectId}" : "Bài luyện tập",
            Score = a.ScoreScaled ?? 0.0,
            Passed = (a.ScoreScaled ?? 0.0) >= 5.0,
            Date = a.CompletedAt?.ToString("o") ?? a.StartedAt.ToString("o")
        }).ToList();

        var masteriesQuery = _db.StudentTopicMasteries
            .AsNoTracking()
            .Where(m => m.UserId == studentId && m.MasteryScore < 60.0);
        if (scopedSubjectIds != null) masteriesQuery = masteriesQuery.Where(m => scopedSubjectIds.Contains(m.SubjectId));
        var weakMasteries = await masteriesQuery.OrderBy(m => m.MasteryScore).Take(5).ToListAsync(cancellationToken);

        var weakAreas = weakMasteries.Select(m => $"{m.TopicName} ({m.MasteryScore:F0}%)").ToList();

        var scoredAttempts = attempts.Where(a => a.ScoreScaled.HasValue).Select(a => a.ScoreScaled!.Value).ToList();
        var avgScore = scoredAttempts.Count > 0 ? scoredAttempts.Average() : 0.0;
        var avgProgress = progresses.Count > 0 ? progresses.Average(p => (double)p.OverallProgress) : 0.0;

        return new TeacherStudentAcademicDetailDto
        {
            Student = new AcademicStudentSummaryDto
            {
                Id = student.Id,
                Name = student.DisplayName ?? string.Empty,
                Code = student.Id,
                Email = student.Email ?? string.Empty,
                ClassId = classroomStudent?.ClassroomId ?? courseEnrollment?.CourseId ?? "",
                ClassName = classroomStudent?.Classroom?.Name ?? courseEnrollment?.Title ?? "Chưa phân lớp",
                Progress = Math.Round(avgProgress),
                AverageScore = Math.Round(avgScore, 1),
                LastActive = attempts.FirstOrDefault()?.CompletedAt?.ToString("o") ?? student.UpdatedAt.ToString("o")
            },
            OverallProgress = Math.Round(avgProgress),
            AverageAssessmentScore = Math.Round(avgScore * 10, 1),
            RecentLessons = recentLessons,
            AssessmentAttempts = assessmentAttempts,
            WeakAreas = weakAreas
        };
    }
}
