using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Http;
using System.Security.Claims;
using StudyAI.Features.Admin;
using StudyAI.Features.Content;

namespace StudyAI.UnitTests;

public sealed class ContentTeacherAuthorizationTests
{
    [Fact]
    public async Task ContentManagerProfileUpdateCannotChangeAccountIdentityOrStatus()
    {
        var service = new RecordingTeacherService();
        var controller = new ContentTeachersController(service)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal() } }
        };
        var request = new SaveTeacherRequestDto
        {
            Name = "Teacher Name",
            Subject = "Toán 12",
            Email = "replacement@example.test",
            Password = "must-not-forward",
            Status = "inactive",
            AccountStatus = "LOCKED",
            Phone = "0900000000",
            Qualifications = "Thạc sĩ",
            ExperienceYears = 8,
            Bio = "Hồ sơ chuyên môn"
        };

        var result = await controller.UpdateTeacher("teacher-id", request);

        Assert.IsType<OkObjectResult>(result);
        var forwarded = Assert.IsType<SaveTeacherRequestDto>(service.LastUpdate);
        Assert.Equal("Teacher Name", forwarded.Name);
        Assert.Equal("Toán 12", forwarded.Subject);
        Assert.Equal("0900000000", forwarded.Phone);
        Assert.Equal("Thạc sĩ", forwarded.Qualifications);
        Assert.Equal(8, forwarded.ExperienceYears);
        Assert.Equal("Hồ sơ chuyên môn", forwarded.Bio);
        Assert.Empty(forwarded.Email);
        Assert.Null(forwarded.Password);
        Assert.Null(forwarded.Status);
        Assert.Null(forwarded.AccountStatus);
    }

    [Fact]
    public async Task ContentManagerProfileUpdateRejectsOutOfRangeExperience()
    {
        var service = new RecordingTeacherService();
        var controller = new ContentTeachersController(service);
        var result = await controller.UpdateTeacher("teacher-id", new SaveTeacherRequestDto { ExperienceYears = 61 });
        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Null(service.LastUpdate);
    }

    private sealed class RecordingTeacherService : IAdminTeachersService
    {
        public SaveTeacherRequestDto? LastUpdate { get; private set; }

        public Task<List<AdminTeacherDto>> GetTeachersAsync(string? search = null, string? status = null, string? subject = null, CancellationToken ct = default)
            => Task.FromResult(new List<AdminTeacherDto>());
        public Task<TeacherDirectoryPageDto> GetContentTeachersPageAsync(string? search, string? status, string? subject, int page, int pageSize, CancellationToken ct = default)
            => Task.FromResult(new TeacherDirectoryPageDto([], 0, page, pageSize));
        public Task<TeacherKpisDto> GetTeacherKpisAsync(CancellationToken ct = default)
            => Task.FromResult(new TeacherKpisDto());
        public Task<AdminTeacherDto> CreateTeacherAsync(SaveTeacherRequestDto req, string currentUserId, CancellationToken ct = default)
            => Task.FromResult(new AdminTeacherDto());
        public Task<AdminTeacherDto> UpdateTeacherAsync(string id, SaveTeacherRequestDto req, string currentUserId, CancellationToken ct = default)
        {
            LastUpdate = req;
            return Task.FromResult(new AdminTeacherDto());
        }
        public Task<bool> DeleteTeacherAsync(string id, string currentUserId, CancellationToken ct = default)
            => Task.FromResult(false);
    }
}
