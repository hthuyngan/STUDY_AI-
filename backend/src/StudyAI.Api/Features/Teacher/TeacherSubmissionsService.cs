using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace StudyAI.Features.Teacher;

public class TeacherSubmissionsService : ITeacherSubmissionsService
{
    private readonly IApplicationDbContext _db;
    private readonly IAuditWriter _auditWriter;
    private readonly IClock _clock;
    private readonly IIdGenerator _idGenerator;

    public TeacherSubmissionsService(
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

    private async Task<bool> HasAssignmentAccessAsync(Assignment assignment, string userId, CancellationToken ct)
    {
        if (assignment.CourseId != null)
            return await _db.CourseEnrollments.AnyAsync(e => e.CourseId == assignment.CourseId && e.StudentId == userId &&
                (e.Status == "active" || e.Status == "settled"), ct);

        return assignment.ClassroomId != null &&
            await _db.ClassroomStudents.AnyAsync(s => s.ClassroomId == assignment.ClassroomId && s.StudentId == userId, ct);
    }

    private async Task<bool> IsAssignmentOpenAsync(Assignment assignment, CancellationToken ct)
    {
        if (assignment.CourseId != null)
        {
            var now = _clock.UtcNow;
            return await _db.TeacherCourses.AnyAsync(c => c.Id == assignment.CourseId && c.Status == "approved" &&
                (!c.StartDate.HasValue || c.StartDate.Value <= now) &&
                (!c.EndDate.HasValue || c.EndDate.Value > now), ct);
        }

        return assignment.ClassroomId != null && assignment.Classroom?.Status == "active";
    }

    private async Task<bool> CanManageAssignmentAsync(Assignment assignment, string userId, string userRole, CancellationToken ct)
    {
        if (IsAdminRole(userRole)) return true;

        // A Course-linked record is governed by Course ownership. A stale creator ID or
        // legacy Classroom link must never grant access across Course boundaries.
        if (assignment.CourseId != null)
            return await _db.TeacherCourses.AnyAsync(c => c.Id == assignment.CourseId && c.TeacherId == userId, ct);

        return assignment.CreatedByTeacherId == userId ||
            (assignment.Classroom != null && assignment.Classroom.TeacherId == userId);
    }

    public async Task<SubmissionDto> SubmitAssignmentAsync(
        string userId,
        string userRole,
        string assignmentId,
        CreateSubmissionRequestDto dto,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(userId)) throw new UnauthorizedException();

        var hasStructuredAnswers = !string.IsNullOrWhiteSpace(dto.AnswersJson);
        if (!hasStructuredAnswers && (string.IsNullOrWhiteSpace(dto.Content) || dto.Content.Length > 20000))
        {
            throw new ValidationException("Nội dung bài làm phải có từ 1 đến 20.000 ký tự");
        }
        if (dto.Content?.Length > 20000)
        {
            throw new ValidationException("Nội dung bài làm tối đa 20.000 ký tự");
        }
        var safeAttachmentUrl = string.IsNullOrWhiteSpace(dto.AttachmentUrl)
            ? null
            : StudyAI.Common.Security.HtmlSanitizer.SanitizeUrl(dto.AttachmentUrl, allowRelative: true);
        var safeAttachmentName = string.IsNullOrWhiteSpace(dto.AttachmentName)
            ? null
            : Path.GetFileName(dto.AttachmentName.Trim());

        var assignment = await _db.Assignments
            .Include(a => a.Classroom)
            .FirstOrDefaultAsync(a => a.Id == assignmentId, cancellationToken);

        if (assignment == null)
        {
            throw new NotFoundException("Không tìm thấy bài tập");
        }
        if (assignment.CourseId == null)
            throw new CourseScopeRequiredException("Bài tập Classroom lịch sử chỉ đọc; học sinh chỉ có thể nộp bài trong khóa học.");
        if (await _db.TeacherExams.AnyAsync(e => e.LinkedAssignmentId == assignmentId, cancellationToken))
            throw new ValidationException("Đề kiểm tra được nộp qua phiên thi, không qua bài tập tự luận.");

        if (!string.Equals(userRole, "learner", StringComparison.OrdinalIgnoreCase))
            throw new ForbiddenException("Chỉ học sinh mới có thể nộp bài.");

        var isEnrolled = await HasAssignmentAccessAsync(assignment, userId, cancellationToken);
        if (!isEnrolled)
            throw new NotFoundException("Không tìm thấy bài tập");
        if (assignment.Status == "draft")
            throw new ValidationException("Bài tập đang ở trạng thái bản nháp, chưa thể nộp bài.");

        if (assignment.Status is not ("active" or "published") || !await IsAssignmentOpenAsync(assignment, cancellationToken))
            throw new ValidationException("Bài tập hoặc lớp đã đóng, không nhận thêm bài nộp");

        var now = _clock.UtcNow;
        if (now >= assignment.DueDate)
            throw new ValidationException("Hạn nộp bài tập đã kết thúc");

        var status = dto.SaveAsDraft ? "draft" : "submitted";
        var effectiveContent = string.IsNullOrWhiteSpace(dto.Content) && hasStructuredAnswers
            ? "[Bài làm theo cấu trúc câu hỏi]"
            : dto.Content.Trim();

        string? questionGradesJson = null;
        double? autoScore = null;
        if (!dto.SaveAsDraft && hasStructuredAnswers)
        {
            var questions = await _db.TeacherAssessmentQuestions.AsNoTracking()
                .Where(q => q.OwnerType == "assignment" && q.OwnerId == assignmentId)
                .OrderBy(q => q.OrderIndex)
                .ToListAsync(cancellationToken);
            if (questions.Count > 0)
            {
                Dictionary<string, string> answerMap;
                try { answerMap = JsonSerializer.Deserialize<Dictionary<string, string>>(dto.AnswersJson!) ?? new(); }
                catch { answerMap = new(); }

                var gradeMap = new Dictionary<string, object>();
                double earned = 0;
                double totalPts = 0;
                bool hasEssay = false;
                foreach (var q in questions)
                {
                    totalPts += q.Points;
                    var ans = answerMap.GetValueOrDefault(q.Id)?.Trim() ?? string.Empty;
                    if (q.QuestionType == "essay")
                    {
                        hasEssay = true;
                        gradeMap[q.Id] = new { pointsEarned = (double?)null, maxPoints = q.Points, isCorrect = (bool?)null, isEssay = true, feedback = (string?)null };
                    }
                    else
                    {
                        bool correct = EvaluateStructuredAnswer(q, ans);
                        double pts = correct ? q.Points : 0d;
                        earned += pts;
                        gradeMap[q.Id] = new { pointsEarned = (double?)pts, maxPoints = q.Points, isCorrect = (bool?)correct, isEssay = false, feedback = (string?)null };
                    }
                }
                questionGradesJson = JsonSerializer.Serialize(gradeMap);
                if (!hasEssay)
                {
                    autoScore = totalPts > 0
                        ? Math.Round(earned / totalPts * assignment.MaxScore, 2)
                        : 0d;
                    status = "graded";
                }
            }
        }

        var existingSubmission = await _db.AssignmentSubmissions
            .FirstOrDefaultAsync(s => s.AssignmentId == assignmentId && s.StudentId == userId, cancellationToken);

        if (existingSubmission != null)
        {
            if (existingSubmission.Status == "graded")
            {
                throw new ValidationException("Bài tập đã được giáo viên chấm điểm, không thể nộp lại");
            }

            if (dto.SaveAsDraft && existingSubmission.Status != "draft")
                throw new ConflictException("Bài đã nộp. Hãy nộp lại để cập nhật bài làm.");

            existingSubmission.Content = effectiveContent;
            existingSubmission.AnswersJson = dto.AnswersJson;
            existingSubmission.QuestionGradesJson = questionGradesJson;
            existingSubmission.AttachmentUrl = safeAttachmentUrl;
            existingSubmission.AttachmentName = safeAttachmentName;
            existingSubmission.SubmittedAt = now;
            existingSubmission.Status = status;
            if (autoScore.HasValue)
            {
                existingSubmission.Score = autoScore.Value;
                existingSubmission.GradedAt = now;
            }

            try
            {
                await _db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateConcurrencyException)
            {
                throw new ConflictException("Bài làm vừa thay đổi. Hãy tải lại trước khi lưu.");
            }

            return new SubmissionDto
            {
                Id = existingSubmission.Id,
                AssignmentId = existingSubmission.AssignmentId,
                AssignmentTitle = assignment.Title,
                StudentId = existingSubmission.StudentId,
                Content = existingSubmission.Content,
                AnswersJson = existingSubmission.AnswersJson,
                QuestionGradesJson = existingSubmission.QuestionGradesJson,
                AttachmentUrl = existingSubmission.AttachmentUrl,
                AttachmentName = existingSubmission.AttachmentName,
                SubmittedAt = existingSubmission.SubmittedAt,
                Status = existingSubmission.Status,
                Score = existingSubmission.Score,
                Feedback = existingSubmission.Feedback,
                GradedAt = existingSubmission.GradedAt,
                GradedByTeacherId = existingSubmission.GradedByTeacherId,
            };
        }

        var student = await _db.Users.FindAsync(new object[] { userId }, cancellationToken);

        var submission = new AssignmentSubmission
        {
            Id = $"sub-{Guid.NewGuid():N}"[..12],
            AssignmentId = assignmentId,
            StudentId = userId,
            Content = effectiveContent,
            AnswersJson = dto.AnswersJson,
            QuestionGradesJson = questionGradesJson,
            AttachmentUrl = safeAttachmentUrl,
            AttachmentName = safeAttachmentName,
            SubmittedAt = now,
            Status = status,
            Score = autoScore,
            GradedAt = autoScore.HasValue ? now : null,
        };

        _db.AssignmentSubmissions.Add(submission);
        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            throw new ConflictException("Bài nộp đã tồn tại hoặc xảy ra xung đột khi lưu");
        }

        return new SubmissionDto
        {
            Id = submission.Id,
            AssignmentId = submission.AssignmentId,
            AssignmentTitle = assignment.Title,
            StudentId = submission.StudentId,
            StudentName = student?.DisplayName ?? student?.Email ?? "Học sinh",
            StudentEmail = student?.Email,
            Content = submission.Content,
            AnswersJson = submission.AnswersJson,
            QuestionGradesJson = submission.QuestionGradesJson,
            AttachmentUrl = submission.AttachmentUrl,
            AttachmentName = submission.AttachmentName,
            SubmittedAt = submission.SubmittedAt,
            Status = submission.Status,
            Score = submission.Score,
            Feedback = null,
            GradedAt = submission.GradedAt,
        };
    }

    public async Task<SubmissionDto> GetMySubmissionAsync(
        string userId,
        string assignmentId,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(userId)) throw new UnauthorizedException();

        var assignment = await _db.Assignments.FindAsync(new object[] { assignmentId }, cancellationToken);
        if (assignment == null || assignment.Status == "draft") throw new NotFoundException("Không tìm thấy bài tập");
        if (!await HasAssignmentAccessAsync(assignment, userId, cancellationToken))
            throw new NotFoundException("Không tìm thấy bài tập");

        var submission = await _db.AssignmentSubmissions
            .Include(s => s.Student)
            .FirstOrDefaultAsync(s => s.AssignmentId == assignmentId && s.StudentId == userId, cancellationToken);

        if (submission == null)
        {
            throw new NotFoundException("Chưa có bài nộp nào cho bài tập này");
        }

        return new SubmissionDto
        {
            Id = submission.Id,
            AssignmentId = submission.AssignmentId,
            AssignmentTitle = assignment.Title,
            StudentId = submission.StudentId,
            StudentName = submission.Student?.DisplayName ?? submission.Student?.Email ?? "Học sinh",
            StudentEmail = submission.Student?.Email,
            Content = submission.Content,
            AnswersJson = submission.AnswersJson,
            QuestionGradesJson = submission.QuestionGradesJson,
            AttachmentUrl = submission.AttachmentUrl,
            AttachmentName = submission.AttachmentName,
            SubmittedAt = submission.SubmittedAt,
            Status = submission.Status,
            Score = submission.Score,
            Feedback = submission.Feedback,
            GradedAt = submission.GradedAt,
            GradedByTeacherId = submission.GradedByTeacherId,
        };
    }

    public async Task<List<SubmissionDto>> GetAssignmentSubmissionsAsync(
        string userId,
        string userRole,
        string assignmentId,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(userId)) throw new UnauthorizedException();

        var assignment = await _db.Assignments
            .Include(a => a.Classroom)
            .FirstOrDefaultAsync(a => a.Id == assignmentId, cancellationToken);

        if (assignment == null) throw new NotFoundException("Không tìm thấy bài tập");

        if (!await CanManageAssignmentAsync(assignment, userId, userRole, cancellationToken))
        {
            throw new ForbiddenException("Bạn không có quyền xem danh sách bài nộp của bài tập này.");
        }

        var submissions = await _db.AssignmentSubmissions
            .Where(s => s.AssignmentId == assignmentId && s.Status != "draft")
            .Include(s => s.Student)
            .OrderByDescending(s => s.SubmittedAt)
            .ToListAsync(cancellationToken);

        return submissions.Select(s => new SubmissionDto
        {
            Id = s.Id,
            AssignmentId = s.AssignmentId,
            AssignmentTitle = assignment.Title,
            StudentId = s.StudentId,
            StudentName = s.Student?.DisplayName ?? s.Student?.Email ?? "Học sinh",
            StudentEmail = s.Student?.Email,
            Content = s.Content,
            AnswersJson = s.AnswersJson,
            QuestionGradesJson = s.QuestionGradesJson,
            AttachmentUrl = s.AttachmentUrl,
            AttachmentName = s.AttachmentName,
            SubmittedAt = s.SubmittedAt,
            Status = s.Status,
            Score = s.Score,
            Feedback = s.Feedback,
            GradedAt = s.GradedAt,
            GradedByTeacherId = s.GradedByTeacherId,
        }).ToList();
    }

    public async Task<SubmissionDto> GradeSubmissionAsync(
        string userId,
        string userRole,
        string assignmentId,
        string submissionId,
        GradeSubmissionRequestDto dto,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(userId)) throw new UnauthorizedException();

        var assignment = await _db.Assignments
            .Include(a => a.Classroom)
            .FirstOrDefaultAsync(a => a.Id == assignmentId, cancellationToken);

        if (assignment == null) throw new NotFoundException("Không tìm thấy bài tập");

        if (assignment.CourseId == null)
            throw new CourseScopeRequiredException("Bài tập Classroom lịch sử chỉ đọc; chỉ có thể chấm bài trong khóa học.");

        if (!await CanManageAssignmentAsync(assignment, userId, userRole, cancellationToken))
        {
            throw new ForbiddenException("Bạn không có quyền chấm bài tập này.");
        }

        if (assignment.Status == "archived")
        {
            throw new ValidationException("Bài tập đã được lưu trữ, không thể chấm điểm.");
        }

        if (!double.IsFinite(dto.Score) || dto.Score < 0 || dto.Score > assignment.MaxScore)
        {
            throw new ValidationException($"Điểm số phải nằm trong khoảng từ 0 đến {assignment.MaxScore}");
        }

        var submission = await _db.AssignmentSubmissions
            .Include(s => s.Student)
            .FirstOrDefaultAsync(s => s.Id == submissionId && s.AssignmentId == assignmentId && s.Status != "draft", cancellationToken);

        if (submission == null)
        {
            throw new NotFoundException("Không tìm thấy bài nộp");
        }

        var now = _clock.UtcNow;
        bool isRegrade = submission.Status == "graded" && submission.Score.HasValue;
        double? previousScore = submission.Score;

        submission.Score = dto.Score;
        submission.Feedback = dto.Feedback?.Trim();
        if (dto.QuestionGradesJson != null)
            submission.QuestionGradesJson = dto.QuestionGradesJson;
        submission.Status = "graded";
        submission.GradedAt = now;
        submission.GradedByTeacherId = userId;

        // Auto-update student topic mastery upon grading attributed to canonical subject
        var rawTopic = assignment.Title.Replace("[Can thiệp bổ trợ]", "").Trim();
        if (!string.IsNullOrWhiteSpace(rawTopic))
        {
            string resolvedSubjectId = ProductScope.SubjectId;

            var subjectExists = await _db.ContentSubjects.AnyAsync(s => s.Id == resolvedSubjectId, cancellationToken);
            if (!subjectExists && resolvedSubjectId.StartsWith("sub_math"))
            {
                string g = resolvedSubjectId.Replace("sub_math", "");
                _db.ContentSubjects.Add(new ContentSubject
                {
                    Id = resolvedSubjectId,
                    Name = $"Toán {g}",
                    Code = $"MATH{g}",
                    Grade = g,
                    Description = $"Chương trình Toán học Lớp {g} theo chuẩn GDPT 2018",
                    IsActive = true,
                    CreatedAt = now
                });
            }

            var mastery = await _db.StudentTopicMasteries
                .FirstOrDefaultAsync(m => m.UserId == submission.StudentId &&
                                          m.SubjectId == resolvedSubjectId &&
                                          (m.TopicName.Contains(rawTopic) || rawTopic.Contains(m.TopicName)), cancellationToken);

            double scorePercentage = assignment.MaxScore > 0 ? (dto.Score / assignment.MaxScore) * 100.0 : 100.0;
            double oldPercentage = (isRegrade && previousScore.HasValue && assignment.MaxScore > 0)
                ? (previousScore.Value / assignment.MaxScore) * 100.0
                : 0.0;

            if (mastery != null)
            {
                if (!isRegrade)
                {
                    mastery.AttemptCount += 1;
                    if (scorePercentage >= 70.0) mastery.CorrectCount += 1;
                    mastery.MasteryScore = Math.Round((mastery.MasteryScore * 0.4) + (scorePercentage * 0.6), 1);
                }
                else
                {
                    if (oldPercentage < 70.0 && scorePercentage >= 70.0)
                    {
                        mastery.CorrectCount += 1;
                    }
                    else if (oldPercentage >= 70.0 && scorePercentage < 70.0)
                    {
                        mastery.CorrectCount = Math.Max(0, mastery.CorrectCount - 1);
                    }
                    mastery.MasteryScore = Math.Round((mastery.MasteryScore * 0.5) + (scorePercentage * 0.5), 1);
                }

                mastery.Status = mastery.MasteryScore >= 85.0 ? "mastered"
                    : mastery.MasteryScore >= 70.0 ? "proficient"
                    : mastery.MasteryScore >= 50.0 ? "progressing" : "needs_reinforcement";
                mastery.LastAttemptAt = now;
                mastery.UpdatedAt = now;
            }
            else
            {
                _db.StudentTopicMasteries.Add(new StudentTopicMastery
                {
                    Id = $"stm_{Guid.NewGuid():N}"[..12],
                    UserId = submission.StudentId,
                    SubjectId = resolvedSubjectId,
                    TopicName = rawTopic,
                    AttemptCount = 1,
                    CorrectCount = scorePercentage >= 70.0 ? 1 : 0,
                    MasteryScore = Math.Round(scorePercentage, 1),
                    Status = scorePercentage >= 70.0 ? "proficient" : "needs_reinforcement",
                    LastAttemptAt = now,
                    UpdatedAt = now
                });
            }
        }

        _db.StaffAuditLogs.Add(new StaffAuditLog
        {
            Id = $"log_{Guid.NewGuid():N}"[..12],
            ActorUserId = userId,
            Action = isRegrade ? "regrade_submission" : "grade_submission",
            TargetType = "submission",
            TargetId = submission.Id,
            Payload = JsonSerializer.Serialize(new
            {
                assignmentId,
                studentId = submission.StudentId,
                score = dto.Score,
                previousScore = isRegrade ? previousScore : null,
                isRegrade
            }),
            CreatedAt = now
        });

        await _db.SaveChangesAsync(cancellationToken);

        return new SubmissionDto
        {
            Id = submission.Id,
            AssignmentId = submission.AssignmentId,
            AssignmentTitle = assignment.Title,
            StudentId = submission.StudentId,
            StudentName = submission.Student?.DisplayName ?? submission.Student?.Email ?? "Học sinh",
            StudentEmail = submission.Student?.Email,
            Content = submission.Content,
            AnswersJson = submission.AnswersJson,
            QuestionGradesJson = submission.QuestionGradesJson,
            AttachmentUrl = submission.AttachmentUrl,
            AttachmentName = submission.AttachmentName,
            SubmittedAt = submission.SubmittedAt,
            Status = submission.Status,
            Score = submission.Score,
            Feedback = submission.Feedback,
            GradedAt = submission.GradedAt,
            GradedByTeacherId = submission.GradedByTeacherId,
        };
    }

    public async Task<List<TeacherSubmissionListItemDto>> GetTeacherSubmissionsAsync(
        string userId,
        string userRole,
        string? classId = null,
        string? assignmentId = null,
        string? status = null,
        CancellationToken cancellationToken = default)
    {
        var teacherClassrooms = IsAdminRole(userRole)
            ? await _db.Classrooms.AsNoTracking().ToListAsync(cancellationToken)
            : await _db.Classrooms.AsNoTracking().Where(c => c.TeacherId == userId).ToListAsync(cancellationToken);

        var classroomIds = teacherClassrooms.Select(c => c.Id).ToList();
        var courseIds = IsAdminRole(userRole)
            ? await _db.TeacherCourses.AsNoTracking().Select(c => c.Id).ToListAsync(cancellationToken)
            : await _db.TeacherCourses.AsNoTracking().Where(c => c.TeacherId == userId).Select(c => c.Id).ToListAsync(cancellationToken);
        var courseContexts = await _db.TeacherCourses.AsNoTracking()
            .Where(c => courseIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, c => new { c.Title, c.Subject }, cancellationToken);
        if (!string.IsNullOrWhiteSpace(classId) && classId != "all")
        {
            if (!IsAdminRole(userRole) && !classroomIds.Contains(classId) && !courseIds.Contains(classId))
            {
                throw new ForbiddenException("Bạn không có quyền xem bài nộp của lớp học này.");
            }
            classroomIds = classroomIds.Where(id => id == classId).ToList();
        }

        var query = _db.AssignmentSubmissions
            .AsNoTracking()
            .Include(s => s.Student)
            .Include(s => s.Assignment)
                .ThenInclude(a => a!.Classroom)
            .Where(s => s.Status != "draft" && s.Assignment != null &&
                ((s.Assignment.CourseId != null && courseIds.Contains(s.Assignment.CourseId)) ||
                 (s.Assignment.CourseId == null && s.Assignment.ClassroomId != null && classroomIds.Contains(s.Assignment.ClassroomId))))
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(classId) && classId != "all")
            query = query.Where(s =>
                (s.Assignment!.CourseId != null && s.Assignment.CourseId == classId) ||
                (s.Assignment.CourseId == null && s.Assignment.ClassroomId == classId));

        if (!string.IsNullOrWhiteSpace(assignmentId) && assignmentId != "all")
        {
            query = query.Where(s => s.AssignmentId == assignmentId);
        }

        if (!string.IsNullOrWhiteSpace(status) && status != "all")
        {
            query = query.Where(s => s.Status == status);
        }

        var submissions = await query
            .OrderByDescending(s => s.SubmittedAt)
            .Take(200)
            .ToListAsync(cancellationToken);

        return submissions.Select(s => new TeacherSubmissionListItemDto
        {
            Id = s.Id,
            AssignmentId = s.AssignmentId,
            AssignmentTitle = s.Assignment?.Title ?? "",
            StudentId = s.StudentId,
            StudentName = s.Student?.DisplayName ?? "Học sinh",
            StudentEmail = s.Student?.Email ?? "",
            ClassId = s.Assignment?.CourseId ?? s.Assignment?.ClassroomId ?? "",
            ClassName = s.Assignment?.CourseId is { } courseId
                ? (courseContexts.TryGetValue(courseId, out var course) ? course.Title : "")
                : s.Assignment?.Classroom?.Name ?? "",
            SubmittedAt = s.SubmittedAt.ToString("o"),
            Status = s.Status,
            Score = s.Score,
            MaxScore = s.Assignment?.MaxScore ?? 10.0,
            Feedback = s.Feedback,
            GradedBy = s.GradedByTeacherId,
            Content = s.Content
        }).ToList();
    }

    public async Task<List<TeacherGradeListItemDto>> GetGradesAsync(
        string userId,
        string userRole,
        string? classId = null,
        string? assignmentId = null,
        CancellationToken cancellationToken = default)
    {
        var teacherClassrooms = IsAdminRole(userRole)
            ? await _db.Classrooms.AsNoTracking().ToListAsync(cancellationToken)
            : await _db.Classrooms.AsNoTracking().Where(c => c.TeacherId == userId).ToListAsync(cancellationToken);

        var classroomIds = teacherClassrooms.Select(c => c.Id).ToList();
        var courseIds = IsAdminRole(userRole)
            ? await _db.TeacherCourses.AsNoTracking().Select(c => c.Id).ToListAsync(cancellationToken)
            : await _db.TeacherCourses.AsNoTracking().Where(c => c.TeacherId == userId).Select(c => c.Id).ToListAsync(cancellationToken);
        var courseContexts = await _db.TeacherCourses.AsNoTracking()
            .Where(c => courseIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, c => new { c.Title, c.Subject }, cancellationToken);
        if (!string.IsNullOrWhiteSpace(classId) && classId != "all")
        {
            if (!IsAdminRole(userRole) && !classroomIds.Contains(classId) && !courseIds.Contains(classId))
            {
                throw new ForbiddenException("Bạn không có quyền xem bảng điểm của lớp học này.");
            }
            classroomIds = classroomIds.Where(id => id == classId).ToList();
        }

        var query = _db.AssignmentSubmissions
            .AsNoTracking()
            .Include(s => s.Student)
            .Include(s => s.Assignment)
                .ThenInclude(a => a!.Classroom)
            .Where(s => s.Assignment != null &&
                ((s.Assignment.CourseId != null && courseIds.Contains(s.Assignment.CourseId)) ||
                 (s.Assignment.CourseId == null && s.Assignment.ClassroomId != null && classroomIds.Contains(s.Assignment.ClassroomId))) && s.Score.HasValue)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(classId) && classId != "all")
            query = query.Where(s =>
                (s.Assignment!.CourseId != null && s.Assignment.CourseId == classId) ||
                (s.Assignment.CourseId == null && s.Assignment.ClassroomId == classId));

        if (!string.IsNullOrWhiteSpace(assignmentId) && assignmentId != "all")
        {
            query = query.Where(s => s.AssignmentId == assignmentId);
        }

        var submissions = await query
            .OrderByDescending(s => s.SubmittedAt)
            .Take(200)
            .ToListAsync(cancellationToken);

        return submissions.Select(sub => new TeacherGradeListItemDto
        {
            Id = $"grd-{sub.Id}",
            SubmissionId = sub.Id,
            AssignmentId = sub.AssignmentId,
            StudentId = sub.StudentId,
            StudentName = sub.Student?.DisplayName ?? "Học sinh",
            StudentCode = sub.StudentId,
            ClassId = sub.Assignment?.CourseId ?? sub.Assignment?.ClassroomId ?? "",
            ClassName = sub.Assignment?.CourseId is { } courseId
                ? (courseContexts.TryGetValue(courseId, out var courseForName) ? courseForName.Title : "")
                : sub.Assignment?.Classroom?.Name ?? "",
            SubjectName = sub.Assignment?.CourseId is { } subjectCourseId
                ? (courseContexts.TryGetValue(subjectCourseId, out var courseForSubject) ? courseForSubject.Subject : "Toán học")
                : sub.Assignment?.Classroom?.Subject ?? "Toán học",
            ActivityTitle = sub.Assignment?.Title ?? "Bài tập",
            ActivityType = "assignment",
            Score = sub.Score!.Value,
            MaxScore = sub.Assignment?.MaxScore ?? 10.0,
            Passed = sub.Score.Value >= (sub.Assignment?.MaxScore ?? 10.0) * 0.5,
            Status = "graded",
            Date = sub.SubmittedAt.ToString("o"),
            Feedback = sub.Feedback
        }).ToList();
    }

    public async Task<List<StudentCourseGradeDto>> GetMyCourseGradesAsync(
        string userId,
        string courseId,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(userId)) throw new UnauthorizedException();
        var isEnrolled = await _db.CourseEnrollments.AsNoTracking().AnyAsync(e =>
            e.StudentId == userId && e.CourseId == courseId && (e.Status == "active" || e.Status == "settled"), cancellationToken);
        if (!isEnrolled) throw new NotFoundException("Không tìm thấy khóa học");

        return await _db.AssignmentSubmissions.AsNoTracking()
            .Where(s => s.StudentId == userId && s.Status == "graded" && s.Score.HasValue && s.Assignment != null && s.Assignment.CourseId == courseId)
            .OrderByDescending(s => s.GradedAt ?? s.SubmittedAt)
            .Select(s => new StudentCourseGradeDto(s.AssignmentId, s.Assignment!.Title, s.Score!.Value,
                s.Assignment.MaxScore, s.Feedback, s.GradedAt))
            .ToListAsync(cancellationToken);
    }

    private static bool EvaluateStructuredAnswer(TeacherAssessmentQuestion q, string answer)
    {
        if (string.IsNullOrWhiteSpace(answer) || string.IsNullOrWhiteSpace(q.CorrectAnswer)) return false;
        var correct = q.CorrectAnswer.Trim();
        if (q.QuestionType == "multiple-choice")
        {
            List<string> opts;
            try { opts = JsonSerializer.Deserialize<List<string>>(q.OptionsJson) ?? new(); }
            catch { opts = new(); }
            var idx = correct.Length == 1 && char.IsLetter(correct[0]) ? char.ToUpperInvariant(correct[0]) - 'A' : -1;
            if (idx >= 0 && idx < opts.Count) correct = opts[idx];
            return string.Equals(answer.Trim(), correct.Trim(), StringComparison.OrdinalIgnoreCase);
        }
        if (q.QuestionType == "true-false")
        {
            return string.Equals(answer.Trim(), correct, StringComparison.OrdinalIgnoreCase);
        }
        if (q.QuestionType == "true-false-group")
        {
            var actual = answer.Split(',', StringSplitOptions.TrimEntries);
            var expected = correct.Split(',', StringSplitOptions.TrimEntries);
            return actual.Length == expected.Length && actual.Zip(expected).All(p => string.Equals(p.First, p.Second, StringComparison.OrdinalIgnoreCase));
        }
        if (q.QuestionType == "short-answer")
        {
            var candidates = new List<string> { correct };
            if (!string.IsNullOrWhiteSpace(q.AcceptedAnswersJson))
            {
                try
                {
                    var extra = JsonSerializer.Deserialize<List<string>>(q.AcceptedAnswersJson);
                    if (extra != null) candidates.AddRange(extra);
                }
                catch { }
            }
            return candidates.Any(c => string.Equals(answer.Trim(), c.Trim(), StringComparison.OrdinalIgnoreCase));
        }
        return false;
    }
}
