using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using StudyAI.Models;
using Xunit;

namespace StudyAI.IntegrationTests;

public class AdminCoursesIntegrationTests : IClassFixture<StudyAIApiFixture>
{
    private readonly HttpClient _client;
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    public AdminCoursesIntegrationTests(StudyAIApiFixture factory)
    {
        _client = factory.CreateClient();
    }

    private async Task<string> LoginAsync(string email, string password)
    {
        var resp = await _client.PostAsync("/api/v1/auth/login", new StringContent(
            JsonSerializer.Serialize(new UserLoginRequestDto { Email = email, Password = password }),
            Encoding.UTF8, "application/json"));
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var auth = JsonSerializer.Deserialize<AuthResponseDto>(await resp.Content.ReadAsStringAsync(), JsonOpts)!;
        return auth.AccessToken;
    }

    [Fact]
    public async Task TeacherCourseApprovalWorkflow_EndToEnd_WorksAndEnforcesRbacAndTransitions()
    {
        var adminToken = await LoginAsync("admin@studyai.internal", "Admin@123456");
        var teacherEmail = $"teacher_{Guid.NewGuid():N}@studyai.internal";
        var createTeacherReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/admin/users")
        {
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                email = teacherEmail,
                displayName = "Test Teacher",
                role = "teacher",
                password = "Teacher@123456"
            }), Encoding.UTF8, "application/json")
        };
        createTeacherReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        Assert.Equal(HttpStatusCode.Created, (await _client.SendAsync(createTeacherReq)).StatusCode);

        var teacherToken = await LoginAsync(teacherEmail, "Teacher@123456");
        var learnerToken = await LoginAsync("learner@studyai.internal", "Learner@123456");

        // 1. Teacher creates draft course
        var createReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/teacher/courses")
        {
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                title = "Toán 12 Nâng Cao",
                description = "Ôn thi THPT Quốc gia",
                subject = "Toán",
                grade = "12",
                priceVnd = 299000
            }), Encoding.UTF8, "application/json")
        };
        createReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", teacherToken);
        var createResp = await _client.SendAsync(createReq);
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        using var createdDoc = JsonDocument.Parse(await createResp.Content.ReadAsStringAsync());
        var courseId = createdDoc.RootElement.GetProperty("id").GetString()!;
        Assert.Equal("draft", createdDoc.RootElement.GetProperty("status").GetString());

        // 2. Student cannot see draft course
        var studentListReq1 = new HttpRequestMessage(HttpMethod.Get, "/api/v1/student/courses");
        studentListReq1.Headers.Authorization = new AuthenticationHeaderValue("Bearer", learnerToken);
        var studentListResp1 = await _client.SendAsync(studentListReq1);
        Assert.Equal(HttpStatusCode.OK, studentListResp1.StatusCode);
        Assert.DoesNotContain(courseId, await studentListResp1.Content.ReadAsStringAsync());

        // The direct publish bypass route has been retired; submission is the only teacher transition.
        var publishReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/teacher/courses/{courseId}/publish");
        publishReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", teacherToken);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.SendAsync(publishReq)).StatusCode);

        // 3. Teacher submits course -> pending
        var submitReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/teacher/courses/{courseId}/submit");
        submitReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", teacherToken);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(submitReq)).StatusCode);

        // 4. Teacher cannot approve own course -> 403
        var teacherApproveReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/content/courses/{courseId}/approve");
        teacherApproveReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", teacherToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(teacherApproveReq)).StatusCode);

        var contentToken = await LoginAsync("content@studyai.internal", "Content@123456");

        // 5. Admin-only identity cannot access moderation.
        var adminApproveReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/content/courses/{courseId}/approve");
        adminApproveReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await _client.SendAsync(adminApproveReq)).StatusCode);

        // 6. Content Manager rejects without reason -> 400
        var badRejectReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/content/courses/{courseId}/reject")
        {
            Content = new StringContent(JsonSerializer.Serialize(new { reason = "   " }), Encoding.UTF8, "application/json")
        };
        badRejectReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", contentToken);
        Assert.Equal(HttpStatusCode.BadRequest, (await _client.SendAsync(badRejectReq)).StatusCode);

        // 7. Content Manager rejects with reason -> rejected
        var rejectReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/content/courses/{courseId}/reject")
        {
            Content = new StringContent(JsonSerializer.Serialize(new { reason = "Thiếu đề cương chi tiết" }), Encoding.UTF8, "application/json")
        };
        rejectReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", contentToken);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(rejectReq)).StatusCode);

        // 8. Teacher resubmits -> pending
        var resubmitReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/teacher/courses/{courseId}/submit");
        resubmitReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", teacherToken);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(resubmitReq)).StatusCode);

        // 9. Content Manager approves -> approved
        var approveReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/content/courses/{courseId}/approve");
        approveReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", contentToken);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(approveReq)).StatusCode);

        // Approved courses are immutable to their owner; edits require a new review cycle.
        var editApprovedReq = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/teacher/courses/{courseId}")
        {
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                title = "Toán 12 đã sửa sau duyệt",
                description = "Nội dung thay đổi",
                subject = "Toán",
                grade = "12",
                priceVnd = 299000
            }), Encoding.UTF8, "application/json")
        };
        editApprovedReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", teacherToken);
        Assert.Equal(HttpStatusCode.Conflict, (await _client.SendAsync(editApprovedReq)).StatusCode);

        // 10. Double approve -> 409 Conflict
        var doubleApproveReq = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/content/courses/{courseId}/approve");
        doubleApproveReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", contentToken);
        Assert.Equal(HttpStatusCode.Conflict, (await _client.SendAsync(doubleApproveReq)).StatusCode);

        // 11. Student now sees approved course
        var studentListReq2 = new HttpRequestMessage(HttpMethod.Get, "/api/v1/student/courses");
        studentListReq2.Headers.Authorization = new AuthenticationHeaderValue("Bearer", learnerToken);
        var studentListResp2 = await _client.SendAsync(studentListReq2);
        Assert.Equal(HttpStatusCode.OK, studentListResp2.StatusCode);
        Assert.Contains(courseId, await studentListResp2.Content.ReadAsStringAsync());
    }
}
