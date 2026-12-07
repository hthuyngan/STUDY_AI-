using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using StudyAI.Common.Exceptions;
using StudyAI.Common.Validation;

namespace StudyAI.Features.Admin;

public class AdminUsersService : IAdminUsersService
{
    private readonly IApplicationDbContext _db;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IAuditWriter _auditWriter;
    private readonly IClock _clock;
    private readonly IIdGenerator _idGenerator;

    private static readonly HashSet<string> AllowedRoles = new(StringComparer.OrdinalIgnoreCase)
    {
        "admin", "teacher", "content", "learner", "support"
    };

    private static readonly HashSet<string> AllowedStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "active", "suspended", "disabled"
    };

    public AdminUsersService(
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

    public async Task<AdminUsersResponseDto> ListUsersAsync(
        string? role,
        string? status,
        string? search,
        int page,
        int pageSize,
        bool includeDeleted,
        string? sortBy = null,
        string? sortOrder = null,
        CancellationToken ct = default)
    {
        if (page < 1) page = 1;
        if (pageSize < 1) pageSize = 20;
        if (pageSize > 100) pageSize = 100;

        var query = _db.Users.AsQueryable();

        if (!includeDeleted)
        {
            query = query.Where(u => !u.IsDeleted);
        }

        if (!string.IsNullOrWhiteSpace(role) && role != "all")
        {
            var r = role.Trim().ToLower();
            query = query.Where(u => u.Role == r);
        }

        if (!string.IsNullOrWhiteSpace(status) && status != "all")
        {
            var s = status.Trim().ToLower();
            query = query.Where(u => u.Status == s);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(u =>
                (u.Email != null && u.Email.ToLower().Contains(term)) ||
                (u.DisplayName != null && u.DisplayName.ToLower().Contains(term)) ||
                u.Id.ToLower().Contains(term));
        }

        bool isAsc = string.Equals(sortOrder, "asc", StringComparison.OrdinalIgnoreCase);
        var normalizedSort = (sortBy ?? "createdAt").Trim().ToLowerInvariant();
        query = normalizedSort switch
        {
            "displayname" or "name" => isAsc ? query.OrderBy(u => u.DisplayName).ThenBy(u => u.Id) : query.OrderByDescending(u => u.DisplayName).ThenByDescending(u => u.Id),
            "email" => isAsc ? query.OrderBy(u => u.Email).ThenBy(u => u.Id) : query.OrderByDescending(u => u.Email).ThenByDescending(u => u.Id),
            "role" => isAsc ? query.OrderBy(u => u.Role).ThenBy(u => u.Id) : query.OrderByDescending(u => u.Role).ThenByDescending(u => u.Id),
            "status" => isAsc ? query.OrderBy(u => u.Status).ThenBy(u => u.Id) : query.OrderByDescending(u => u.Status).ThenByDescending(u => u.Id),
            "lastloginat" => isAsc ? query.OrderBy(u => u.LastLoginAt).ThenBy(u => u.Id) : query.OrderByDescending(u => u.LastLoginAt).ThenByDescending(u => u.Id),
            _ => isAsc ? query.OrderBy(u => u.CreatedAt).ThenBy(u => u.Id) : query.OrderByDescending(u => u.CreatedAt).ThenByDescending(u => u.Id),
        };

        var total = await query.CountAsync(ct);
        var users = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return new AdminUsersResponseDto
        {
            Items = users.Select(FormatUser).ToList(),
            Page = page,
            PageSize = pageSize,
            Total = total
        };
    }

    public async Task<AdminUserDetailDto> GetUserDetailAsync(string userId, bool includeDeleted, CancellationToken ct = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user == null || (!includeDeleted && user.IsDeleted))
        {
            throw new NotFoundException("Người dùng", userId);
        }

        var attempts = await _db.AssessmentAttempts
            .Where(a => a.UserId == userId)
            .OrderByDescending(a => a.CompletedAt ?? a.StartedAt)
            .Take(10)
            .ToListAsync(ct);

        var lessons = await _db.LessonProgresses
            .Where(lp => lp.UserId == userId)
            .OrderByDescending(lp => lp.UpdatedAt)
            .Take(10)
            .ToListAsync(ct);

        var normalizedScores = attempts
            .Select(GetNormalizedScore)
            .Where(s => s.HasValue)
            .Select(s => s!.Value)
            .ToList();

        var averageScore = normalizedScores.Count > 0 ? Math.Round(normalizedScores.Average(), 1) : 0.0;
        var completedLessonsCount = lessons.Count(l => l.OverallProgress >= 100);

        var assessments = attempts.Select(a => new UserAssessmentDto
        {
            Id = a.Id,
            Title = $"Bài kiểm tra {a.SubjectId ?? "Toán"}",
            SubjectName = a.SubjectId ?? "Toán học",
            Score = GetNormalizedScore(a),
            MaxScore = a.ScoreMax > 0 ? a.ScoreMax : 10.0,
            Status = a.SuccessStatus == "passed" ? "completed" : "failed",
            CompletedAt = (a.CompletedAt ?? a.StartedAt).ToString("o")
        }).ToList();

        var activities = lessons.Select(l => new AdminActivityDto
        {
            Id = l.Id.ToString(),
            Action = "lesson_progress_updated",
            Actor = user.DisplayName ?? user.Email ?? user.Id,
            TargetType = "lesson",
            TargetId = l.LessonId,
            Payload = JsonSerializer.Serialize(new { progress = l.OverallProgress }),
            Timestamp = l.UpdatedAt.ToString("o")
        }).ToList();

        int streakDays = 0;
        if (attempts.Count > 0 || lessons.Count > 0)
        {
            var activeDates = attempts.Select(a => (a.CompletedAt ?? a.StartedAt).Date)
                .Concat(lessons.Select(l => l.UpdatedAt.Date))
                .Distinct()
                .OrderByDescending(d => d)
                .ToList();

            var today = _clock.UtcNow.Date;
            if (activeDates.Contains(today) || activeDates.Contains(today.AddDays(-1)))
            {
                var checkDate = activeDates.Contains(today) ? today : today.AddDays(-1);
                while (activeDates.Contains(checkDate))
                {
                    streakDays++;
                    checkDate = checkDate.AddDays(-1);
                }
            }
        }

        var formatted = FormatUser(user);
        return new AdminUserDetailDto
        {
            Id = formatted.Id,
            Email = formatted.Email,
            DisplayName = formatted.DisplayName,
            Grade = formatted.Grade,
            Role = formatted.Role,
            Status = formatted.Status,
            IsDeleted = formatted.IsDeleted,
            DeletedAt = formatted.DeletedAt,
            CreatedAt = formatted.CreatedAt,
            LastLoginAt = formatted.LastLoginAt,
            TotalCompletedLessons = completedLessonsCount,
            AverageScore = averageScore,
            LearningProgress = new UserLearningProgressDto
            {
                CompletedLessons = completedLessonsCount,
                TotalLessons = lessons.Count,
                StreakDays = streakDays,
                RecentSubjects = new List<UserRecentSubjectDto>()
            },
            Assessments = assessments,
            Activities = activities
        };
    }

    public async Task<CreateUserResponseDto> CreateUserAsync(CreateUserRequestDto req, string currentUserId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(req.Email) || !req.Email.Contains('@'))
        {
            throw new ValidationException("Email", "Định dạng email không hợp lệ.");
        }

        if (string.IsNullOrWhiteSpace(req.DisplayName))
        {
            throw new ValidationException("DisplayName", "Tên hiển thị không được để trống.");
        }

        var normalizedEmail = req.Email.Trim().ToLowerInvariant();
        var exists = await _db.Users.AnyAsync(u => u.EmailNormalized == normalizedEmail, ct);
        if (exists)
        {
            throw new ConflictException("Email đã được sử dụng trong hệ thống.");
        }

        var role = (req.Role ?? "learner").Trim().ToLowerInvariant();
        if (!AllowedRoles.Contains(role))
        {
            throw new ValidationException("Role", $"Vai trò '{req.Role}' không hợp lệ.");
        }

        var status = (req.Status ?? "active").Trim().ToLowerInvariant();
        if (!AllowedStatuses.Contains(status))
        {
            throw new ValidationException("Status", $"Trạng thái '{req.Status}' không hợp lệ.");
        }

        PasswordPolicyValidator.Validate(req.Password, "Password");
        string rawPassword = req.Password!.Trim();

        var userId = _idGenerator.NewId("usr");
        var user = new User
        {
            Id = userId,
            Email = req.Email.Trim(),
            EmailNormalized = normalizedEmail,
            DisplayName = req.DisplayName.Trim(),
            PasswordHash = _passwordHasher.HashPassword(rawPassword),
            Role = role,
            Status = status,
            Grade = req.Grade,
            CreatedAt = _clock.UtcNow,
            UpdatedAt = _clock.UtcNow
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync(ct);

        await _auditWriter.WriteStaffAuditAsync(
            "user_created",
            "user",
            user.Id,
            null,
            JsonSerializer.Serialize(new { email = user.Email, role = user.Role, status = user.Status }),
            ct);

        return new CreateUserResponseDto
        {
            User = FormatUser(user),
            Message = "Người dùng đã được tạo thành công."
        };
    }

    public async Task<AdminUserDetailDto> UpdateUserAsync(string userId, UpdateUserRequestDto req, string currentUserId, CancellationToken ct = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user == null || user.IsDeleted)
        {
            throw new NotFoundException("Người dùng", userId);
        }

        var beforeState = JsonSerializer.Serialize(new { email = user.Email, displayName = user.DisplayName, grade = user.Grade, role = user.Role, status = user.Status });

        if (user.Role == "admin")
        {
            bool demoting = !string.IsNullOrWhiteSpace(req.Role) && req.Role.Trim().ToLowerInvariant() != "admin";
            bool deactivating = !string.IsNullOrWhiteSpace(req.Status) && req.Status.Trim().ToLowerInvariant() != "active";
            if (demoting || deactivating)
            {
                var activeAdminCount = await _db.Users.CountAsync(u => u.Role == "admin" && !u.IsDeleted && u.Status == "active", ct);
                if (activeAdminCount <= 1)
                {
                    if (demoting)
                        throw new ValidationException("Role", "Không thể hủy quyền quản trị viên hoạt động duy nhất trong hệ thống.");
                    if (deactivating)
                        throw new ValidationException("Status", "Không thể tạm khóa hoặc vô hiệu hóa quản trị viên hoạt động duy nhất.");
                }
            }
        }

        if (!string.IsNullOrWhiteSpace(req.DisplayName))
        {
            user.DisplayName = req.DisplayName.Trim();
        }

        if (!string.IsNullOrWhiteSpace(req.Grade))
        {
            user.Grade = req.Grade.Trim();
        }

        if (!string.IsNullOrWhiteSpace(req.Role) && AllowedRoles.Contains(req.Role.Trim().ToLowerInvariant()))
        {
            user.Role = req.Role.Trim().ToLowerInvariant();
        }

        if (!string.IsNullOrWhiteSpace(req.Status) && AllowedStatuses.Contains(req.Status.Trim().ToLowerInvariant()))
        {
            user.Status = req.Status.Trim().ToLowerInvariant();
        }

        user.UpdatedAt = _clock.UtcNow;
        await _db.SaveChangesAsync(ct);

        var afterState = JsonSerializer.Serialize(new { email = user.Email, displayName = user.DisplayName, grade = user.Grade, role = user.Role, status = user.Status });
        await _auditWriter.WriteStaffAuditAsync("admin_update_user", "user", user.Id, beforeState, afterState, ct);

        return await GetUserDetailAsync(user.Id, false, ct);
    }

    public async Task<AdminUserDto> UpdateUserRoleAsync(string userId, UpdateRoleRequestDto req, string currentUserId, CancellationToken ct = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user == null || user.IsDeleted) throw new NotFoundException("Người dùng", userId);

        var newRole = (req.Role ?? "").Trim().ToLowerInvariant();
        if (!AllowedRoles.Contains(newRole)) throw new ValidationException("Role", $"Vai trò '{req.Role}' không hợp lệ.");

        if (user.Role == "admin" && newRole != "admin")
        {
            var activeAdminCount = await _db.Users.CountAsync(u => u.Role == "admin" && !u.IsDeleted && u.Status == "active", ct);
            if (activeAdminCount <= 1)
            {
                throw new ValidationException("Role", "Không thể hủy quyền quản trị viên hoạt động duy nhất trong hệ thống.");
            }
        }

        if (user.Id == currentUserId && newRole != "admin")
        {
            throw new ForbiddenException("Không thể tự hạ quyền quản trị viên của chính mình.");
        }

        var oldRole = user.Role;
        user.Role = newRole;
        user.UpdatedAt = _clock.UtcNow;

        if (!string.Equals(oldRole, newRole, StringComparison.OrdinalIgnoreCase))
        {
            await RevokeUserSessionsAsync(userId, currentUserId, ct);
        }

        await _db.SaveChangesAsync(ct);

        await _auditWriter.WriteStaffAuditAsync(
            "admin_change_role",
            "user",
            user.Id,
            JsonSerializer.Serialize(new { role = oldRole }),
            JsonSerializer.Serialize(new { role = newRole }),
            ct);

        return FormatUser(user);
    }

    public async Task<AdminUserDto> UpdateUserStatusAsync(string userId, UpdateStatusRequestDto req, string currentUserId, CancellationToken ct = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user == null || user.IsDeleted) throw new NotFoundException("Người dùng", userId);

        var newStatus = (req.Status ?? "").Trim().ToLowerInvariant();
        if (!AllowedStatuses.Contains(newStatus)) throw new ValidationException("Status", $"Trạng thái '{req.Status}' không hợp lệ.");
        var reason = req.Reason?.Trim();
        if (reason?.Length > 500) throw new ValidationException("Reason", "Lý do không được vượt quá 500 ký tự.");
        if (reason?.Any(char.IsControl) == true) throw new ValidationException("Reason", "Lý do chứa ký tự không hợp lệ.");

        if (user.Role == "admin" && newStatus != "active")
        {
            var activeAdminCount = await _db.Users.CountAsync(u => u.Role == "admin" && !u.IsDeleted && u.Status == "active", ct);
            if (activeAdminCount <= 1)
            {
                throw new ValidationException("Status", "Không thể tạm khóa hoặc vô hiệu hóa quản trị viên hoạt động duy nhất.");
            }
        }

        if (user.Id == currentUserId && newStatus != "active")
        {
            throw new ForbiddenException("Không thể tự khóa tài khoản của chính mình.");
        }

        var oldStatus = user.Status;
        var now = _clock.UtcNow;
        user.Status = newStatus;
        user.UpdatedAt = now;

        if (newStatus is "suspended" or "disabled")
        {
            var sessions = await _db.RefreshSessions
                .Where(s => s.UserId == userId && s.RevokedAt == null)
                .ToListAsync(ct);
            foreach (var session in sessions) session.RevokedAt = now;
        }

        _db.StaffAuditLogs.Add(new StaffAuditLog
        {
            Id = _idGenerator.NewId("audit"),
            ActorUserId = currentUserId,
            Action = "admin_change_status",
            TargetType = "user",
            TargetId = user.Id,
            Payload = JsonSerializer.Serialize(new { before = new { status = oldStatus }, after = new { status = newStatus, reason }, timestamp = now }),
            CreatedAt = now
        });
        await _db.SaveChangesAsync(ct);

        return FormatUser(user);
    }

    public async Task<int> RevokeUserSessionsAsync(string userId, string currentUserId, CancellationToken ct = default)
    {
        var activeSessions = await _db.RefreshSessions
            .Where(s => s.UserId == userId && s.RevokedAt == null)
            .ToListAsync(ct);

        int count = activeSessions.Count;
        if (count > 0)
        {
            var now = _clock.UtcNow;
            foreach (var session in activeSessions)
            {
                session.RevokedAt = now;
            }
            await _db.SaveChangesAsync(ct);
        }

        await _auditWriter.WriteStaffAuditAsync(
            "admin_revoke_sessions",
            "user",
            userId,
            null,
            JsonSerializer.Serialize(new { revokedCount = count }),
            ct);

        return count;
    }

    public async Task<ResetPasswordResponseDto> ResetUserPasswordAsync(string userId, ResetPasswordRequestDto? req, string currentUserId, CancellationToken ct = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user == null || user.IsDeleted) throw new NotFoundException("Người dùng", userId);

        if (req == null)
        {
            throw new ValidationException("NewPassword", "Mật khẩu mới không được để trống.");
        }
        PasswordPolicyValidator.Validate(req.NewPassword, "NewPassword");
        string newPassword = req.NewPassword!.Trim();

        user.PasswordHash = _passwordHasher.HashPassword(newPassword);
        user.UpdatedAt = _clock.UtcNow;

        await RevokeUserSessionsAsync(userId, currentUserId, ct);
        await _db.SaveChangesAsync(ct);

        await _auditWriter.WriteStaffAuditAsync("admin_reset_password", "user", user.Id, null, null, ct);

        return new ResetPasswordResponseDto
        {
            Success = true,
            UserId = user.Id,
            Message = "Đặt lại mật khẩu thành công. Các phiên đăng nhập cũ đã bị hủy."
        };
    }

    public async Task<bool> DeleteUserAsync(string userId, string currentUserId, CancellationToken ct = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user == null) throw new NotFoundException("Người dùng", userId);

        if (user.Role == "admin")
        {
            var activeAdminCount = await _db.Users.CountAsync(u => u.Role == "admin" && !u.IsDeleted && u.Status == "active", ct);
            if (activeAdminCount <= 1)
            {
                throw new ValidationException("User", "Không thể xóa quản trị viên hoạt động duy nhất trong hệ thống.");
            }
        }

        if (userId == currentUserId)
        {
            throw new ForbiddenException("Không thể tự xóa tài khoản của chính mình.");
        }

        user.IsDeleted = true;
        user.DeletedAt = _clock.UtcNow;
        user.Status = "disabled";
        user.UpdatedAt = _clock.UtcNow;

        await RevokeUserSessionsAsync(userId, currentUserId, ct);
        await _db.SaveChangesAsync(ct);

        await _auditWriter.WriteStaffAuditAsync("admin_delete_user", "user", user.Id, null, null, ct);
        return true;
    }

    public object GetRoles()
    {
        return new
        {
            roles = new[]
            {
                new { role = "admin", name = "Quản trị viên", policy = "AdminOnly", isCoreProtected = true, description = "Toàn quyền quản trị hệ thống, người dùng, hạ tầng, báo cáo.", permissions = RolePermissionMap.GetPermissionsForRole("admin") },
                new { role = "teacher", name = "Giáo viên", policy = "StaffOnly", isCoreProtected = false, description = "Quản lý lớp học, phân công bài tập, chấm điểm và can thiệp sư phạm.", permissions = RolePermissionMap.GetPermissionsForRole("teacher") },
                new { role = "content", name = "Biên tập viên", policy = "ContentStaff", isCoreProtected = false, description = "Biên soạn chương trình, bài giảng, video, duyệt và xuất bản học liệu.", permissions = RolePermissionMap.GetPermissionsForRole("content") },
                new { role = "support", name = "Hỗ trợ", policy = "SupportStaff", isCoreProtected = false, description = "Tiếp nhận, phân loại và xử lý yêu cầu hỗ trợ người dùng.", permissions = RolePermissionMap.GetPermissionsForRole("support") },
                new { role = "learner", name = "Học viên", policy = "LearnerOnly", isCoreProtected = false, description = "Tham gia học tập theo lộ trình, làm bài trắc nghiệm và tương tác gia sư AI.", permissions = RolePermissionMap.GetPermissionsForRole("learner") }
            },
            isDynamicConfigEnabled = false,
            message = "Hệ thống STUDY_AI áp dụng kiến trúc phân quyền RBAC định nghĩa tại Backend. Mọi thay đổi vai trò sẽ tự động thu hồi phiên đăng nhập cũ."
        };
    }

    private static AdminUserDto FormatUser(User u)
    {
        return new AdminUserDto
        {
            Id = u.Id,
            Email = u.Email ?? "",
            DisplayName = u.DisplayName ?? "",
            Grade = u.Grade ?? "",
            Role = u.Role ?? "learner",
            Status = u.Status ?? "active",
            IsDeleted = u.IsDeleted,
            DeletedAt = u.DeletedAt.HasValue ? u.DeletedAt.Value.ToString("o") : null,
            CreatedAt = u.CreatedAt.ToString("o"),
            LastLoginAt = u.LastLoginAt.HasValue ? u.LastLoginAt.Value.ToString("o") : null
        };
    }

    private static double? GetNormalizedScore(AssessmentAttempt attempt)
    {
        if (attempt.ScoreScaled.HasValue)
        {
            var scaled = attempt.ScoreScaled.Value;
            if (scaled <= 1.0 && attempt.ScoreMax <= 1.0)
            {
                return Math.Round(scaled * 10.0, 2);
            }
            return Math.Round(scaled, 2);
        }

        if (attempt.ScoreRaw.HasValue)
        {
            var raw = attempt.ScoreRaw.Value;
            var max = attempt.ScoreMax > 0 ? attempt.ScoreMax : 10.0;
            return Math.Round((raw / max) * 10.0, 2);
        }

        return null;
    }

    public async Task<object> GetUserWalletAsync(string userId, int page, int pageSize, CancellationToken ct = default)
    {
        var userExists = await _db.Users.AsNoTracking().AnyAsync(u => u.Id == userId, ct);
        if (!userExists) throw new NotFoundException("Người dùng", userId);

        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var wallet = await _db.Wallets.AsNoTracking().FirstOrDefaultAsync(w => w.UserId == userId, ct);
        if (wallet == null)
        {
            return new
            {
                userId,
                hasWallet = false,
                balanceVnd = 0m,
                totalDepositedVnd = 0m,
                totalSpentVnd = 0m,
                transactions = new
                {
                    items = Array.Empty<object>(),
                    totalCount = 0,
                    page,
                    pageSize
                }
            };
        }

        var txQuery = _db.WalletTransactions.AsNoTracking().Where(t => t.WalletId == wallet.Id);
        var totalCount = await txQuery.CountAsync(ct);
        var items = await txQuery
            .OrderByDescending(t => t.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(t => new
            {
                t.Id,
                t.Type,
                t.AmountVnd,
                t.BalanceAfterVnd,
                t.Reference,
                t.Description,
                createdAt = t.CreatedAt.ToString("o")
            })
            .ToListAsync(ct);

        return new
        {
            userId,
            hasWallet = true,
            walletId = wallet.Id,
            balanceVnd = wallet.BalanceVnd,
            totalDepositedVnd = wallet.TotalDepositedVnd,
            totalSpentVnd = wallet.TotalSpentVnd,
            updatedAt = wallet.UpdatedAt.ToString("o"),
            transactions = new
            {
                items,
                totalCount,
                page,
                pageSize
            }
        };
    }

    public async Task<object> ListWalletsAsync(string? search, int page, int pageSize, string? status, string? sortBy, string? sortOrder, CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var query = from wallet in _db.Wallets.AsNoTracking()
                    join user in _db.Users.AsNoTracking() on wallet.UserId equals user.Id
                    select new { wallet, user };
        query = query.Where(x => !x.user.IsDeleted);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(x => x.user.Id.Contains(term) ||
                (x.user.Email != null && x.user.Email.Contains(term)) ||
                (x.user.DisplayName != null && x.user.DisplayName.Contains(term)));
        }
        if (!string.IsNullOrWhiteSpace(status))
        {
            var normalized = status.Trim().ToLowerInvariant();
            if (normalized is not ("active" or "suspended" or "disabled"))
                throw new ValidationException("Status", "Trạng thái ví không hợp lệ.");
            query = query.Where(x => x.user.Status == normalized);
        }
        var desc = string.Equals(sortOrder, "desc", StringComparison.OrdinalIgnoreCase);
        query = (sortBy?.Trim().ToLowerInvariant(), desc) switch
        {
            ("balance", false) => query.OrderBy(x => x.wallet.BalanceVnd).ThenBy(x => x.wallet.Id),
            ("balance", true) => query.OrderByDescending(x => x.wallet.BalanceVnd).ThenBy(x => x.wallet.Id),
            ("updatedat", false) => query.OrderBy(x => x.wallet.UpdatedAt).ThenBy(x => x.wallet.Id),
            ("updatedat", true) => query.OrderByDescending(x => x.wallet.UpdatedAt).ThenBy(x => x.wallet.Id),
            (_, false) => query.OrderBy(x => x.wallet.Id),
            _ => query.OrderByDescending(x => x.wallet.UpdatedAt).ThenBy(x => x.wallet.Id)
        };
        var total = await query.CountAsync(ct);
        var items = await query.Skip((page - 1) * pageSize).Take(pageSize)
            .Select(x => new
            {
                walletId = x.wallet.Id, userId = x.user.Id,
                user = new { x.user.DisplayName, x.user.Email, x.user.Role, status = x.user.Status },
                balanceVnd = x.wallet.BalanceVnd, updatedAt = x.wallet.UpdatedAt
            }).ToListAsync(ct);
        return new
        {
            items, page, pageSize, total,
            totalPages = (int)Math.Ceiling(total / (double)pageSize)
        };
    }

    public async Task<object> GetUserSubscriptionsAsync(string userId, int page, int pageSize, CancellationToken ct = default)
    {
        var userExists = await _db.Users.AsNoTracking().AnyAsync(u => u.Id == userId, ct);
        if (!userExists) throw new NotFoundException("Người dùng", userId);

        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var activeSub = await _db.UserSubscriptions.AsNoTracking()
            .Where(s => s.UserId == userId && s.Status == "active")
            .OrderByDescending(s => s.ExpiresAt)
            .Select(s => new
            {
                s.Id,
                s.PlanId,
                s.Status,
                startsAt = s.StartsAt.ToString("o"),
                expiresAt = s.ExpiresAt.HasValue ? s.ExpiresAt.Value.ToString("o") : null,
                s.PurchaseId,
                s.BenefitsSnapshotJson
            })
            .FirstOrDefaultAsync(ct);

        var historyQuery = _db.SubscriptionPurchases.AsNoTracking().Where(p => p.UserId == userId);
        var totalCount = await historyQuery.CountAsync(ct);
        var history = await historyQuery
            .OrderByDescending(p => p.PurchasedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(p => new
            {
                p.Id,
                p.PlanId,
                p.PaymentOrderId,
                p.PaymentMethod,
                p.AmountVnd,
                p.DurationDays,
                p.BenefitsJson,
                p.SubscriptionId,
                purchasedAt = p.PurchasedAt.ToString("o")
            })
            .ToListAsync(ct);

        return new
        {
            userId,
            activeSubscription = activeSub,
            history = new
            {
                items = history,
                totalCount,
                page,
                pageSize,
                totalPages = (int)Math.Ceiling(totalCount / (double)pageSize)
            }
        };
    }
}
