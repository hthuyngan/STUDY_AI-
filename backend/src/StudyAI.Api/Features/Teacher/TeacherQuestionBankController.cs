using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace StudyAI.Features.Teacher;

[ApiController]
[Authorize(Roles = "teacher,admin")]
[Route("api/v1/teacher/question-bank")]
public sealed class TeacherQuestionBankController(ITeacherQuestionBankService service) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] string? search, [FromQuery] int page = 1, CancellationToken ct = default)
    {
        const int pageSize = 20;
        if (page is < 1 or > int.MaxValue / pageSize || search?.Length > 200)
            return BadRequest(new { detail = "Thông tin tìm kiếm không hợp lệ." });

        return Ok(await service.ListAsync(search, page, ct));
    }
}
