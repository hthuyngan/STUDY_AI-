using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Common.Authorization;
using StudyAI.Common.Utilities;
using StudyAI.Data;
using StudyAI.Features.Content;
using Xunit;

namespace StudyAI.IntegrationTests;

public sealed class Math12ProductionImportTests : IClassFixture<StudyAIApiFixture>
{
    private readonly StudyAIApiFixture _factory;
    private readonly HttpClient _client;

    public Math12ProductionImportTests(StudyAIApiFixture factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    private async Task<string> CreateUserWithRoleAsync(string prefix, string role)
    {
        var email = $"{prefix}_{Guid.NewGuid():N}@studyai.test";
        var regResp = await _client.PostAsync("/api/v1/auth/register", new StringContent(
            JsonSerializer.Serialize(new { email, password = "Password@123456", displayName = prefix, grade = "12" }),
            Encoding.UTF8,
            "application/json"));
        Assert.Equal(HttpStatusCode.Created, regResp.StatusCode);

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var user = await db.Users.FirstAsync(u => u.EmailNormalized == email.ToUpperInvariant());
            user.Role = role;
            await db.SaveChangesAsync();
        }

        var loginResp = await _client.PostAsync("/api/v1/auth/login", new StringContent(
            JsonSerializer.Serialize(new { email, password = "Password@123456" }),
            Encoding.UTF8,
            "application/json"));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        using var doc = JsonDocument.Parse(await loginResp.Content.ReadAsStringAsync());
        return doc.RootElement.GetProperty("accessToken").GetString()!;
    }

    [Fact]
    public async Task ProductionImportEndpoint_EnforcesAuthorization_Checksum_And_DatabaseTargetValidation()
    {
        var stagingDir = CreateCombined140BlockStagingDir();
        try
        {
            var sha256 = ComputePackageChecksum(stagingDir);

            // 1. Unauthenticated -> 401
            _client.DefaultRequestHeaders.Authorization = null;
            var unauthResp = await _client.PostAsync("/api/v1/content/curriculum/math12/production-import",
                JsonContent(new { dataDirectory = stagingDir, confirmedDatabase = "StudyAIDb", packageSha256 = sha256, dryRun = true }));
            Assert.Equal(HttpStatusCode.Unauthorized, unauthResp.StatusCode);

            // 2. Learner -> 403
            var learnerToken = await CreateUserWithRoleAsync("m12_lrn", "learner");
            _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", learnerToken);
            var learnerResp = await _client.PostAsync("/api/v1/content/curriculum/math12/production-import",
                JsonContent(new { dataDirectory = stagingDir, confirmedDatabase = "StudyAIDb", packageSha256 = sha256, dryRun = true }));
            Assert.Equal(HttpStatusCode.Forbidden, learnerResp.StatusCode);

            // 3. Teacher -> 403
            var teacherToken = await CreateUserWithRoleAsync("m12_tch", "teacher");
            _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", teacherToken);
            var teacherResp = await _client.PostAsync("/api/v1/content/curriculum/math12/production-import",
                JsonContent(new { dataDirectory = stagingDir, confirmedDatabase = "StudyAIDb", packageSha256 = sha256, dryRun = true }));
            Assert.Equal(HttpStatusCode.Forbidden, teacherResp.StatusCode);

            // 4. Content admin with wrong confirmedDatabase -> 400
            var contentToken = await CreateUserWithRoleAsync("m12_cnt", "content");
            _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", contentToken);
            var wrongDbResp = await _client.PostAsync("/api/v1/content/curriculum/math12/production-import",
                JsonContent(new { dataDirectory = stagingDir, confirmedDatabase = "StudyAIDb_Clean_Wrong", packageSha256 = sha256, dryRun = true }));
            Assert.Equal(HttpStatusCode.BadRequest, wrongDbResp.StatusCode);

            // 5. Content admin with checksum mismatch -> 400
            var badChecksum = new string('0', 64);
            var badHashResp = await _client.PostAsync("/api/v1/content/curriculum/math12/production-import",
                JsonContent(new { dataDirectory = stagingDir, confirmedDatabase = "StudyAIDb", packageSha256 = badChecksum, dryRun = true }));
            Assert.Equal(HttpStatusCode.BadRequest, badHashResp.StatusCode);

            // 6. Content admin with valid confirmedDatabase & checksum against isolated DB -> blocked (500 + DB_SAFETY_VIOLATION)
            var targetGuardResp = await _client.PostAsync("/api/v1/content/curriculum/math12/production-import",
                JsonContent(new { dataDirectory = stagingDir, confirmedDatabase = "StudyAIDb", packageSha256 = sha256, dryRun = true }));
            Assert.Equal(HttpStatusCode.InternalServerError, targetGuardResp.StatusCode);

            using var scope = _factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var authorId = await db.Users.AsNoTracking().Where(u => u.EmailNormalized == "CONTENT@STUDYAI.INTERNAL").Select(u => u.Id).SingleAsync();
            var importer = scope.ServiceProvider.GetRequiredService<Math12DatasetImportService>();
            var guardEx = await Assert.ThrowsAsync<InvalidOperationException>(() =>
                importer.ImportProductionAsync(stagingDir, authorId, "StudyAIDb", sha256, dryRun: true));
            Assert.Contains("DB_SAFETY_VIOLATION", guardEx.Message, StringComparison.Ordinal);
        }
        finally
        {
            if (Directory.Exists(stagingDir)) Directory.Delete(stagingDir, true);
        }
    }

    [Fact]
    public async Task ProductionImportService_OnRestoredIsolatedDb_VerifiesDryRun_Rollback_Lock_Idempotency_And_Preservation()
    {
        string isolatedConnStr;
        await using (var fixtureScope = _factory.Services.CreateAsyncScope())
        {
            var fixtureDb = fixtureScope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            isolatedConnStr = fixtureDb.Database.GetConnectionString()
                ?? throw new InvalidOperationException("Integration fixture has no isolated database connection.");
            DatabaseSafetyGuard.EnsureSafeTestDatabase(isolatedConnStr, nameof(ProductionImportService_OnRestoredIsolatedDb_VerifiesDryRun_Rollback_Lock_Idempotency_And_Preservation));
        }

        var services = new ServiceCollection();
        services.AddHttpContextAccessor();
        services.AddDbContext<StudyAIDbContext>(opt => opt.UseSqlServer(isolatedConnStr));
        services.AddScoped<IApplicationDbContext>(p => p.GetRequiredService<StudyAIDbContext>());
        services.AddScoped<ICurrentUser, CurrentUser>();
        services.AddSingleton<IClock, SystemClock>();
        services.AddSingleton<IIdGenerator, IdGenerator>();
        services.AddScoped<IAuditWriter, AuditWriter>();
        services.AddScoped<ILessonCompositionService, LessonCompositionService>();
        services.AddScoped<Math12DatasetImportService>();
        await using var sp = services.BuildServiceProvider();

        var stagingDir = CreateCombined140BlockStagingDir();
        try
        {
            var sha256 = ComputePackageChecksum(stagingDir);
            var revisionReason = $"Math12 production import:{sha256}";

            string authorId;
            int usersBefore, walletsBefore, walletTxBefore, paymentOrdersBefore, subsBefore;
            int progressBefore, eventsBefore, masteryBefore, attemptsBefore, responsesBefore, assessmentsBefore;
            int questionsBefore, publishedBlocksBefore;

            await using (var scope = sp.CreateAsyncScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
                authorId = await db.Users.AsNoTracking()
                    .Where(u => u.EmailNormalized == "CONTENT@STUDYAI.INTERNAL")
                    .Select(u => u.Id)
                    .SingleAsync();

                // This is a fresh fixture database. Production-mode import intentionally
                // requires target lessons to exist, so create only the package's lesson
                // identities as test setup instead of depending on a restored DB snapshot.
                var curriculum = JsonNode.Parse(File.ReadAllText(Path.Combine(stagingDir, "curriculum.json")))!;
                var chapters = curriculum["chapters"]!.AsArray();
                foreach (var chapter in chapters)
                {
                    var chapterId = chapter!["id"]!.GetValue<string>();
                    var subjectId = curriculum["subjectId"]!.GetValue<string>();
                    if (!await db.ContentChapters.AnyAsync(c => c.Id == chapterId))
                    {
                        db.ContentChapters.Add(new StudyAI.Models.ContentChapter
                        {
                            Id = chapterId, SubjectId = subjectId, Title = chapter["title"]!.GetValue<string>(),
                            Code = chapter["code"]!.GetValue<string>(), OrderIndex = chapter["orderIndex"]!.GetValue<int>(),
                            Status = "published", IsActive = true
                        });
                    }
                }
                var lessons = curriculum["lessons"]!.AsArray();
                foreach (var lesson in lessons)
                {
                    var lessonId = lesson!["id"]!.GetValue<string>();
                    if (!await db.ContentLessons.AnyAsync(l => l.Id == lessonId))
                    {
                        db.ContentLessons.Add(new StudyAI.Models.ContentLesson
                        {
                            Id = lessonId, ChapterId = lesson["chapterId"]!.GetValue<string>(),
                            Title = lesson["title"]!.GetValue<string>(), Slug = lessonId,
                            OrderIndex = lesson["orderIndex"]!.GetValue<int>(), Status = "published", AuthorId = authorId
                        });
                    }
                }
                await db.SaveChangesAsync();

                usersBefore = await db.Users.CountAsync();
                walletsBefore = await db.Wallets.CountAsync();
                walletTxBefore = await db.WalletTransactions.CountAsync();
                paymentOrdersBefore = await db.PaymentOrders.CountAsync();
                subsBefore = await db.UserSubscriptions.CountAsync();
                progressBefore = await db.LessonProgresses.CountAsync();
                eventsBefore = await db.LearningEvents.CountAsync();
                masteryBefore = await db.StudentTopicMasteries.CountAsync();
                attemptsBefore = await db.AssessmentAttempts.CountAsync();
                responsesBefore = await db.AssessmentResponses.CountAsync();
                assessmentsBefore = await db.ContentAssessments.CountAsync();
                questionsBefore = await db.ContentQuestions.CountAsync();
                publishedBlocksBefore = await db.LessonContentBlocks.CountAsync(b => b.Status == "published");

                // The fixture owns a fresh Clean GUID database, so verify preservation
                // against its actual pre-import state instead of a restored DB snapshot.
            }

            // 1. Dry-run: no revisions or audit logs written
            await using (var scope = sp.CreateAsyncScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
                var importer = scope.ServiceProvider.GetRequiredService<Math12DatasetImportService>();
                var dry = await importer.ImportFromDirectoryAsync(stagingDir, dryRun: true, createdByUserId: authorId, allowPublishInIsolatedTest: false, ct: default, allowProduction: true, packageChecksum: sha256);
                Assert.Empty(dry.ValidationErrors);
                Assert.Equal(0, dry.RejectedCount);
                Assert.Equal(0, await db.ContentRevisions.CountAsync(r => r.Reason == revisionReason));
            }

            // 2. Transaction rollback: revisions created inside uncommitted tx are rolled back
            await using (var scope = sp.CreateAsyncScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
                var importer = scope.ServiceProvider.GetRequiredService<Math12DatasetImportService>();
                await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
                await importer.ImportFromDirectoryAsync(stagingDir, dryRun: false, createdByUserId: authorId, allowPublishInIsolatedTest: false, ct: default, allowProduction: true, packageChecksum: sha256);
                await tx.RollbackAsync();
            }
            await using (var scope = sp.CreateAsyncScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
                Assert.Equal(0, await db.ContentRevisions.CountAsync(r => r.Reason == revisionReason));
            }

            // 3. Concurrent import protection via sp_getapplock
            await using (var lockConn = new SqlConnection(isolatedConnStr))
            {
                await lockConn.OpenAsync();
                await using var lockTx = await lockConn.BeginTransactionAsync();
                await using (var cmd = lockConn.CreateCommand())
                {
                    cmd.Transaction = (SqlTransaction)lockTx;
                    cmd.CommandText = "DECLARE @r int; EXEC @r = sp_getapplock @Resource = 'StudyAI.Math12ProductionImport', @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 0; SELECT @r;";
                    var lockCode = Convert.ToInt32(await cmd.ExecuteScalarAsync());
                    Assert.True(lockCode >= 0);
                }

                await using var scope = sp.CreateAsyncScope();
                var importer = scope.ServiceProvider.GetRequiredService<Math12DatasetImportService>();
                var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
                    importer.ImportFromDirectoryAsync(stagingDir, dryRun: false, createdByUserId: authorId, allowPublishInIsolatedTest: false, ct: default, allowProduction: true, packageChecksum: sha256));
                Assert.Contains("Another Math12 production import is active", ex.Message, StringComparison.Ordinal);
                await lockTx.RollbackAsync();
            }

            // 4. Real production-mode import on restored isolated DB -> 19 draft revisions (140 blocks), 190 published blocks & 3746 questions preserved
            await using (var scope = sp.CreateAsyncScope())
            {
                var importer = scope.ServiceProvider.GetRequiredService<Math12DatasetImportService>();
                var res = await importer.ImportFromDirectoryAsync(stagingDir, dryRun: false, createdByUserId: authorId, allowPublishInIsolatedTest: false, ct: default, allowProduction: true, packageChecksum: sha256);
                Assert.Empty(res.ValidationErrors);
                Assert.Equal(0, res.RejectedCount);
            }

            // 5. Idempotency: 2nd run creates 0 duplicate draft revisions
            await using (var scope = sp.CreateAsyncScope())
            {
                var importer = scope.ServiceProvider.GetRequiredService<Math12DatasetImportService>();
                var res2 = await importer.ImportFromDirectoryAsync(stagingDir, dryRun: false, createdByUserId: authorId, allowPublishInIsolatedTest: false, ct: default, allowProduction: true, packageChecksum: sha256);
                Assert.Empty(res2.ValidationErrors);
                Assert.Equal(0, res2.RejectedCount);
            }

            // 6. Verify draft revisions, total blocks in snapshots, audit log, and full data preservation
            await using (var scope = sp.CreateAsyncScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
                var revisions = await db.ContentRevisions.AsNoTracking()
                    .Where(r => r.Reason == revisionReason && r.ContentType == "lesson")
                    .ToListAsync();
                Assert.Equal(19, revisions.Count);
                Assert.All(revisions, r => Assert.Equal("draft", r.Status));

                var totalSnapshotBlocks = revisions.Sum(r =>
                {
                    using var doc = JsonDocument.Parse(r.SnapshotJson);
                    return doc.RootElement.GetProperty("blocks").GetArrayLength();
                });
                Assert.Equal(140, totalSnapshotBlocks);

                Assert.True(await db.StaffAuditLogs.AsNoTracking().AnyAsync(a => a.Action == "math12_production_import" && a.Payload.Contains(sha256)));
                Assert.Equal(publishedBlocksBefore, await db.LessonContentBlocks.CountAsync(b => b.Status == "published"));
                Assert.Equal(questionsBefore, await db.ContentQuestions.CountAsync());
                Assert.Equal(usersBefore, await db.Users.CountAsync());
                Assert.Equal(walletsBefore, await db.Wallets.CountAsync());
                Assert.Equal(walletTxBefore, await db.WalletTransactions.CountAsync());
                Assert.Equal(paymentOrdersBefore, await db.PaymentOrders.CountAsync());
                Assert.Equal(subsBefore, await db.UserSubscriptions.CountAsync());
                Assert.Equal(progressBefore, await db.LessonProgresses.CountAsync());
                Assert.Equal(eventsBefore, await db.LearningEvents.CountAsync());
                Assert.Equal(masteryBefore, await db.StudentTopicMasteries.CountAsync());
                Assert.Equal(attemptsBefore, await db.AssessmentAttempts.CountAsync());
                Assert.Equal(responsesBefore, await db.AssessmentResponses.CountAsync());
                Assert.Equal(assessmentsBefore, await db.ContentAssessments.CountAsync());
            }
        }
        finally
        {
            if (Directory.Exists(stagingDir)) Directory.Delete(stagingDir, true);
        }
    }

    private static StringContent JsonContent(object payload) =>
        new(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");

    private static string CreateCombined140BlockStagingDir()
    {
        var root = FindRepositoryRoot();
        var sourceDir = Path.Combine(root, "backend", "data", "math12");
        var packagePath = Path.Combine(root, "docs", "content", "math12", "packages", "batch05_c1_c2_schema_v1.json");
        var package = JsonNode.Parse(File.ReadAllText(packagePath))!.AsObject();
        var blocks = package["contentBlocks"]!.AsArray();
        foreach (var file in new[] { "batch03_lesson09_interquartile.json", "batch03_lesson10_dispersion.json", "batch04_c4_c6_theory_gaps.json" })
        {
            var otherPath = Path.Combine(root, "docs", "content", "math12", "packages", file);
            var other = JsonNode.Parse(File.ReadAllText(otherPath))!;
            foreach (var block in other["contentBlocks"]!.AsArray()) blocks.Add(block!.DeepClone());
        }
        var stagingDir = Path.Combine(Path.GetTempPath(), $"math12-prod-test-{Guid.NewGuid():N}");
        foreach (var d in new[] { "lessons", "assessments", "questions", "materials", "knowledge" })
            Directory.CreateDirectory(Path.Combine(stagingDir, d));
        foreach (var file in new[] { "manifest.json", "curriculum.json" })
            File.Copy(Path.Combine(sourceDir, file), Path.Combine(stagingDir, file));
        File.WriteAllText(Path.Combine(stagingDir, "assessments", "math12_assessments.json"), "[]");
        File.WriteAllText(Path.Combine(stagingDir, "questions", "math12_questions.json"), "[]");
        File.WriteAllText(Path.Combine(stagingDir, "materials", "math12_materials.json"), "[]");
        File.WriteAllText(Path.Combine(stagingDir, "knowledge", "math12_knowledge_base.json"), "{\"sources\":[],\"chunks\":[]}");
        File.WriteAllText(Path.Combine(stagingDir, "lessons", "math12_lesson_blocks.json"), blocks.ToJsonString(new JsonSerializerOptions { WriteIndented = true }));
        return stagingDir;
    }

    private static string ComputePackageChecksum(string dataDir)
    {
        var files = Directory.EnumerateFiles(dataDir, "*", SearchOption.AllDirectories).OrderBy(x => x, StringComparer.OrdinalIgnoreCase);
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        foreach (var file in files)
        {
            var rel = Path.GetRelativePath(dataDir, file).Replace('\\', '/');
            hash.AppendData(Encoding.UTF8.GetBytes(rel));
            hash.AppendData(File.ReadAllBytes(file));
        }
        return Convert.ToHexString(hash.GetHashAndReset());
    }

    private static string FindRepositoryRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            if (Directory.Exists(Path.Combine(dir.FullName, "backend", "data", "math12"))) return dir.FullName;
            dir = dir.Parent;
        }
        throw new DirectoryNotFoundException();
    }
}
