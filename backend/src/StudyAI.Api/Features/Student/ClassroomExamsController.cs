using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace StudyAI.Features.Student;

[ApiController]
[Authorize(Roles = "learner")]
[Route("api/v1/learner/classroom-exams")]
public sealed class ClassroomExamsController(IClassroomExamsService service) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();
        return Ok(await service.ListAsync(userId, ct));
    }
}
