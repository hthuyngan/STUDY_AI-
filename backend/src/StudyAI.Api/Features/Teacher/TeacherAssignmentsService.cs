using Microsoft.EntityFrameworkCore;

namespace StudyAI.Features.Teacher;

public class TeacherAssignmentsService : ITeacherAssignmentsService
{
    private readonly IApplicationDbContext _db;
    private readonly IAuditWriter _auditWriter;
    private readonly IClock _clock;
    private readonly IIdGenerator _idGenerator;

    public TeacherAssignmentsService(
        IApplicationDbContext db,
        IAuditWriter auditWriter,
        IClock clock,
        IIdGenerator idGenerator)
    {
        _db = db;
        _auditWriter = auditWriter;
        _clock = clock;
        _idGenerator = idGenerator;
    }

    private static bool IsAdminRole(string userRole) =>
        string.Equals(userRole, "admin", StringComparison.OrdinalIgnoreCase);

    private static bool IsTeacherRole(string userRole) =>
        string.Equals(userRole, "teacher", StringComparison.OrdinalIgnoreCase) ||
        string.Equals(userRole, "admin", StringComparison.OrdinalIgnoreCase);

    private async Task<IQueryable<Assignment>> BuildAssignmentsQuery(
        string userId,
        string userRole,
        string? classroomId,
        string? status,
        string? search,
        CancellationToken cancellationToken)
    {
        var query = _db.Assignments.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(classroomId) && classroomId != "all")
        {
            query = query.Where(a => a.CourseId != null ? a.CourseId == classroomId : a.ClassroomId == classroomId);
        }

        if (!string.IsNullOrWhiteSpace(status) && status != "all")
        {
            if (status == "non-archived")
                query = query.Where(a => a.Status != "archived");
            else
                query = query.Where(a => a.Status == status);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(a =>
                a.Title.ToLower().Contains(term) ||
                (a.Classroom != null && a.Classroom.Name.ToLower().Contains(term)) ||
                (a.CourseId != null && _db.TeacherCourses.Any(c => c.Id == a.CourseId && c.Title.ToLower().Contains(term))));
        }

        if (IsAdminRole(userRole))
        {
            // Admin sees all
        }
        else if (IsTeacherRole(userRole))
        {
            var ownedCourseIds = await _db.TeacherCourses.AsNoTracking()
                .Where(c => c.TeacherId == userId).Select(c => c.Id).ToListAsync(cancellationToken);
            query = query.Where(a =>
                (a.CourseId != null && ownedCourseIds.Contains(a.CourseId)) ||
                (a.CourseId == null && (a.CreatedByTeacherId == userId || (a.Classroom != null && a.Classroom.TeacherId == userId))));
        }
        else
        {
            query = query.Where(a =>
                a.Status != "draft" &&
                ((a.CourseId != null && _db.CourseEnrollments.Any(ce => ce.StudentId == userId && ce.CourseId == a.CourseId && (ce.Status == "active" || ce.Status == "settled"))) ||
                 (a.CourseId == null && a.ClassroomId != null && _db.ClassroomStudents.Any(cs => cs.StudentId == userId && cs.ClassroomId == a.ClassroomId))) &&
                !_db.TeacherExams.Any(e => e.LinkedAssignmentId == a.Id));
        }

        return query;
    }

    private IQueryable<AssignmentDto> ProjectAssignments(IQueryable<Assignment> query, string userId, bool includeMySubmission)
    {
        return query.Select(a => new AssignmentDto
        {
            Id = a.Id,
            ClassroomId = a.ClassroomId,
            CourseId = a.CourseId,
            ClassroomName = a.Classroom != null ? a.Classroom.Name : null,
            CourseName = a.CourseId == null ? null : _db.TeacherCourses.Where(c => c.Id == a.CourseId).Select(c => c.Title).FirstOrDefault(),
            Subject = a.Classroom != null ? a.Classroom.Subject : null,
            Grade = a.Classroom != null ? a.Classroom.Grade : null,
            Title = a.Title,
            Description = a.Description,
            Instructions = a.Instructions,
            DueDate = a.DueDate,
            MaxScore = a.MaxScore,
            Status = a.Status,
            CreatedByTeacherId = a.CreatedByTeacherId,
            CreatedByTeacherName = a.CreatedByTeacher != null ? a.CreatedByTeacher.DisplayName : "Giáo viên",
            SubmissionsCount = a.Submissions.Count(s => s.Status != "draft"),
            TotalStudents = a.CourseId != null
                ? _db.CourseEnrollments.Count(e => e.CourseId == a.CourseId && (e.Status == "active" || e.Status == "settled"))
                : a.Classroom != null ? a.Classroom.Students.Count() : 0,
            CreatedAt = a.CreatedAt,
            UpdatedAt = a.UpdatedAt,
            MySubmission = includeMySubmission
                ? a.Submissions
                    .Where(s => s.StudentId == userId)
                    .Select(s => new SubmissionDto
                    {
                        Id = s.Id,
                        AssignmentId = s.AssignmentId,
                        AssignmentTitle = a.Title,
                        StudentId = s.StudentId,
                        Content = s.Content,
                        SubmittedAt = s.SubmittedAt,
                        Status = s.Status,
                        Score = s.Score,
                        Feedback = s.Feedback,
                        GradedAt = s.GradedAt,
                        GradedByTeacherId = s.GradedByTeacherId,
                    })
                    .FirstOrDefault()
                : null,
        });
    }

    public async Task<List<AssignmentDto>> ListAssignmentsAsync(
        string userId,
        string userRole,
        string? classroomId = null,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(userId)) throw new UnauthorizedException();

        var query = (await BuildAssignmentsQuery(userId, userRole, classroomId, null, null, cancellationToken))
            .OrderByDescending(a => a.CreatedAt)
            .ThenBy(a => a.Id);

        return await ProjectAssignments(query, userId, !IsTeacherRole(userRole))
            .ToListAsync(cancellationToken);
    }

    public async Task<StudyAI.Common.Utilities.PagedResult<AssignmentDto>> ListAssignmentsPagedAsync(
        string userId,
        string userRole,
        string? classroomId = null,
        string? status = null,
        string? search = null,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(userId)) throw new UnauthorizedException();

        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 1, 100);

        var baseQuery = await BuildAssignmentsQuery(userId, userRole, classroomId, status, search, cancellationToken);
        var total = await baseQuery.CountAsync(cancellationToken);
        var pagedQuery = baseQuery
            .OrderByDescending(a => a.CreatedAt)
            .ThenBy(a => a.Id)
            .Skip((safePage - 1) * safePageSize)
            .Take(safePageSize);

        var items = await ProjectAssignments(pagedQuery, userId, !IsTeacherRole(userRole))
            .ToListAsync(cancellationToken);

        return new StudyAI.Common.Utilities.PagedResult<AssignmentDto>(items, total, safePage, safePageSize);
    }

    public async Task<AssignmentDto> GetAssignmentAsync(
        string userId,
        string userRole,
        string id,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(userId)) throw new UnauthorizedException();

        var assignment = await _db.Assignments
            .Include(a => a.Classroom)
                .ThenInclude(c => c!.Students)
            .Include(a => a.CreatedByTeacher)
            .Include(a => a.Submissions)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (assignment == null)
        {
            throw new NotFoundException("Không tìm thấy bài tập");
        }

        if (!IsAdminRole(userRole))
        {
            var managesAssignment = assignment.CourseId is not null
                ? await _db.TeacherCourses.AnyAsync(c => c.Id == assignment.CourseId && c.TeacherId == userId, cancellationToken)
                : assignment.CreatedByTeacherId == userId || assignment.Classroom?.TeacherId == userId;
            if (IsTeacherRole(userRole) && !managesAssignment)
            {
                throw new ForbiddenException("Bạn không có quyền truy cập bài tập này.");
            }
            if (!IsTeacherRole(userRole) && !await HasAssignmentEnrollmentAsync(assignment, userId, cancellationToken))
            {
                throw new ForbiddenException("Bạn không thuộc lớp học có bài tập này.");
            }
        }

        if (!IsTeacherRole(userRole) && (assignment.Status == "draft" || await _db.TeacherExams.AnyAsync(e => e.LinkedAssignmentId == assignment.Id, cancellationToken))) throw new NotFoundException("Không tìm thấy bài tập");

        SubmissionDto? mySubmissionDto = null;
        if (!IsTeacherRole(userRole))
        {
            var mySub = assignment.Submissions.FirstOrDefault(s => s.StudentId == userId);
            if (mySub != null)
            {
                mySubmissionDto = new SubmissionDto
                {
                    Id = mySub.Id,
                    AssignmentId = mySub.AssignmentId,
                    AssignmentTitle = assignment.Title,
                    StudentId = mySub.StudentId,
                    Content = mySub.Content,
                    AnswersJson = mySub.AnswersJson,
                    QuestionGradesJson = mySub.QuestionGradesJson,
                    AttachmentUrl = mySub.AttachmentUrl,
                    AttachmentName = mySub.AttachmentName,
                    SubmittedAt = mySub.SubmittedAt,
                    Status = mySub.Status,
                    Score = mySub.Score,
                    Feedback = mySub.Feedback,
                    GradedAt = mySub.GradedAt,
                    GradedByTeacherId = mySub.GradedByTeacherId,
                };
            }
        }

        var rawQuestions = await _db.TeacherAssessmentQuestions.AsNoTracking()
            .Where(q => q.OwnerType == "assignment" && q.OwnerId == assignment.Id)
            .OrderBy(q => q.OrderIndex)
            .ToListAsync(cancellationToken);
        var hideSolutions = !IsTeacherRole(userRole) && mySubmissionDto?.Status != "graded";
        var questionDtos = rawQuestions.Select(q =>
        {
            var dtoQ = TeacherWorkspaceService.ToQuestionDto(q);
            if (hideSolutions)
            {
                dtoQ.CorrectAnswer = string.Empty;
                dtoQ.AcceptedAnswers = new List<string>();
                dtoQ.Explanation = null;
            }
            return dtoQ;
        }).ToList();

        return new AssignmentDto
        {
            Id = assignment.Id,
            ClassroomId = assignment.ClassroomId,
            ClassroomName = assignment.Classroom?.Name,
            CourseId = assignment.CourseId,
            CourseName = assignment.CourseId is null ? null : await _db.TeacherCourses.AsNoTracking()
                .Where(c => c.Id == assignment.CourseId).Select(c => c.Title).FirstOrDefaultAsync(cancellationToken),
            Subject = assignment.Classroom?.Subject,
            Grade = assignment.Classroom?.Grade,
            Title = assignment.Title,
            Description = assignment.Description,
            Instructions = assignment.Instructions,
            DueDate = assignment.DueDate,
            MaxScore = assignment.MaxScore,
            Status = assignment.Status,
            CreatedByTeacherId = assignment.CreatedByTeacherId,
            CreatedByTeacherName = assignment.CreatedByTeacher?.DisplayName ?? "Giáo viên",
            SubmissionsCount = assignment.Submissions.Count(s => s.Status != "draft"),
            TotalStudents = assignment.CourseId is null
                ? assignment.Classroom?.Students.Count ?? 0
                : await _db.CourseEnrollments.CountAsync(e => e.CourseId == assignment.CourseId && (e.Status == "active" || e.Status == "settled"), cancellationToken),
            CreatedAt = assignment.CreatedAt,
            UpdatedAt = assignment.UpdatedAt,
            MySubmission = mySubmissionDto,
            Questions = questionDtos,
        };
    }

    private async Task<bool> HasAssignmentEnrollmentAsync(Assignment assignment, string userId, CancellationToken cancellationToken)
    {
        if (assignment.CourseId != null)
        {
            return await _db.CourseEnrollments.AnyAsync(e => e.CourseId == assignment.CourseId && e.StudentId == userId &&
                (e.Status == "active" || e.Status == "settled"), cancellationToken);
        }

        return assignment.Classroom?.Students.Any(s => s.StudentId == userId) ?? false;
    }

    public async Task<AssignmentDto> CreateClassroomAssignmentAsync(
        string userId,
        string userRole,
        string classroomId,
        CreateAssignmentRequestDto dto,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(userId)) throw new UnauthorizedException();

        var classroom = await _db.Classrooms
            .Include(c => c.Students)
            .FirstOrDefaultAsync(c => c.Id == classroomId, cancellationToken);

        if (classroom == null) throw new NotFoundException("Không tìm thấy lớp học");

        if (!IsAdminRole(userRole) && classroom.TeacherId != userId)
            throw new ForbiddenException("Bạn không có quyền tạo bài tập trong lớp học này.");

        if (string.IsNullOrWhiteSpace(dto.Title))
        {
            throw new ValidationException("Tiêu đề bài tập không được để trống");
        }

        var teacher = await _db.Users.FindAsync(new object[] { userId }, cancellationToken);
        var now = _clock.UtcNow;

        var assignment = new Assignment
        {
            Id = $"asg-{Guid.NewGuid():N}"[..12],
            ClassroomId = classroomId,
            Title = dto.Title.Trim(),
            Description = dto.Description?.Trim(),
            Instructions = dto.Instructions?.Trim(),
            DueDate = dto.DueDate == default ? now.AddDays(7) : dto.DueDate,
            MaxScore = dto.MaxScore <= 0 ? 10.0 : dto.MaxScore,
            Status = "active",
            CreatedByTeacherId = userId,
            CreatedAt = now,
            UpdatedAt = now,
        };

        _db.Assignments.Add(assignment);
        classroom.UpdatedAt = now;
        await _db.SaveChangesAsync(cancellationToken);

        return new AssignmentDto
        {
            Id = assignment.Id,
            ClassroomId = assignment.ClassroomId,
            ClassroomName = classroom.Name,
            Title = assignment.Title,
            Description = assignment.Description,
            Instructions = assignment.Instructions,
            DueDate = assignment.DueDate,
            MaxScore = assignment.MaxScore,
            Status = assignment.Status,
            CreatedByTeacherId = assignment.CreatedByTeacherId,
            CreatedByTeacherName = teacher?.DisplayName ?? "Giáo viên",
            SubmissionsCount = 0,
            TotalStudents = classroom.Students.Count,
            CreatedAt = assignment.CreatedAt,
            UpdatedAt = assignment.UpdatedAt,
        };
    }

    public async Task<AssignmentDto> CreateCourseAssignmentAsync(
        string userId,
        string userRole,
        string courseId,
        CreateAssignmentRequestDto dto,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(userId)) throw new UnauthorizedException();
        var course = await _db.TeacherCourses.FirstOrDefaultAsync(c => c.Id == courseId, cancellationToken);
        if (course == null) throw new NotFoundException("Không tìm thấy khóa học.");
        if (!IsAdminRole(userRole) && course.TeacherId != userId)
            throw new ForbiddenException("Bạn không có quyền giao bài trong khóa học này.");
        if (!string.Equals(course.Status, "approved", StringComparison.OrdinalIgnoreCase))
            throw new ValidationException("Chỉ có thể giao bài trong khóa học đã được duyệt.");
        if (string.IsNullOrWhiteSpace(dto.Title)) throw new ValidationException("Tiêu đề bài tập không được để trống.");
        if (dto.MaxScore <= 0 || double.IsNaN(dto.MaxScore) || double.IsInfinity(dto.MaxScore))
            throw new ValidationException("Điểm tối đa phải lớn hơn 0.");

        var teacher = await _db.Users.FindAsync(new object[] { userId }, cancellationToken);
        var now = _clock.UtcNow;
        var desiredStatus = string.Equals(dto.Status, "draft", StringComparison.OrdinalIgnoreCase) ? "draft" : "active";
        var effectiveMax = dto.Questions != null && dto.Questions.Count > 0 && dto.MaxScore <= 0
            ? Math.Round(dto.Questions.Sum(q => q.Points > 0 ? q.Points : 1.0), 2)
            : dto.MaxScore;
        var assignmentId = $"asg-{Guid.NewGuid():N}"[..12];
        var assignment = new Assignment
        {
            Id = assignmentId,
            CourseId = course.Id,
            Title = dto.Title.Trim(),
            Description = dto.Description?.Trim(),
            Instructions = dto.Instructions?.Trim(),
            DueDate = dto.DueDate == default ? now.AddDays(7) : dto.DueDate,
            MaxScore = effectiveMax,
            Status = desiredStatus,
            CreatedByTeacherId = userId,
            CreatedAt = now,
            UpdatedAt = now,
        };
        _db.Assignments.Add(assignment);
        var savedQuestions = new List<TeacherAssessmentQuestionDto>();
        if (dto.Questions != null && dto.Questions.Count > 0)
        {
            var entities = TeacherWorkspaceService.BuildQuestionEntities("assignment", assignmentId, dto.Questions, now);
            _db.TeacherAssessmentQuestions.AddRange(entities);
            savedQuestions = entities.Select(TeacherWorkspaceService.ToQuestionDto).ToList();
        }
        await _db.SaveChangesAsync(cancellationToken);

        return new AssignmentDto
        {
            Id = assignment.Id,
            CourseId = course.Id,
            CourseName = course.Title,
            Subject = course.Subject,
            Grade = course.Grade,
            Title = assignment.Title,
            Description = assignment.Description,
            Instructions = assignment.Instructions,
            DueDate = assignment.DueDate,
            MaxScore = assignment.MaxScore,
            Status = assignment.Status,
            CreatedByTeacherId = userId,
            CreatedByTeacherName = teacher?.DisplayName ?? "Giáo viên",
            SubmissionsCount = 0,
            TotalStudents = await _db.CourseEnrollments.CountAsync(e => e.CourseId == course.Id && (e.Status == "active" || e.Status == "settled"), cancellationToken),
            CreatedAt = assignment.CreatedAt,
            UpdatedAt = assignment.UpdatedAt,
            Questions = savedQuestions,
        };
    }

    public async Task<AssignmentDto> UpdateAssignmentAsync(
        string userId,
        string userRole,
        string id,
        UpdateAssignmentRequestDto dto,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(userId)) throw new UnauthorizedException();

        var assignment = await _db.Assignments
            .Include(a => a.Classroom)
                .ThenInclude(c => c!.Students)
            .Include(a => a.Submissions)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (assignment == null)
        {
            throw new NotFoundException("Không tìm thấy bài tập");
        }

        if (assignment.CourseId == null)
            throw new CourseScopeRequiredException("Bài tập Classroom lịch sử chỉ đọc; hãy tạo bài tập trong khóa học.");

        if (!IsAdminRole(userRole) && !await _db.TeacherCourses.AnyAsync(c => c.Id == assignment.CourseId && c.TeacherId == userId, cancellationToken))
        {
            throw new ForbiddenException("Bạn không có quyền cập nhật bài tập này.");
        }

        if (!string.IsNullOrWhiteSpace(dto.Title)) assignment.Title = dto.Title.Trim();
        if (dto.Description != null) assignment.Description = dto.Description.Trim();
        if (dto.Instructions != null) assignment.Instructions = dto.Instructions.Trim();
        if (dto.DueDate.HasValue) assignment.DueDate = dto.DueDate.Value;
        if (dto.MaxScore.HasValue && dto.MaxScore.Value > 0) assignment.MaxScore = dto.MaxScore.Value;
        if (!string.IsNullOrWhiteSpace(dto.Status)) assignment.Status = dto.Status.Trim();

        assignment.UpdatedAt = _clock.UtcNow;
        if (dto.Questions != null)
        {
            var existingQs = await _db.TeacherAssessmentQuestions
                .Where(q => q.OwnerType == "assignment" && q.OwnerId == assignment.Id)
                .ToListAsync(cancellationToken);
            _db.TeacherAssessmentQuestions.RemoveRange(existingQs);
            if (dto.Questions.Count > 0)
            {
                var entities = TeacherWorkspaceService.BuildQuestionEntities("assignment", assignment.Id, dto.Questions, assignment.UpdatedAt);
                _db.TeacherAssessmentQuestions.AddRange(entities);
            }
        }
        await _db.SaveChangesAsync(cancellationToken);

        var updatedQs = await _db.TeacherAssessmentQuestions.AsNoTracking()
            .Where(q => q.OwnerType == "assignment" && q.OwnerId == assignment.Id)
            .OrderBy(q => q.OrderIndex)
            .ToListAsync(cancellationToken);

        return new AssignmentDto
        {
            Id = assignment.Id,
            CourseId = assignment.CourseId,
            CourseName = await _db.TeacherCourses.Where(c => c.Id == assignment.CourseId).Select(c => c.Title).FirstOrDefaultAsync(cancellationToken),
            Title = assignment.Title,
            Description = assignment.Description,
            Instructions = assignment.Instructions,
            DueDate = assignment.DueDate,
            MaxScore = assignment.MaxScore,
            Status = assignment.Status,
            CreatedByTeacherId = assignment.CreatedByTeacherId,
            SubmissionsCount = assignment.Submissions.Count(s => s.Status != "draft"),
            TotalStudents = await _db.CourseEnrollments.CountAsync(e => e.CourseId == assignment.CourseId && (e.Status == "active" || e.Status == "settled"), cancellationToken),
            CreatedAt = assignment.CreatedAt,
            UpdatedAt = assignment.UpdatedAt,
            Questions = updatedQs.Select(TeacherWorkspaceService.ToQuestionDto).ToList(),
        };
    }

    public async Task<DeleteAssignmentResultDto> DeleteAssignmentAsync(
        string userId,
        string userRole,
        string id,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(userId)) throw new UnauthorizedException();

        var assignment = await _db.Assignments
            .Include(a => a.Classroom)
            .Include(a => a.Submissions)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (assignment == null)
        {
            throw new NotFoundException("Không tìm thấy bài tập");
        }

        if (assignment.CourseId == null)
            throw new CourseScopeRequiredException("Bài tập Classroom lịch sử chỉ đọc; hãy quản lý bài tập trong khóa học.");

        if (!IsAdminRole(userRole) && !await _db.TeacherCourses.AnyAsync(c => c.Id == assignment.CourseId && c.TeacherId == userId, cancellationToken))
        {
            throw new ForbiddenException("Bạn không có quyền xóa bài tập này.");
        }

        var hasSubmissions = await _db.AssignmentSubmissions.AnyAsync(s => s.AssignmentId == id, cancellationToken);
        if (hasSubmissions)
        {
            assignment.Status = "archived";
            assignment.UpdatedAt = _clock.UtcNow;
            await _db.SaveChangesAsync(cancellationToken);
            return new DeleteAssignmentResultDto(true, "Bài tập đã có bài làm của học sinh nên được chuyển sang trạng thái lưu trữ");
        }

        _db.Assignments.Remove(assignment);
        await _db.SaveChangesAsync(cancellationToken);
        return new DeleteAssignmentResultDto(false, null);
    }

    public async Task<List<AssignmentDto>> GetClassroomAssignmentsAsync(
        string userId,
        string userRole,
        string classroomId,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(userId)) throw new UnauthorizedException();

        var classroom = await _db.Classrooms
            .AsNoTracking()
            .Where(c => c.Id == classroomId)
            .Select(c => new
            {
                c.Id,
                c.TeacherId,
                IsStudent = _db.ClassroomStudents.Any(cs => cs.ClassroomId == classroomId && cs.StudentId == userId),
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (classroom == null) throw new NotFoundException("Không tìm thấy lớp học");

        if (!IsAdminRole(userRole))
        {
            if (IsTeacherRole(userRole) && classroom.TeacherId != userId)
                throw new ForbiddenException("Bạn không có quyền xem bài tập của lớp học này.");
            if (!IsTeacherRole(userRole) && !classroom.IsStudent)
                throw new ForbiddenException("Bạn không phải học sinh của lớp học này.");
        }

        var canViewDrafts = IsTeacherRole(userRole);
        var query = _db.Assignments
            .AsNoTracking()
            .Where(a => a.ClassroomId == classroomId && (canViewDrafts || a.Status != "draft"))
            .OrderByDescending(a => a.CreatedAt)
            .ThenBy(a => a.Id);

        return await ProjectAssignments(query, userId, !canViewDrafts)
            .ToListAsync(cancellationToken);
    }
}
