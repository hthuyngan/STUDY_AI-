using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Data;
using StudyAI.Features.Content;
using Xunit;
using Xunit.Abstractions;

namespace StudyAI.IntegrationTests;

public sealed class Math12Chapter3PackageImportPilotTests : IClassFixture<StudyAIApiFixture>
{
    private readonly StudyAIApiFixture _factory;
    private readonly ITestOutputHelper _output;

    public Math12Chapter3PackageImportPilotTests(StudyAIApiFixture factory, ITestOutputHelper output)
    {
        _factory = factory;
        _output = output;
    }

    [Fact]
    public async Task Chapter3Packages_ValidateAndImportExactly24Blocks_OnOwnedCleanDatabase()
    {
        var root = FindRepositoryRoot();
        var sourceDir = Path.Combine(root, "backend", "data", "math12");
        var packageDir = Path.Combine(root, "docs", "content", "math12", "packages");
        var packageFiles = new[]
        {
            Path.Combine(packageDir, "batch03_lesson09_interquartile.json"),
            Path.Combine(packageDir, "batch03_lesson10_dispersion.json")
        };
        var allBlocks = new JsonArray();
        foreach (var packageFile in packageFiles)
        {
            var package = JsonNode.Parse(await File.ReadAllTextAsync(packageFile))!.AsObject();
            Assert.Equal("studyai.math12.lesson-content.v1", package["packageVersion"]!.GetValue<string>());
            Assert.Equal("chp_math12_c3", package["chapterId"]!.GetValue<string>());
            foreach (var block in package["contentBlocks"]!.AsArray())
                allBlocks.Add(block!.DeepClone());
        }
        Assert.Equal(24, allBlocks.Count);

        var stagingDir = Path.Combine(Path.GetTempPath(), $"math12-c3-package-pilot-{Guid.NewGuid():N}");
        Directory.CreateDirectory(Path.Combine(stagingDir, "lessons"));
        Directory.CreateDirectory(Path.Combine(stagingDir, "assessments"));
        Directory.CreateDirectory(Path.Combine(stagingDir, "questions"));
        Directory.CreateDirectory(Path.Combine(stagingDir, "materials"));
        Directory.CreateDirectory(Path.Combine(stagingDir, "knowledge"));
        try
        {
            foreach (var file in new[] { "manifest.json", "curriculum.json" })
                File.Copy(Path.Combine(sourceDir, file), Path.Combine(stagingDir, file));
            // Keep this rehearsal scoped to the two Chapter 3 lesson packages.
            // The importer requires all dataset files, so provide valid empty
            // collections instead of copying the full production seed.
            await File.WriteAllTextAsync(Path.Combine(stagingDir, "assessments", "math12_assessments.json"), "[]");
            await File.WriteAllTextAsync(Path.Combine(stagingDir, "questions", "math12_questions.json"), "[]");
            await File.WriteAllTextAsync(Path.Combine(stagingDir, "materials", "math12_materials.json"), "[]");
            await File.WriteAllTextAsync(Path.Combine(stagingDir, "knowledge", "math12_knowledge_base.json"), "{\"sources\":[],\"chunks\":[]}");
            await File.WriteAllTextAsync(
                Path.Combine(stagingDir, "lessons", "math12_lesson_blocks.json"),
                allBlocks.ToJsonString(new JsonSerializerOptions { WriteIndented = true }));

            var conn = _factory.Services.CreateScope();
            using var scope = conn;
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            var dbName = db.Database.GetDbConnection().Database;
            Assert.Matches("^StudyAIDb_Clean_(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$", dbName);
            var authorId = await db.Users.AsNoTracking()
                .Where(u => u.EmailNormalized == "CONTENT@STUDYAI.INTERNAL")
                .Select(u => u.Id)
                .SingleAsync();

            var importer = scope.ServiceProvider.GetRequiredService<Math12DatasetImportService>();
            var dry = await importer.ImportFromDirectoryAsync(stagingDir, dryRun: true, createdByUserId: authorId);
            Assert.True(dry.DryRun);
            Assert.Equal(0, dry.RejectedCount);
            Assert.Empty(dry.ValidationErrors);
            Assert.Equal(0, dry.LessonBlocksUpserted);

            var result = await importer.ImportFromDirectoryAsync(
                stagingDir, dryRun: false, createdByUserId: authorId, allowPublishInIsolatedTest: true);
            Assert.False(result.DryRun);
            Assert.Equal(24, result.LessonBlocksUpserted);
            Assert.Equal(0, result.RejectedCount);
            Assert.Empty(result.ValidationErrors);

            var imported = await db.LessonContentBlocks.AsNoTracking()
                .Where(b => b.Id.StartsWith("blk_les_math12_c3_"))
                .OrderBy(b => b.Id)
                .ToListAsync();
            Assert.Equal(24, imported.Count);
            Assert.All(imported, b => Assert.Equal("draft", b.Status));
            Assert.Equal(12, imported.Count(b => b.LessonId == "les_math12_c3_b1"));
            Assert.Equal(12, imported.Count(b => b.LessonId == "les_math12_c3_b2"));

            _output.WriteLine(JsonSerializer.Serialize(new
            {
                outcome = "PASS",
                isolatedDatabase = dbName,
                packages = packageFiles.Select(Path.GetFileName),
                packageBlockCount = allBlocks.Count,
                importerValidatorRejected = dry.RejectedCount,
                importedDraftBlocks = result.LessonBlocksUpserted,
                importedLessonIds = imported.Select(b => b.LessonId).Distinct().OrderBy(x => x),
                publishedBlocks = imported.Count(b => b.Status == "published")
            }));
        }
        finally
        {
            if (Directory.Exists(stagingDir)) Directory.Delete(stagingDir, recursive: true);
        }
    }

    private static string FindRepositoryRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            if (File.Exists(Path.Combine(dir.FullName, "backend", "StudyAI.sln")) ||
                Directory.Exists(Path.Combine(dir.FullName, "backend", "data", "math12")))
                return dir.FullName;
            dir = dir.Parent;
        }
        throw new DirectoryNotFoundException("Cannot locate the repository root from the integration test output directory.");
    }
}
