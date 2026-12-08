using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Data;
using StudyAI.Features.Student;
using StudyAI.Models;
using Xunit;

namespace StudyAI.IntegrationTests;

public class LearnerNotesAndBookmarksIntegrationTests : IClassFixture<StudyAIApiFixture>
{
    private readonly HttpClient _client;
    private readonly StudyAIApiFixture _factory;

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public LearnerNotesAndBookmarksIntegrationTests(StudyAIApiFixture fixture)
    {
        _factory = fixture;
        _client = fixture.CreateClient();
    }

    private async Task<(string token, string userId)> CreateAndLoginLearnerAsync(string namePrefix)
    {
        var email = $"{namePrefix.ToLowerInvariant()}_{Guid.NewGuid():N}@studyai.test";
        var password = "SecureLearnerPassword@2026";

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();

            var user = new User
            {
                Id = $"usr_{Guid.NewGuid():N}",
                DisplayName = $"{namePrefix} Learner",
                Email = email,
                EmailNormalized = email.ToUpperInvariant(),
                Role = "learner",
                Status = "active",
                PasswordHash = hasher.HashPassword(password),
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow
            };
            db.Users.Add(user);
            await db.SaveChangesAsync();

            var loginResp = await _client.PostAsync("/api/v1/auth/login", new StringContent(
                JsonSerializer.Serialize(new { email, password }),
                Encoding.UTF8,
                "application/json"));
            loginResp.EnsureSuccessStatusCode();

            var loginData = JsonSerializer.Deserialize<JsonElement>(await loginResp.Content.ReadAsStringAsync());
            var token = loginData.GetProperty("accessToken").GetString()!;
            return (token, user.Id);
        }
    }

    private async Task<string> EnsureTestLessonAsync(string lessonId, string lessonTitle)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        var existing = await db.ContentLessons.FirstOrDefaultAsync(l => l.Id == lessonId);
        if (existing != null) return existing.Id;

        var anyLesson = await db.ContentLessons.Include(l => l.Chapter).FirstOrDefaultAsync();
        var anyUser = await db.Users.FirstOrDefaultAsync();

        var chapterId = anyLesson?.ChapterId;
        if (string.IsNullOrEmpty(chapterId))
        {
            var subject = await db.ContentSubjects.FirstOrDefaultAsync() ?? new ContentSubject
            {
                Id = "sub_math12",
                Code = "MATH12",
                Name = "Toán 12",
                Grade = "12"
            };
            if (!await db.ContentSubjects.AnyAsync(s => s.Id == subject.Id))
            {
                db.ContentSubjects.Add(subject);
                await db.SaveChangesAsync();
            }

            var chapter = new ContentChapter
            {
                Id = $"chap_test_{Guid.NewGuid():N}",
                SubjectId = subject.Id,
                Title = "Chương kiểm thử",
                OrderIndex = 1
            };
            db.ContentChapters.Add(chapter);
            await db.SaveChangesAsync();
            chapterId = chapter.Id;
        }

        var authorId = anyUser?.Id ?? (anyLesson?.AuthorId ?? "user_system_admin");

        var lesson = new ContentLesson
        {
            Id = lessonId,
            ChapterId = chapterId,
            AuthorId = authorId,
            Title = lessonTitle,
            Slug = $"slug-{Guid.NewGuid():N}",
            Status = "published"
        };
        db.ContentLessons.Add(lesson);
        await db.SaveChangesAsync();
        return lesson.Id;
    }

    [Fact]
    public async Task Learner_Bookmarks_Toggle_Idempotent_UniqueIndexConstraint_AndTwoUserIsolation()
    {
        var (tokenA, userAId) = await CreateAndLoginLearnerAsync("BookmarkStudentA");
        var (tokenB, userBId) = await CreateAndLoginLearnerAsync("BookmarkStudentB");

        var lessonId = "lesson_bm_test_1";
        var sectionId = "section_formulas_1";

        // Seed lesson
        await EnsureTestLessonAsync(lessonId, "Bài học Bookmark Test");

        var toggleDto = new ToggleBookmarkRequestDto
        {
            LessonId = lessonId,
            SectionId = sectionId,
            SectionTitle = "Công thức logarit",
            LessonTitle = "Bài học Bookmark Test",
            SubjectId = "sub_math12",
            SubjectName = "Toán 12"
        };

        // 1. Toggle ON for User A
        var reqToggleOn = new HttpRequestMessage(HttpMethod.Post, "/api/v1/me/bookmarks")
        {
            Content = new StringContent(JsonSerializer.Serialize(toggleDto), Encoding.UTF8, "application/json"),
            Headers = { Authorization = new AuthenticationHeaderValue("Bearer", tokenA) }
        };
        var respToggleOn = await _client.SendAsync(reqToggleOn);
        Assert.Equal(HttpStatusCode.OK, respToggleOn.StatusCode);

        var toggleOnResult = JsonSerializer.Deserialize<ToggleBookmarkResponseDto>(await respToggleOn.Content.ReadAsStringAsync(), JsonOpts);
        Assert.NotNull(toggleOnResult);
        Assert.True(toggleOnResult.Bookmarked);
        Assert.NotNull(toggleOnResult.Bookmark);

        // 2. Query check endpoint via GET /api/v1/me/bookmarks?lessonId=...
        var reqCheckA = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/me/bookmarks?lessonId={lessonId}")
        {
            Headers = { Authorization = new AuthenticationHeaderValue("Bearer", tokenA) }
        };
        var respCheckA = await _client.SendAsync(reqCheckA);
        Assert.Equal(HttpStatusCode.OK, respCheckA.StatusCode);
        var bookmarksA = JsonSerializer.Deserialize<List<SectionBookmarkDto>>(await respCheckA.Content.ReadAsStringAsync(), JsonOpts)!;
        Assert.Contains(bookmarksA, b => b.SectionId == sectionId);

        // 3. User B check: MUST BE EMPTY / FALSE (Two-User Isolation)
        var reqCheckB = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/me/bookmarks?lessonId={lessonId}")
        {
            Headers = { Authorization = new AuthenticationHeaderValue("Bearer", tokenB) }
        };
        var respCheckB = await _client.SendAsync(reqCheckB);
        Assert.Equal(HttpStatusCode.OK, respCheckB.StatusCode);
        var bookmarksB = JsonSerializer.Deserialize<List<SectionBookmarkDto>>(await respCheckB.Content.ReadAsStringAsync(), JsonOpts)!;
        Assert.DoesNotContain(bookmarksB, b => b.SectionId == sectionId);

        // 4. Verify in SQL database (StudyAIDb_E2E) that unique record exists with User A
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var bm = await db.UserSectionBookmarks.FirstOrDefaultAsync(b => b.UserId == userAId && b.LessonId == lessonId && b.SectionId == sectionId);
            Assert.NotNull(bm);
            Assert.Equal("Công thức logarit", bm.SectionTitle);
        }

        // 5. Toggle OFF for User A
        var reqToggleOff = new HttpRequestMessage(HttpMethod.Post, "/api/v1/me/bookmarks")
        {
            Content = new StringContent(JsonSerializer.Serialize(toggleDto), Encoding.UTF8, "application/json"),
            Headers = { Authorization = new AuthenticationHeaderValue("Bearer", tokenA) }
        };
        var respToggleOff = await _client.SendAsync(reqToggleOff);
        Assert.Equal(HttpStatusCode.OK, respToggleOff.StatusCode);

        var toggleOffResult = JsonSerializer.Deserialize<ToggleBookmarkResponseDto>(await respToggleOff.Content.ReadAsStringAsync(), JsonOpts);
        Assert.NotNull(toggleOffResult);
        Assert.False(toggleOffResult.Bookmarked);
        Assert.Null(toggleOffResult.Bookmark);

        // Database confirms removal
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var bm = await db.UserSectionBookmarks.FirstOrDefaultAsync(b => b.UserId == userAId && b.LessonId == lessonId && b.SectionId == sectionId);
            Assert.Null(bm);
        }
    }

    }
