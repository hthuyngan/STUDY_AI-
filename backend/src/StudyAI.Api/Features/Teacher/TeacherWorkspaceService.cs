using System.Diagnostics;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using StudyAI.Common.Exceptions;
using StudyAI.Data;
using StudyAI.Features.AI;
using StudyAI.Models;

namespace StudyAI.Features.Teacher;

public class TeacherWorkspaceService : ITeacherWorkspaceService
{
    private readonly StudyAIDbContext _db;
    private readonly ILlmProvider _llmProvider;
    private readonly IAiUsageService? _aiUsageService;
    private readonly IAuditWriter? _auditWriter;
    private readonly IConfiguration? _configuration;

    private static readonly HashSet<string> AllowedExamStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "draft", "published", "closed"
    };

    private static readonly HashSet<string> AllowedAiModes = new(StringComparer.OrdinalIgnoreCase)
    {
        "lesson_plan", "generate_exercises", "question_gen", "exam_matrix", "feedback_draft"
    };

    private static readonly HashSet<string> AllowedMaterialMimes = new(StringComparer.OrdinalIgnoreCase)
    {
        "application/pdf", "image/png", "image/jpeg", "image/webp", "text/markdown", "text/plain"
    };

    private static readonly HashSet<string> AllowedUploadCategories = new(StringComparer.OrdinalIgnoreCase)
    {
        "lecture_note", "worksheet", "reference"
    };

    public TeacherWorkspaceService(
        StudyAIDbContext db,
        ILlmProvider llmProvider,
        IAiUsageService? aiUsageService = null,
        IAuditWriter? auditWriter = null,
        IConfiguration? configuration = null)
    {
        _db = db;
        _llmProvider = llmProvider;
        _aiUsageService = aiUsageService;
        _auditWriter = auditWriter;
        _configuration = configuration;
    }

    private async Task<(string? ClassroomId, string? CourseId, string TeacherId)> ResolveTeachingScopeAsync(
        string? classroomId, string? courseId, string teacherUserId, bool isAdmin, CancellationToken ct)
    {
        var hasClassroom = !string.IsNullOrWhiteSpace(classroomId);
        var hasCourse = !string.IsNullOrWhiteSpace(courseId);
        if (hasClassroom || !hasCourse)
            throw new CourseScopeRequiredException("Chọn một khóa học; tạo học liệu, thông báo và đề mới trong phạm vi Course.");
        var course = await _db.TeacherCourses.AsNoTracking().FirstOrDefaultAsync(c => c.Id == courseId!.Trim(), ct)
            ?? throw new NotFoundException("Không tìm thấy khóa học.");
        if (!isAdmin && course.TeacherId != teacherUserId)
            throw new ForbiddenException("Bạn không có quyền truy cập khóa học của giáo viên khác.");
        if (!isAdmin && !string.Equals(course.Status, "approved", StringComparison.OrdinalIgnoreCase))
            throw new ForbiddenException("Khóa học chưa được duyệt để đăng học liệu.");
        return (null, course.Id, course.TeacherId);
    }

    private IQueryable<ContentAssessment> QueryAssessmentsWithFullGraph() =>
        _db.ContentAssessments.AsNoTracking()
            .AsSplitQuery()
            .Include(a => a.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(a => a.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum)
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.GradeLevel)
            .Include(a => a.Lesson).ThenInclude(l => l!.Chapter).ThenInclude(c => c!.CurriculumEdition).ThenInclude(e => e!.Curriculum).ThenInclude(c => c!.Subject)
            .Include(a => a.AssessmentQuestions).ThenInclude(link => link.Question)
            .Include(a => a.Questions);

    public async Task<List<TeacherAssessmentSourceDto>> GetPublishedAssessmentSourcesAsync(CancellationToken ct = default)
    {
        var assessments = await QueryAssessmentsWithFullGraph()
            .Where(a => a.Status == "published" && a.AssessmentPurpose == StudyAI.Models.AssessmentPurposes.ExamTemplate)
            .OrderBy(a => a.Title)
            .ThenBy(a => a.Id)
            .ToListAsync(ct);
        return assessments.Where(a => Features.Content.AssessmentPublicationReadiness.Evaluate(a).Count == 0)
            .Select(a => new TeacherAssessmentSourceDto
        {
            Id = a.Id,
            Title = string.IsNullOrWhiteSpace(a.Title) ? (string.IsNullOrWhiteSpace(a.Lesson?.Title) ? $"Đề {a.Id}" : a.Lesson?.Title ?? $"Đề {a.Id}") : a.Title,
            AssessmentPurpose = a.AssessmentPurpose,
            TemplateScope = a.TemplateScope,
            LessonTitle = a.Lesson?.Title ?? (a.TemplateScope == StudyAI.Models.TemplateScopes.Curriculum ? "Tổng hợp Toán 12" : a.Chapter?.Title ?? string.Empty),
            ChapterId = a.ChapterId ?? a.Lesson?.ChapterId,
            ChapterName = a.Chapter?.Title ?? a.Lesson?.Chapter?.Title,
            QuestionCount = a.AssessmentQuestions.Count > 0 ? a.AssessmentQuestions.Count : a.Questions.Count(q => !q.IsDeleted),
            DurationMinutes = a.DurationMinutes,
        }).ToList();
    }

    public async Task<List<TeacherExamDto>> GetExamsAsync(string teacherUserId, bool isAdmin, string? classroomId = null, CancellationToken ct = default)
    {
        var query = _db.TeacherExams.AsNoTracking().AsQueryable();
        if (!isAdmin)
            query = query.Where(e =>
                (e.CourseId != null && _db.TeacherCourses.Any(c => c.Id == e.CourseId && c.TeacherId == teacherUserId)) ||
                (e.CourseId == null && e.TeacherId == teacherUserId));
        if (!string.IsNullOrWhiteSpace(classroomId))
        {
            var scopeId = classroomId.Trim();
            query = query.Where(e => e.CourseId != null ? e.CourseId == scopeId : e.ClassroomId == scopeId);
        }

        return await query.OrderByDescending(e => e.CreatedAt).ThenBy(e => e.Id)
            .Select(e => ToDto(e, e.CourseId == null
                ? _db.Classrooms.Where(c => c.Id == e.ClassroomId).Select(c => c.Name).FirstOrDefault()
                : _db.TeacherCourses.Where(c => c.Id == e.CourseId).Select(c => c.Title).FirstOrDefault()))
            .ToListAsync(ct);
    }

    public async Task<StudyAI.Common.Utilities.PagedResult<TeacherExamDto>> GetExamsPagedAsync(
        string teacherUserId,
        bool isAdmin,
        string? classroomId = null,
        string? status = null,
        string? search = null,
        int page = 1,
        int pageSize = 20,
        CancellationToken ct = default)
    {
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 1, 100);

        var query = _db.TeacherExams.AsNoTracking().AsQueryable();
        if (!isAdmin)
            query = query.Where(e =>
                (e.CourseId != null && _db.TeacherCourses.Any(c => c.Id == e.CourseId && c.TeacherId == teacherUserId)) ||
                (e.CourseId == null && e.TeacherId == teacherUserId));
        if (!string.IsNullOrWhiteSpace(classroomId) && classroomId != "all")
        {
            var scopeId = classroomId.Trim();
            query = query.Where(e => e.CourseId != null ? e.CourseId == scopeId : e.ClassroomId == scopeId);
        }
        if (!string.IsNullOrWhiteSpace(status) && status != "all")
            query = query.Where(e => e.Status == status.Trim());
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(e => e.Title.ToLower().Contains(term));
        }

        var total = await query.CountAsync(ct);
        var items = await query
            .OrderByDescending(e => e.CreatedAt).ThenBy(e => e.Id)
            .Skip((safePage - 1) * safePageSize)
            .Take(safePageSize)
            .Select(e => ToDto(e, e.CourseId == null
                ? _db.Classrooms.Where(c => c.Id == e.ClassroomId).Select(c => c.Name).FirstOrDefault()
                : _db.TeacherCourses.Where(c => c.Id == e.CourseId).Select(c => c.Title).FirstOrDefault()))
            .ToListAsync(ct);

        return new StudyAI.Common.Utilities.PagedResult<TeacherExamDto>(items, total, safePage, safePageSize);
    }

    public async Task<TeacherExamDto> CreateExamAsync(CreateTeacherExamRequestDto req, string teacherUserId, bool isAdmin, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(req.Title))
            throw new ValidationException("Title", "Tiêu đề đề kiểm tra không được để trống.");
        if (req.DurationMinutes < 5 || req.DurationMinutes > 240)
            throw new ValidationException("DurationMinutes", "Thời lượng kiểm tra phải từ 5 đến 240 phút.");
        if (req.OpenAt.HasValue && req.CloseAt.HasValue && req.CloseAt <= req.OpenAt)
            throw new ValidationException("CloseAt", "Thời điểm đóng đề phải sau thời điểm mở đề.");

        var hasCourse = !string.IsNullOrWhiteSpace(req.CourseId);
        if (!hasCourse || !string.IsNullOrWhiteSpace(req.ClassroomId))
            throw new ValidationException("CourseId", "Chọn một khóa học đã được duyệt để tạo đề mới.");

        var course = await _db.TeacherCourses.FirstOrDefaultAsync(c => c.Id == req.CourseId!.Trim(), ct)
            ?? throw new NotFoundException("Không tìm thấy khóa học.");
        if (!isAdmin && course.TeacherId != teacherUserId)
            throw new ForbiddenException("Bạn không có quyền tạo đề cho khóa học này.");
        if (course.Status != "approved")
            throw new ValidationException("CourseId", "Chỉ được tạo đề cho khóa học đã được duyệt.");

        if (string.IsNullOrWhiteSpace(req.SourceAssessmentId))
            throw new ValidationException("SourceAssessmentId", "Đề kiểm tra bắt buộc phải gắn với một đề mẫu Content đã xuất bản.");

        var sourceId = req.SourceAssessmentId.Trim();
        var src = await QueryAssessmentsWithFullGraph()
            .FirstOrDefaultAsync(a => a.Id == sourceId, ct)
            ?? throw new NotFoundException("Không tìm thấy đề mẫu Content.");
        if (src.Status != "published")
            throw new ValidationException("SourceAssessmentId", "Chỉ được sao chép đề mẫu đã xuất bản.");
        var readiness = Features.Content.AssessmentPublicationReadiness.Evaluate(src);
        if (readiness.Count > 0)
            throw new ValidationException("SourceAssessmentId", "Đề mẫu chưa sẵn sàng sử dụng: " + string.Join(" ", readiness.Select(x => x.Message)));

        var now = DateTimeOffset.UtcNow;
        var entity = new TeacherExam
        {
            Id = $"texam-{Guid.NewGuid():N}",
            ClassroomId = null,
            CourseId = course.Id,
            TeacherId = course.TeacherId,
            SourceAssessmentId = req.SourceAssessmentId?.Trim(),
            Title = req.Title.Trim(),
            DurationMinutes = req.DurationMinutes,
            ShuffleQuestions = req.ShuffleQuestions,
            OpenAt = req.OpenAt,
            CloseAt = req.CloseAt,
            PublishResults = false,
            Status = "draft",
            CreatedAt = now,
            UpdatedAt = now
        };

        _db.TeacherExams.Add(entity);
        await _db.SaveChangesAsync(ct);
        return ToDto(entity, course.Title);
    }

    public async Task<TeacherExamDto> UpdateExamStatusAsync(string examId, UpdateTeacherExamStatusRequestDto req, string teacherUserId, bool isAdmin, CancellationToken ct = default)
    {
        var entity = await _db.TeacherExams.FirstOrDefaultAsync(e => e.Id == examId, ct)
            ?? throw new NotFoundException("Không tìm thấy đề kiểm tra.");
        if (entity.CourseId is null)
            throw new CourseScopeRequiredException("Đề Classroom lịch sử chỉ đọc; đề mới phải thuộc một khóa học.");
        if (!isAdmin)
        {
            var ownsCourse = await _db.TeacherCourses.AnyAsync(c => c.Id == entity.CourseId && c.TeacherId == teacherUserId, ct);
            if (!ownsCourse)
                throw new ForbiddenException("Bạn không có quyền chỉnh sửa đề kiểm tra của khóa học này.");
        }

        var nextStatus = (req.Status ?? string.Empty).Trim().ToLowerInvariant();
        if (!AllowedExamStatuses.Contains(nextStatus))
            throw new ValidationException("Status", "Trạng thái đề kiểm tra không hợp lệ.");

        // Enforce monotonic lifecycle: draft -> published -> closed
        if (entity.Status == "closed" && nextStatus != "closed")
            throw new ValidationException("Status", "Không thể mở lại đề kiểm tra đã đóng.");
        if (entity.Status == "published" && nextStatus == "draft")
            throw new ValidationException("Status", "Không thể chuyển đề đã phát hành về bản nháp.");

        // Prevent publishing an exam without a published source assessment that contains at least 1 question
        if (nextStatus == "published")
        {
            if (string.IsNullOrWhiteSpace(entity.SourceAssessmentId))
                throw new ValidationException("SourceAssessmentId", "Không thể phát hành đề kiểm tra khi chưa gắn đề mẫu có câu hỏi.");
            var src = await QueryAssessmentsWithFullGraph()
                .FirstOrDefaultAsync(a => a.Id == entity.SourceAssessmentId, ct);
            if (src == null || src.Status != "published")
                throw new ValidationException("SourceAssessmentId", "Đề mẫu nguồn chưa được xuất bản.");
            var readiness = Features.Content.AssessmentPublicationReadiness.Evaluate(src);
            if (readiness.Count > 0)
                throw new ValidationException("SourceAssessmentId", "Đề mẫu chưa sẵn sàng sử dụng: " + string.Join(" ", readiness.Select(x => x.Message)));
        }

        entity.Status = nextStatus;
        if (req.PublishResults.HasValue)
            entity.PublishResults = req.PublishResults.Value;
        entity.UpdatedAt = DateTimeOffset.UtcNow;

        // Integrate with canonical Assignment / Gradebook pipeline (idempotent deterministic ID prevents concurrent duplicate assignments)
        Assignment? newlyAddedAssign = null;
        if (nextStatus == "published" && string.IsNullOrWhiteSpace(entity.LinkedAssignmentId))
        {
            var deterministicAssignId = $"assign-{entity.Id}";
            if (deterministicAssignId.Length > 64) deterministicAssignId = deterministicAssignId[..64];
            var existingAssign = await _db.Assignments.FirstOrDefaultAsync(a => a.Id == deterministicAssignId, ct);
            if (existingAssign == null)
            {
                newlyAddedAssign = new Assignment
                {
                    Id = deterministicAssignId,
                    ClassroomId = entity.ClassroomId,
                    CourseId = entity.CourseId,
                    Title = entity.Title,
                    Description = $"Đề kiểm tra Toán 12 ({entity.DurationMinutes} phút)",
                    Instructions = $"SourceAssessmentId:{entity.SourceAssessmentId}",
                    DueDate = entity.CloseAt ?? DateTimeOffset.UtcNow.AddDays(7),
                    MaxScore = 10.0,
                    Status = "active",
                    CreatedByTeacherId = entity.TeacherId,
                    CreatedAt = DateTimeOffset.UtcNow,
                    UpdatedAt = DateTimeOffset.UtcNow
                };
                _db.Assignments.Add(newlyAddedAssign);
                existingAssign = newlyAddedAssign;
            }
            entity.LinkedAssignmentId = existingAssign.Id;
        }
        else if (nextStatus == "closed" && !string.IsNullOrWhiteSpace(entity.LinkedAssignmentId))
        {
            var linked = await _db.Assignments.FirstOrDefaultAsync(a => a.Id == entity.LinkedAssignmentId, ct);
            if (linked != null)
            {
                linked.Status = "closed";
                linked.UpdatedAt = DateTimeOffset.UtcNow;
            }
        }

        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException) when (newlyAddedAssign != null)
        {
            // Concurrent publish race: detach failed insert, re-query deterministic assignment and link
            _db.Entry(newlyAddedAssign).State = EntityState.Detached;
            var winner = await _db.Assignments.AsNoTracking()
                .FirstOrDefaultAsync(a => a.Id == newlyAddedAssign.Id && a.ClassroomId == entity.ClassroomId, ct);
            if (winner == null) throw;
            entity.LinkedAssignmentId = winner.Id;
            await _db.SaveChangesAsync(ct);
        }
        return ToDto(entity);
    }

    public async Task<List<ClassroomMaterialDto>> GetMaterialsAsync(string teacherUserId, bool isAdmin, string? classroomId = null, CancellationToken ct = default, string? courseId = null)
    {
        var query = _db.ClassroomMaterials.AsNoTracking().AsQueryable();
        if (!isAdmin)
            query = query.Where(m =>
                (m.CourseId != null && _db.TeacherCourses.Any(c => c.Id == m.CourseId && c.TeacherId == teacherUserId)) ||
                (m.CourseId == null && m.TeacherId == teacherUserId));
        if (!string.IsNullOrWhiteSpace(classroomId))
            query = query.Where(m => m.ClassroomId == classroomId.Trim());
        if (!string.IsNullOrWhiteSpace(courseId))
            query = query.Where(m => m.CourseId == courseId.Trim());

        return await query.OrderByDescending(m => m.CreatedAt).ThenBy(m => m.Id)
            .Select(m => ToDto(m))
            .ToListAsync(ct);
    }

    public async Task<ClassroomMaterialDto> CreateMaterialAsync(CreateClassroomMaterialRequestDto req, string teacherUserId, bool isAdmin, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(req.Title))
            throw new ValidationException("Title", "Tiêu đề tài liệu không được để trống.");
        if (req.Title.Trim().Length > 200)
            throw new ValidationException("Title", "Tiêu đề tài liệu tối đa 200 ký tự.");
        if (string.IsNullOrWhiteSpace(req.FileName) || req.FileName.Contains(".."))
            throw new ValidationException("FileName", "Tên tệp không hợp lệ.");
        if (req.FileName.Trim().Length > 255)
            throw new ValidationException("FileName", "Tên tệp tối đa 255 ký tự.");
        if ((req.StoragePathOrUrl?.Trim().Length ?? 0) > 500)
            throw new ValidationException("StoragePathOrUrl", "Đường dẫn tài liệu tối đa 500 ký tự.");
        var isExternalLink = string.Equals(req.Category, "external_link", StringComparison.OrdinalIgnoreCase) &&
                             Uri.TryCreate(req.StoragePathOrUrl?.Trim(), UriKind.Absolute, out var linkUri) &&
                             linkUri.Scheme == Uri.UriSchemeHttps;
        if (!isExternalLink && (req.FileSizeBytes <= 0 || req.FileSizeBytes > 15 * 1024 * 1024))
            throw new ValidationException("FileSizeBytes", "Dung lượng tệp tối đa 15 MB.");
        if (!IsSafeStorageUrl(req.StoragePathOrUrl))
            throw new ValidationException("StoragePathOrUrl", "Đường dẫn tài liệu phải dùng HTTPS hoặc đường dẫn nội bộ hợp lệ.");

        var scope = await ResolveTeachingScopeAsync(req.ClassroomId, req.CourseId, teacherUserId, isAdmin, ct);

        var entity = new ClassroomMaterial
        {
            Id = $"cmat-{Guid.NewGuid():N}",
            ClassroomId = scope.ClassroomId,
            CourseId = scope.CourseId,
            TeacherId = scope.TeacherId,
            Title = req.Title.Trim(),
            Category = string.IsNullOrWhiteSpace(req.Category) ? "lecture_note" : req.Category.Trim().ToLowerInvariant(),
            FileName = req.FileName.Trim(),
            MimeType = string.IsNullOrWhiteSpace(req.MimeType) ? "application/pdf" : req.MimeType.Trim().ToLowerInvariant(),
            FileSizeBytes = req.FileSizeBytes,
            StoragePathOrUrl = req.StoragePathOrUrl.Trim(),
            IsRevoked = false,
            CreatedAt = DateTimeOffset.UtcNow
        };

        _db.ClassroomMaterials.Add(entity);
        await _db.SaveChangesAsync(ct);
        return ToDto(entity);
    }

    public async Task<ClassroomMaterialDto> UploadMaterialAsync(
        IFormFile file, string? classroomId, string title, string category, string teacherUserId, bool isAdmin, CancellationToken ct = default, string? courseId = null)
    {
        if (file == null || file.Length <= 0)
            throw new ValidationException("File", "Vui lòng chọn tệp để tải lên.");
        if (file.Length > 15 * 1024 * 1024)
            throw new ValidationException("File", "Dung lượng tệp tối đa 15 MB.");
        if (string.IsNullOrWhiteSpace(title))
            throw new ValidationException("Title", "Tiêu đề tài liệu không được để trống.");
        if (title.Trim().Length > 200)
            throw new ValidationException("Title", "Tiêu đề tài liệu tối đa 200 ký tự.");

        var normalizedCategory = string.IsNullOrWhiteSpace(category) ? "lecture_note" : category.Trim().ToLowerInvariant();
        if (!AllowedUploadCategories.Contains(normalizedCategory))
            throw new ValidationException("Category", "Loại học liệu không hợp lệ.");

        var safeFileName = Path.GetFileName(file.FileName ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(safeFileName) || safeFileName.Contains("..") || safeFileName.Length > 255)
            throw new ValidationException("FileName", "Tên tệp không hợp lệ.");

        var mime = (file.ContentType ?? "application/octet-stream").Split(';')[0].Trim().ToLowerInvariant();
        if (!AllowedMaterialMimes.Contains(mime))
            throw new ValidationException("MimeType", "Định dạng MIME không được hỗ trợ.");

        var scope = await ResolveTeachingScopeAsync(classroomId, courseId, teacherUserId, isAdmin, ct);

        using var ms = new MemoryStream();
        await file.CopyToAsync(ms, ct);
        var bytes = ms.ToArray();
        ValidateMagicBytes(mime, bytes);

        var id = $"cmat-{Guid.NewGuid():N}";
        var root = Path.Combine(AppContext.BaseDirectory, "App_Data", "uploads", "classroom-materials");
        Directory.CreateDirectory(root);
        var ext = Path.GetExtension(safeFileName);
        var safeExt = string.IsNullOrWhiteSpace(ext) ? ".bin" : Regex.Replace(ext.ToLowerInvariant(), @"[^a-z0-9.]", "");
        var fullPath = Path.Combine(root, $"{id}{safeExt}");
        await File.WriteAllBytesAsync(fullPath, bytes, ct);

        try
        {
            var sha = Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
            var entity = new ClassroomMaterial
            {
                Id = id,
                ClassroomId = scope.ClassroomId,
                CourseId = scope.CourseId,
                TeacherId = scope.TeacherId,
                Title = title.Trim(),
                Category = normalizedCategory,
                FileName = safeFileName,
                MimeType = mime,
                FileSizeBytes = bytes.LongLength,
                FileHashSha256 = sha,
                StoragePathOrUrl = $"/api/v1/teacher/workspace/materials/{id}/download",
                IsRevoked = false,
                CreatedAt = DateTimeOffset.UtcNow
            };

            _db.ClassroomMaterials.Add(entity);
            await _db.SaveChangesAsync(ct);
            return ToDto(entity);
        }
        catch
        {
            try { if (File.Exists(fullPath)) File.Delete(fullPath); } catch { }
            throw;
        }
    }

    public async Task<(Stream Stream, string MimeType, string FileName)> DownloadMaterialAsync(
        string materialId, string userId, bool isAdmin, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(userId))
            throw new UnauthorizedException();

        var entity = await _db.ClassroomMaterials.AsNoTracking().FirstOrDefaultAsync(m => m.Id == materialId, ct)
            ?? throw new NotFoundException("Không tìm thấy tài liệu lớp học.");

        var isCourseOwner = entity.CourseId != null && await _db.TeacherCourses.AsNoTracking()
            .AnyAsync(c => c.Id == entity.CourseId && c.TeacherId == userId, ct);
        var isOwner = isAdmin || (entity.CourseId != null ? isCourseOwner : entity.TeacherId == userId);

        if (entity.IsRevoked && !isOwner)
            throw new ForbiddenException("Tài liệu đã bị thu hồi.");

        if (!isOwner)
        {
            var isEnrolled = entity.CourseId != null
                ? await _db.CourseEnrollments.AsNoTracking().AnyAsync(e => e.CourseId == entity.CourseId && e.StudentId == userId && (e.Status == "active" || e.Status == "settled"), ct)
                : await _db.ClassroomStudents.AsNoTracking().AnyAsync(cs => cs.ClassroomId == entity.ClassroomId && cs.StudentId == userId, ct);
            if (!isEnrolled)
                throw new ForbiddenException("Bạn không thuộc lớp học này.");
        }

        var root = Path.Combine(AppContext.BaseDirectory, "App_Data", "uploads", "classroom-materials");
        var ext = Path.GetExtension(entity.FileName);
        var safeExt = string.IsNullOrWhiteSpace(ext) ? ".bin" : Regex.Replace(ext.ToLowerInvariant(), @"[^a-z0-9.]", "");
        var fullPath = Path.Combine(root, $"{entity.Id}{safeExt}");
        if (!File.Exists(fullPath))
            throw new NotFoundException("Tệp vật lý không tồn tại trên máy chủ.");

        return (new FileStream(fullPath, FileMode.Open, FileAccess.Read, FileShare.Read), entity.MimeType, entity.FileName);
    }

    private static void ValidateMagicBytes(string mime, byte[] bytes)
    {
        if (mime == "application/pdf" && (bytes.Length < 4 || bytes[0] != 0x25 || bytes[1] != 0x50 || bytes[2] != 0x44 || bytes[3] != 0x46))
            throw new ValidationException("File", "Chữ ký tệp PDF không khớp (%PDF).");
        if (mime == "image/png" && (bytes.Length < 4 || bytes[0] != 0x89 || bytes[1] != 0x50 || bytes[2] != 0x4E || bytes[3] != 0x47))
            throw new ValidationException("File", "Chữ ký tệp PNG không hợp lệ.");
        if (mime == "image/jpeg" && (bytes.Length < 3 || bytes[0] != 0xFF || bytes[1] != 0xD8 || bytes[2] != 0xFF))
            throw new ValidationException("File", "Chữ ký tệp JPEG không hợp lệ.");
    }

    public async Task<ClassroomMaterialDto> RevokeMaterialAsync(string materialId, string teacherUserId, bool isAdmin, CancellationToken ct = default)
    {
        var entity = await _db.ClassroomMaterials.FirstOrDefaultAsync(m => m.Id == materialId, ct)
            ?? throw new NotFoundException("Không tìm thấy tài liệu lớp học.");
        var canManage = isAdmin || (entity.CourseId != null
            ? await _db.TeacherCourses.AnyAsync(c => c.Id == entity.CourseId && c.TeacherId == teacherUserId, ct)
            : entity.TeacherId == teacherUserId);
        if (!canManage)
            throw new ForbiddenException("Bạn không có quyền thu hồi tài liệu của lớp khác.");

        entity.IsRevoked = true;
        await _db.SaveChangesAsync(ct);
        return ToDto(entity);
    }

    public async Task<List<ClassroomAnnouncementDto>> GetAnnouncementsAsync(string teacherUserId, bool isAdmin, string? classroomId = null, CancellationToken ct = default, string? courseId = null)
    {
        var query = _db.ClassroomAnnouncements.AsNoTracking().AsQueryable();
        if (!isAdmin)
            query = query.Where(a =>
                (a.CourseId != null && _db.TeacherCourses.Any(c => c.Id == a.CourseId && c.TeacherId == teacherUserId)) ||
                (a.CourseId == null && a.TeacherId == teacherUserId));
        if (!string.IsNullOrWhiteSpace(classroomId))
            query = query.Where(a => a.ClassroomId == classroomId.Trim());
        if (!string.IsNullOrWhiteSpace(courseId))
            query = query.Where(a => a.CourseId == courseId.Trim());

        return await query.OrderByDescending(a => a.IsPinned).ThenByDescending(a => a.CreatedAt)
            .Select(a => ToDto(a))
            .ToListAsync(ct);
    }

    public async Task<ClassroomAnnouncementDto> CreateAnnouncementAsync(CreateClassroomAnnouncementRequestDto req, string teacherUserId, bool isAdmin, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(req.Title))
            throw new ValidationException("Title", "Tiêu đề thông báo không được để trống.");
        if (req.Title.Trim().Length > 200)
            throw new ValidationException("Title", "Tiêu đề thông báo tối đa 200 ký tự.");
        if (string.IsNullOrWhiteSpace(req.Body))
            throw new ValidationException("Body", "Nội dung thông báo không được để trống.");
        if (req.Body.Trim().Length > 2000)
            throw new ValidationException("Body", "Nội dung thông báo tối đa 2.000 ký tự.");
        if (!string.IsNullOrWhiteSpace(req.AttachmentUrl) && !IsSafeStorageUrl(req.AttachmentUrl))
            throw new ValidationException("AttachmentUrl", "Đường dẫn đính kèm không hợp lệ.");

        var scope = await ResolveTeachingScopeAsync(req.ClassroomId, req.CourseId, teacherUserId, isAdmin, ct);

        var now = DateTimeOffset.UtcNow;
        var entity = new ClassroomAnnouncement
        {
            Id = $"cann-{Guid.NewGuid():N}",
            ClassroomId = scope.ClassroomId,
            CourseId = scope.CourseId,
            TeacherId = scope.TeacherId,
            Title = req.Title.Trim(),
            Body = req.Body.Trim(),
            IsPinned = req.IsPinned,
            AttachmentUrl = req.AttachmentUrl?.Trim(),
            CreatedAt = now,
            UpdatedAt = now
        };

        _db.ClassroomAnnouncements.Add(entity);
        await _db.SaveChangesAsync(ct);
        return ToDto(entity);
    }

    public async Task<List<TeacherScheduleItemDto>> GetScheduleAsync(string teacherUserId, bool isAdmin, CancellationToken ct = default)
    {
        var ownedClasses = await _db.Classrooms.AsNoTracking()
            .Where(c => isAdmin || c.TeacherId == teacherUserId)
            .Select(c => new { c.Id, c.Name })
            .ToDictionaryAsync(c => c.Id, c => c.Name, ct);

        var ownedIds = ownedClasses.Keys.ToHashSet();
        var ownedCourses = await _db.TeacherCourses.AsNoTracking()
            .Where(c => isAdmin || c.TeacherId == teacherUserId)
            .Select(c => new { c.Id, c.Title, c.StartDate, c.EndDate, c.ScheduleJson })
            .ToDictionaryAsync(c => c.Id, c => c, ct);
        var courseMilestones = ownedCourses.Values.SelectMany(course => new[]
        {
            course.StartDate.HasValue ? new TeacherScheduleItemDto
            {
                Id = $"{course.Id}:start", Kind = "course_start", Title = course.Title,
                ClassroomId = course.Id, ClassroomName = course.Title,
                ScheduledAt = course.StartDate.Value.ToString("o"), Status = "scheduled"
            } : null,
            course.EndDate.HasValue ? new TeacherScheduleItemDto
            {
                Id = $"{course.Id}:end", Kind = "course_end", Title = course.Title,
                ClassroomId = course.Id, ClassroomName = course.Title,
                ScheduledAt = course.EndDate.Value.ToString("o"), Status = "scheduled"
            } : null
        }).Where(item => item is not null).Cast<TeacherScheduleItemDto>();
        var courseSessions = ownedCourses.Values.SelectMany(course => ExpandRecurringCourseSessions(course.Id, course.Title, course.StartDate, course.EndDate, course.ScheduleJson)).ToList();
        var ownedCourseIds = ownedCourses.Keys.ToHashSet();

        var assignmentRows = await _db.Assignments.AsNoTracking()
            .Where(a => (a.CourseId != null && ownedCourseIds.Contains(a.CourseId)) || (a.CourseId == null && a.ClassroomId != null && ownedIds.Contains(a.ClassroomId)))
            .Select(a => new { a.Id, a.Title, a.ClassroomId, a.CourseId, a.DueDate, a.Status })
            .ToListAsync(ct);

        var examRows = await _db.TeacherExams.AsNoTracking()
            .Where(e => (e.CourseId != null && ownedCourseIds.Contains(e.CourseId)) || (e.CourseId == null && e.ClassroomId != null && ownedIds.Contains(e.ClassroomId)))
            .Select(e => new { e.Id, e.Title, e.ClassroomId, e.CourseId, e.OpenAt, e.CreatedAt, e.Status })
            .ToListAsync(ct);

        var assignments = assignmentRows.Select(a => new TeacherScheduleItemDto
        {
            Id = a.Id,
            Kind = "assignment_due",
            Title = a.Title,
            ClassroomId = a.CourseId ?? a.ClassroomId,
            ClassroomName = a.CourseId != null ? ownedCourses.GetValueOrDefault(a.CourseId)?.Title ?? "Khóa học" : ownedClasses.GetValueOrDefault(a.ClassroomId ?? string.Empty, string.Empty),
            ScheduledAt = a.DueDate.ToString("o"),
            Status = a.Status
        });

        var exams = examRows.Select(e => new TeacherScheduleItemDto
        {
            Id = e.Id,
            Kind = "exam_window",
            Title = e.Title,
            ClassroomId = e.CourseId ?? e.ClassroomId,
            ClassroomName = e.CourseId != null ? ownedCourses.GetValueOrDefault(e.CourseId)?.Title ?? "Khóa học" : ownedClasses.GetValueOrDefault(e.ClassroomId ?? string.Empty, string.Empty),
            ScheduledAt = (e.OpenAt ?? e.CreatedAt).ToString("o"),
            Status = e.Status
        });

        return assignments.Concat(exams).Concat(courseMilestones).Concat(courseSessions)
            .OrderBy(i => i.ScheduledAt)
            .ToList();
    }

    private static IEnumerable<TeacherScheduleItemDto> ExpandRecurringCourseSessions(string courseId, string courseTitle, DateTimeOffset? startDate, DateTimeOffset? endDate, string? scheduleJson)
    {
        if (string.IsNullOrWhiteSpace(scheduleJson)) return [];
        try
        {
            using var document = JsonDocument.Parse(scheduleJson);
            var root = document.RootElement;
            if (!root.TryGetProperty("version", out var version) || version.GetInt32() != 1 ||
                !root.TryGetProperty("recurringSlots", out var slots) || slots.ValueKind != JsonValueKind.Array) return [];
            var zone = TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");
            var today = TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, zone).Date;
            var rangeStart = startDate.HasValue ? DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(startDate.Value, zone).DateTime) : DateOnly.FromDateTime(today);
            var rangeEnd = endDate.HasValue ? DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(endDate.Value, zone).DateTime) : DateOnly.FromDateTime(today.AddDays(90));
            var start = rangeStart > DateOnly.FromDateTime(today) ? rangeStart : DateOnly.FromDateTime(today);
            var end = rangeEnd < DateOnly.FromDateTime(today.AddDays(90)) ? rangeEnd : DateOnly.FromDateTime(today.AddDays(90));
            var result = new List<TeacherScheduleItemDto>();
            foreach (var slot in slots.EnumerateArray())
            {
                if (!slot.TryGetProperty("weekday", out var weekday) || weekday.GetInt32() is < 1 or > 7 ||
                    !slot.TryGetProperty("startTime", out var startTimeNode) || !slot.TryGetProperty("endTime", out var endTimeNode)) continue;
                if (!TimeOnly.TryParse(startTimeNode.GetString(), out var startTime) || !TimeOnly.TryParse(endTimeNode.GetString(), out var endTime)) continue;
                var localDate = start;
                while (((int)localDate.DayOfWeek + 6) % 7 + 1 != weekday.GetInt32()) localDate = localDate.AddDays(1);
                for (; localDate <= end; localDate = localDate.AddDays(7))
                {
                    var localStart = localDate.ToDateTime(startTime, DateTimeKind.Unspecified);
                    var scheduledAt = new DateTimeOffset(localStart, zone.GetUtcOffset(localStart));
                    var delivery = slot.TryGetProperty("delivery", out var deliveryNode) ? deliveryNode.GetString() : null;
                    var location = slot.TryGetProperty("location", out var locationNode) ? locationNode.GetString() : null;
                    var details = delivery == "online" ? "Trực tuyến" : delivery == "in_person" ? "Trực tiếp" : "Kết hợp";
                    if (!string.IsNullOrWhiteSpace(location)) details += $" · {location}";
                    result.Add(new TeacherScheduleItemDto
                    {
                        Id = $"{courseId}:session:{localDate:yyyyMMdd}:{weekday}:{startTime:HHmm}",
                        Kind = "course_session", Title = $"Buổi học · {courseTitle}", ClassroomId = courseId,
                        ClassroomName = courseTitle, ScheduledAt = scheduledAt.ToString("o"), Status = "scheduled", Details = details
                    });
                }
            }
            return result;
        }
        catch (Exception ex) when (ex is JsonException or TimeZoneNotFoundException or InvalidTimeZoneException or InvalidOperationException or FormatException)
        {
            return [];
        }
    }

    private static bool IsSafeStorageUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url)) return false;
        var trimmed = url.Trim();
        if (trimmed.Contains("..")) return false;
        if (trimmed.StartsWith("/uploads/", StringComparison.OrdinalIgnoreCase)) return true;
        return Uri.TryCreate(trimmed, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps;
    }

    public async Task<TeacherAiAssistantResponseDto> RunAiAssistantAsync(TeacherAiAssistantRequestDto req, string teacherUserId, bool isAdmin, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(req.Prompt))
            throw new ValidationException("Prompt", "Yêu cầu gửi AI Trợ giảng không được để trống.");
        var trimmedPrompt = req.Prompt.Trim();
        if (trimmedPrompt.Length > 4000)
            throw new ValidationException("Prompt", "Yêu cầu gửi AI Trợ giảng không được vượt quá 4000 ký tự.");

        var mode = (req.Mode ?? "lesson_plan").Trim().ToLowerInvariant();
        if (!AllowedAiModes.Contains(mode))
            throw new ValidationException("Mode", "Chế độ AI Trợ giảng không hợp lệ.");

        var courseId = req.CourseId?.Trim();
        var classroomId = req.ClassroomId?.Trim();
        if (string.IsNullOrWhiteSpace(courseId) || !string.IsNullOrWhiteSpace(classroomId))
            throw new ValidationException("CourseId", "AI Trợ giảng chỉ hỗ trợ ngữ cảnh khóa học.");
        var course = await _db.TeacherCourses.AsNoTracking().FirstOrDefaultAsync(c => c.Id == courseId, ct)
            ?? throw new NotFoundException("Không tìm thấy khóa học.");
        if (!isAdmin && course.TeacherId != teacherUserId)
            throw new ForbiddenException("Bạn không có quyền truy cập khóa học của giáo viên khác.");
        if (course.Status != "approved")
            throw new ValidationException("CourseId", "Chỉ khóa học đã được duyệt mới dùng được làm ngữ cảnh giảng dạy.");
        var scopeId = course!.Id;
        var scopeName = course.Title;
        var grade = string.IsNullOrWhiteSpace(course.Grade) ? "12" : course.Grade.Trim();
        var subject = string.IsNullOrWhiteSpace(course.Subject) ? "Toán" : course.Subject.Trim();
        var studentCount = await _db.CourseEnrollments.AsNoTracking().CountAsync(e => e.CourseId == scopeId && (e.Status == "active" || e.Status == "settled"), ct);
        var assignmentCount = await _db.Assignments.AsNoTracking().CountAsync(a => a.CourseId == scopeId, ct);

        var dailyQuota = _configuration?.GetValue<int?>("Ai:TeacherDailyQuota") ?? 50;
        var monthlyQuota = _configuration?.GetValue<int?>("Ai:TeacherMonthlyQuota") ?? 500;
        string? reservationId = null;
        if (_aiUsageService != null)
        {
            reservationId = await _aiUsageService.TryReserveQuotaAsync(
                teacherUserId,
                $"teacher_assistant:{mode}",
                _llmProvider.ProviderName,
                _llmProvider.DefaultModel ?? "default",
                dailyQuota,
                monthlyQuota,
                ct);
            if (reservationId == null)
                throw new ValidationException("Quota", $"Bạn đã vượt quá hạn mức sử dụng AI Trợ giảng ({dailyQuota} lượt/ngày, {monthlyQuota} lượt/tháng).");
        }

        if (!_llmProvider.IsConfigured || _llmProvider is FakeLlmProvider)
        {
            if (_aiUsageService != null && reservationId != null)
                await _aiUsageService.ReleaseUsageReservationAsync(reservationId, CancellationToken.None);
            var isFake = _llmProvider is FakeLlmProvider;
            return new TeacherAiAssistantResponseDto
            {
                Content = $"[Bản nháp gợi ý cho khóa học {scopeName} — {subject} lớp {grade} ({studentCount} học sinh, {assignmentCount} bài tập)]\n" +
                          $"Chế độ: {mode}\nYêu cầu: {trimmedPrompt}\n\n" +
                          "Lưu ý: Nhà cung cấp LLM chưa được cấu hình API key thực tế tại hệ thống Admin; đây là khung soạn thảo an toàn để giáo viên hoàn thiện trước khi công bố.",
                RequiresTeacherConfirmation = true,
                ClassroomName = scopeName,
                CourseId = course.Id,
                CourseName = course.Title,
                StudentCount = studentCount,
                Provider = _llmProvider.ProviderName,
                Status = isFake ? "draft_only" : "unavailable",
                IsAiGenerated = false
            };
        }

        var systemPrompt = $"Bạn là AI Trợ giảng môn {subject} lớp {grade}. Chế độ: {mode}. Khóa học: {scopeName} ({studentCount} học sinh, {assignmentCount} bài tập). " +
                           "Chỉ hỗ trợ soạn giáo án, sinh bài tập/câu hỏi, ma trận đề và gợi ý nhận xét. Tuyệt đối không bịa điểm số.";
        var sw = Stopwatch.StartNew();
        LlmCompletionResponse llmResp;
        try
        {
            llmResp = await _llmProvider.GenerateCompletionAsync(new LlmCompletionRequest(
                Messages: [new LlmChatMessage("user", trimmedPrompt)],
                SystemPrompt: systemPrompt,
                Temperature: 0.4,
                MaxTokens: 1200,
                CancellationToken: ct));
        }
        catch
        {
            if (_aiUsageService != null && reservationId != null)
                await _aiUsageService.ReleaseUsageReservationAsync(reservationId, CancellationToken.None);
            throw;
        }
        sw.Stop();

        if (_aiUsageService != null && reservationId != null)
        {
            await _aiUsageService.FinalizeUsageReservationAsync(
                reservationId,
                llmResp.PromptTokens ?? 0,
                llmResp.CompletionTokens ?? 0,
                (int)sw.ElapsedMilliseconds,
                "success",
                null,
                ct);
        }
        if (_auditWriter != null)
        {
            await _auditWriter.WriteStaffAuditAsync("teacher_ai_assistant", "course", scopeId, null, JsonSerializer.Serialize(new { mode, grade, subject, provider = _llmProvider.ProviderName }), ct);
        }

        return new TeacherAiAssistantResponseDto
        {
            Content = llmResp.Content,
            RequiresTeacherConfirmation = true,
            ClassroomName = scopeName,
            CourseId = course.Id,
            CourseName = course.Title,
            StudentCount = studentCount,
            Provider = _llmProvider.ProviderName,
            Status = "completed",
            IsAiGenerated = true
        };
    }

    private static TeacherExamDto ToDto(TeacherExam e, string? scopeName = null) => new()
    {
        Id = e.Id,
        ClassroomId = e.ClassroomId,
        CourseId = e.CourseId,
        ScopeName = scopeName ?? string.Empty,
        SourceAssessmentId = e.SourceAssessmentId,
        LinkedAssignmentId = e.LinkedAssignmentId,
        Title = e.Title,
        DurationMinutes = e.DurationMinutes,
        ShuffleQuestions = e.ShuffleQuestions,
        OpenAt = e.OpenAt?.ToString("o"),
        CloseAt = e.CloseAt?.ToString("o"),
        PublishResults = e.PublishResults,
        Status = e.Status,
        CreatedAt = e.CreatedAt.ToString("o")
    };

    private static ClassroomMaterialDto ToDto(ClassroomMaterial m) => new()
    {
        Id = m.Id,
        ClassroomId = m.ClassroomId,
        CourseId = m.CourseId,
        Title = m.Title,
        Category = m.Category,
        FileName = m.FileName,
        MimeType = m.MimeType,
        FileSizeBytes = m.FileSizeBytes,
        FileHashSha256 = m.FileHashSha256,
        StoragePathOrUrl = m.StoragePathOrUrl,
        IsRevoked = m.IsRevoked,
        CreatedAt = m.CreatedAt.ToString("o")
    };

    private static ClassroomAnnouncementDto ToDto(ClassroomAnnouncement a) => new()
    {
        Id = a.Id,
        ClassroomId = a.ClassroomId,
        CourseId = a.CourseId,
        Title = a.Title,
        Body = a.Body,
        IsPinned = a.IsPinned,
        AttachmentUrl = a.AttachmentUrl,
        CreatedAt = a.CreatedAt.ToString("o")
    };
}
