using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Exceptions;
using StudyAI.Common.Validation;

namespace StudyAI.Features.Admin;

public class AdminTeachersService : IAdminTeachersService
{
    private readonly IApplicationDbContext _db;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IAuditWriter _auditWriter;
    private readonly IClock _clock;
    private readonly IIdGenerator _idGenerator;

    public AdminTeachersService(
        IApplicationDbContext db,
        IPasswordHasher passwordHasher,
        IAuditWriter auditWriter,
        IClock clock,
        IIdGenerator idGenerator)
    {
        _db = db;
        _passwordHasher = passwordHasher;
        _auditWriter = auditWriter;
        _clock = clock;
        _idGenerator = idGenerator;
    }

    private static bool TryMapTeacherStatus(string rawStatus, out string userStatus)
    {
        userStatus = rawStatus.Trim().ToLowerInvariant() switch
        {
            "active" => "active",
            "inactive" => "disabled",
            "pending" => "suspended",
            "suspended" => "suspended",
            "disabled" => "disabled",
            _ => string.Empty
        };
        return !string.IsNullOrEmpty(userStatus);
    }

    public async Task<List<AdminTeacherDto>> GetTeachersAsync(string? search = null, string? status = null, string? subject = null, CancellationToken ct = default)
    {
        var teachers = await BuildTeacherQuery(search, status, subject).OrderBy(u => u.DisplayName).ThenBy(u => u.Id).ToListAsync(ct);
        return await BuildTeacherDtosAsync(teachers, ct);
    }

    public async Task<TeacherDirectoryPageDto> GetContentTeachersPageAsync(string? search, string? status, string? subject, int page, int pageSize, CancellationToken ct = default)
    {
        var query = BuildTeacherQuery(search, status, subject);
        var totalCount = await query.CountAsync(ct);
        var teachers = await query.OrderBy(u => u.DisplayName).ThenBy(u => u.Id)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        var items = await BuildTeacherDtosAsync(teachers, ct);
        return new TeacherDirectoryPageDto(items, totalCount, page, pageSize);
    }

    private IQueryable<User> BuildTeacherQuery(string? search, string? status, string? subject)
    {
        var query = _db.Users.AsNoTracking().Where(u => u.Role == "teacher" && !u.IsDeleted);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var value = search.Trim().ToLowerInvariant();
            query = query.Where(u => (u.DisplayName != null && u.DisplayName.ToLower().Contains(value)) ||
                (u.Email != null && u.Email.ToLower().Contains(value)));
        }
        if (!string.IsNullOrWhiteSpace(status) && status != "all")
        {
            var raw = status.Trim().ToLowerInvariant();
            if (raw == "inactive") query = query.Where(u => u.Status == "disabled");
            else if (raw == "pending") query = query.Where(u => u.Status == "suspended" || u.Status == "pending");
            else if (raw == "active") query = query.Where(u => u.Status == "active");
            else if (TryMapTeacherStatus(raw, out var mappedStatus)) query = query.Where(u => u.Status == mappedStatus);
            else query = query.Where(u => u.Status == status);
        }
        if (!string.IsNullOrWhiteSpace(subject) && subject != "all")
        {
            var value = subject.Trim().ToLowerInvariant();
            query = query.Where(u =>
                (u.Grade != null && u.Grade != "" && ("Toán học " + u.Grade).ToLower().Contains(value)) ||
                ((u.Grade == null || u.Grade == "") && "toán học 12".Contains(value)));
        }
        return query;
    }

    private async Task<List<AdminTeacherDto>> BuildTeacherDtosAsync(List<User> teachers, CancellationToken ct)
    {
        var teacherIds = teachers.Select(t => t.Id).ToList();
        var dbProfiles = await _db.TeacherProfiles.AsNoTracking().Where(p => teacherIds.Contains(p.TeacherId))
            .ToDictionaryAsync(p => p.TeacherId, ct);
        var teacherCourses = await _db.TeacherCourses.AsNoTracking()
            .Where(c => teacherIds.Contains(c.TeacherId) && c.Status != "cancelled")
            .Select(c => new { c.Id, c.TeacherId, c.Title }).ToListAsync(ct);
        var courseIds = teacherCourses.Select(c => c.Id).ToList();
        var enrollmentCounts = await _db.CourseEnrollments.AsNoTracking()
            .Where(e => courseIds.Contains(e.CourseId) && (e.Status == "active" || e.Status == "settled"))
            .GroupBy(e => e.CourseId).Select(g => new { CourseId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.CourseId, x => x.Count, ct);
        var coursesByTeacher = teacherCourses.GroupBy(course => course.TeacherId)
            .ToDictionary(group => group.Key, group => group.ToList());
        var result = new List<AdminTeacherDto>(teachers.Count);
        foreach (var teacher in teachers)
        {
            coursesByTeacher.TryGetValue(teacher.Id, out var teacherCoursesForProfile);
            dbProfiles.TryGetValue(teacher.Id, out var profile);
            var courseRows = teacherCoursesForProfile ?? [];
            var status = teacher.Status switch
            {
                "active" => "active",
                "disabled" => "inactive",
                "suspended" => "pending",
                _ => teacher.Status ?? "active"
            };
            result.Add(new AdminTeacherDto
            {
                Id = teacher.Id,
                Name = teacher.DisplayName ?? teacher.Email ?? string.Empty,
                Email = teacher.Email ?? string.Empty,
                Phone = profile?.Phone ?? string.Empty,
                Subject = !string.IsNullOrWhiteSpace(teacher.Grade) ? $"Toán học {teacher.Grade}" : "Toán học 12",
                Classes = [],
                Courses = courseRows.Select(course => course.Title).ToList(),
                StudentCount = courseRows.Sum(course => enrollmentCounts.GetValueOrDefault(course.Id, 0)),
                Status = status,
                JoinedAt = teacher.CreatedAt.ToString("o"),
                Rating = 5.0,
                Qualifications = profile?.Qualifications ?? string.Empty,
                ExperienceYears = profile?.ExperienceYears ?? 0,
                Bio = profile?.Bio ?? string.Empty,
                AccountStatus = teacher.Status is "suspended" or "disabled" ? "LOCKED" : "ACTIVE"
            });
        }
        return result;
    }

    public async Task<TeacherKpisDto> GetTeacherKpisAsync(CancellationToken ct = default)
    {
        var thirtyDaysAgo = _clock.UtcNow.AddDays(-30);
        var teachers = _db.Users.AsNoTracking().Where(u => u.Role == "teacher" && !u.IsDeleted);

        return new TeacherKpisDto
        {
            TotalTeachers = await teachers.CountAsync(ct),
            ActiveTeaching = await teachers.CountAsync(t => t.Status == "active", ct),
            PendingOrLeave = await teachers.CountAsync(t => t.Status != "active", ct),
            NewTeachers = await teachers.CountAsync(t => t.CreatedAt >= thirtyDaysAgo, ct)
        };
    }

    public async Task<AdminTeacherDto> CreateTeacherAsync(SaveTeacherRequestDto req, string currentUserId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(req.Email) || !req.Email.Contains('@'))
            throw new ValidationException("Email", "Định dạng email giáo viên không hợp lệ.");
        if (string.IsNullOrWhiteSpace(req.Name))
            throw new ValidationException("Name", "Vui lòng nhập họ tên giáo viên.");

        var normalizedEmail = req.Email.Trim().ToLowerInvariant();
        var existing = await _db.Users.AnyAsync(u => u.EmailNormalized == normalizedEmail && !u.IsDeleted, ct);
        if (existing)
            throw new ConflictException("Email đã được sử dụng.");

        PasswordPolicyValidator.Validate(req.Password, "Password");
        string rawPassword = req.Password!.Trim();

        string initialStatus = "active";
        if (!string.IsNullOrWhiteSpace(req.AccountStatus) && req.AccountStatus.Trim().Equals("LOCKED", StringComparison.OrdinalIgnoreCase))
        {
            initialStatus = "suspended";
        }
        else if (!string.IsNullOrWhiteSpace(req.Status))
        {
            if (!TryMapTeacherStatus(req.Status, out initialStatus))
            {
                throw new ValidationException("Status", $"Trạng thái giáo viên không hợp lệ: '{req.Status}'. Cho phép: active, pending, inactive, suspended, disabled.");
            }
        }

        var newTeacher = new User
        {
            Id = _idGenerator.NewId("tch"),
            Email = req.Email.Trim(),
            EmailNormalized = normalizedEmail,
            PasswordHash = _passwordHasher.HashPassword(rawPassword),
            DisplayName = req.Name.Trim(),
            Role = "teacher",
            Grade = req.Subject.Replace("Toán học", "").Trim(),
            Status = initialStatus,
            IsDeleted = false,
            CreatedAt = _clock.UtcNow,
            UpdatedAt = _clock.UtcNow
        };
        _db.Users.Add(newTeacher);

        var newProfile = new TeacherProfile
        {
            Id = _idGenerator.NewId("tp"),
            TeacherId = newTeacher.Id,
            Phone = req.Phone?.Trim(),
            Qualifications = req.Qualifications?.Trim(),
            ExperienceYears = req.ExperienceYears ?? 0,
            Bio = req.Bio?.Trim(),
            CreatedAt = _clock.UtcNow,
            UpdatedAt = _clock.UtcNow
        };
        _db.TeacherProfiles.Add(newProfile);

        await _db.SaveChangesAsync(ct);

        await _auditWriter.WriteStaffAuditAsync(
            "teacher_created",
            "teacher",
            newTeacher.Id,
            null,
            JsonSerializer.Serialize(new { email = newTeacher.Email, name = newTeacher.DisplayName, subject = req.Subject }),
            ct);

        return new AdminTeacherDto
        {
            Id = newTeacher.Id,
            Name = newTeacher.DisplayName,
            Email = newTeacher.Email,
            Phone = newProfile.Phone ?? string.Empty,
            Subject = req.Subject,
            Classes = req.Classes ?? new List<string>(),
            Courses = [],
            StudentCount = 0,
            Status = newTeacher.Status,
            JoinedAt = newTeacher.CreatedAt.ToString("o"),
            Rating = 5.0,
            Qualifications = newProfile.Qualifications ?? string.Empty,
            ExperienceYears = newProfile.ExperienceYears,
            Bio = newProfile.Bio ?? string.Empty,
            AccountStatus = (newTeacher.Status == "suspended" || newTeacher.Status == "disabled") ? "LOCKED" : "ACTIVE"
        };
    }

    public async Task<AdminTeacherDto> UpdateTeacherAsync(string id, SaveTeacherRequestDto req, string currentUserId, CancellationToken ct = default)
    {
        var teacher = await _db.Users.FirstOrDefaultAsync(u => u.Id == id && u.Role == "teacher" && !u.IsDeleted, ct);
        if (teacher == null) throw new NotFoundException("Giáo viên", id);

        if (!string.IsNullOrWhiteSpace(req.Email))
        {
            var newEmail = req.Email.Trim().ToLowerInvariant();
            if (!newEmail.Contains('@'))
            {
                throw new ValidationException("Email", "Định dạng email giáo viên không hợp lệ.");
            }

            var duplicate = await _db.Users.AnyAsync(u => u.EmailNormalized == newEmail && u.Id != teacher.Id && !u.IsDeleted, ct);
            if (duplicate)
            {
                throw new ValidationException("Email", "Email đã được sử dụng bởi tài khoản khác.");
            }

            teacher.Email = req.Email.Trim();
            teacher.EmailNormalized = newEmail;
        }

        if (!string.IsNullOrWhiteSpace(req.AccountStatus))
        {
            var accStatus = req.AccountStatus.Trim().ToUpperInvariant();
            if (accStatus == "LOCKED")
            {
                teacher.Status = "suspended";
            }
            else if (accStatus == "ACTIVE")
            {
                teacher.Status = "active";
            }
            else
            {
                throw new ValidationException("AccountStatus", $"AccountStatus không hợp lệ: '{req.AccountStatus}'. Cho phép: ACTIVE, LOCKED.");
            }
        }
        else if (!string.IsNullOrWhiteSpace(req.Status))
        {
            if (!TryMapTeacherStatus(req.Status, out var mappedStatus))
            {
                throw new ValidationException("Status", $"Trạng thái giảng dạy không hợp lệ: '{req.Status}'. Cho phép: active, pending, inactive, suspended, disabled.");
            }
            teacher.Status = mappedStatus;
        }

        if (!string.IsNullOrWhiteSpace(req.Name)) teacher.DisplayName = req.Name.Trim();
        if (!string.IsNullOrWhiteSpace(req.Subject)) teacher.Grade = req.Subject.Replace("Toán học", "").Trim();
        teacher.UpdatedAt = _clock.UtcNow;

        var profile = await _db.TeacherProfiles.FirstOrDefaultAsync(p => p.TeacherId == teacher.Id, ct);
        if (profile == null)
        {
            profile = new TeacherProfile
            {
                Id = _idGenerator.NewId("tp"),
                TeacherId = teacher.Id,
                CreatedAt = _clock.UtcNow,
                UpdatedAt = _clock.UtcNow
            };
            _db.TeacherProfiles.Add(profile);
        }

        bool profileChanged = false;
        if (req.Phone != null)
        {
            profile.Phone = req.Phone.Trim();
            profileChanged = true;
        }
        if (req.Qualifications != null)
        {
            profile.Qualifications = req.Qualifications.Trim();
            profileChanged = true;
        }
        if (req.ExperienceYears.HasValue)
        {
            profile.ExperienceYears = req.ExperienceYears.Value;
            profileChanged = true;
        }
        if (req.Bio != null)
        {
            profile.Bio = req.Bio.Trim();
            profileChanged = true;
        }
        if (profileChanged)
        {
            profile.UpdatedAt = _clock.UtcNow;
        }

        await _db.SaveChangesAsync(ct);

        await _auditWriter.WriteStaffAuditAsync(
            "teacher_updated",
            "teacher",
            teacher.Id,
            null,
            JsonSerializer.Serialize(new { email = teacher.Email, name = teacher.DisplayName, status = teacher.Status }),
            ct);

        var teacherCourses = await _db.TeacherCourses.AsNoTracking()
            .Where(c => c.TeacherId == teacher.Id && c.Status != "cancelled")
            .Select(c => new { c.Id, c.Title })
            .ToListAsync(ct);
        var teacherCourseIds = teacherCourses.Select(c => c.Id).ToList();
        var courseEnrollmentCounts = await _db.CourseEnrollments.AsNoTracking()
            .Where(e => teacherCourseIds.Contains(e.CourseId) && (e.Status == "active" || e.Status == "settled"))
            .GroupBy(e => e.CourseId)
            .Select(g => new { CourseId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.CourseId, x => x.Count, ct);
        var totalStudents = courseEnrollmentCounts.Values.Sum();

        return new AdminTeacherDto
        {
            Id = teacher.Id,
            Name = teacher.DisplayName ?? teacher.Email ?? "",
            Email = teacher.Email ?? "",
            Phone = profile.Phone ?? "",
            Subject = !string.IsNullOrWhiteSpace(teacher.Grade) ? $"Toán học {teacher.Grade}" : "Toán học 12",
            Classes = [],
            Courses = teacherCourses.Select(c => c.Title).ToList(),
            StudentCount = totalStudents,
            Status = teacher.Status == "active" ? "active" : teacher.Status == "disabled" ? "inactive" : "pending",
            JoinedAt = teacher.CreatedAt.ToString("o"),
            Rating = 5.0,
            Qualifications = profile.Qualifications ?? "",
            ExperienceYears = profile.ExperienceYears,
            Bio = profile.Bio ?? "",
            AccountStatus = (teacher.Status == "suspended" || teacher.Status == "disabled") ? "LOCKED" : "ACTIVE"
        };
    }

    public async Task<bool> DeleteTeacherAsync(string id, string currentUserId, CancellationToken ct = default)
    {
        var teacher = await _db.Users.FirstOrDefaultAsync(u => u.Id == id && u.Role == "teacher" && !u.IsDeleted, ct);
        if (teacher == null) throw new NotFoundException("Giáo viên", id);

        teacher.IsDeleted = true;
        teacher.DeletedAt = _clock.UtcNow;
        teacher.Status = "disabled";
        teacher.UpdatedAt = _clock.UtcNow;

        await _db.SaveChangesAsync(ct);

        await _auditWriter.WriteStaffAuditAsync(
            "teacher_deleted",
            "teacher",
            teacher.Id,
            null,
            JsonSerializer.Serialize(new { email = teacher.Email }),
            ct);

        return true;
    }
}
