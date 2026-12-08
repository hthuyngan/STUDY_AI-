using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Data;
using StudyAI.Features.Content;
using Xunit;

namespace StudyAI.IntegrationTests;

public sealed class Math12C4C6TheoryGapImportTests : IClassFixture<StudyAIApiFixture>
{
    private readonly StudyAIApiFixture _factory;
    public Math12C4C6TheoryGapImportTests(StudyAIApiFixture factory) => _factory = factory;

    [Fact]
    public async Task TheoryGapPackage_ValidateAndImport36DraftBlocks_OnOwnedCleanDatabase()
    {
        var root = FindRepositoryRoot();
        var sourceDir = Path.Combine(root, "backend", "data", "math12");
        var packagePath = Path.Combine(root, "docs", "content", "math12", "packages", "batch04_c4_c6_theory_gaps.json");
        var package = JsonNode.Parse(await File.ReadAllTextAsync(packagePath))!.AsObject();
        Assert.Equal("studyai.math12.lesson-content.v1", package["packageVersion"]!.GetValue<string>());
        var blocks = package["contentBlocks"]!.AsArray();
        Assert.Equal(36, blocks.Count);
        var stagingDir = Path.Combine(Path.GetTempPath(), $"math12-c4-c6-{Guid.NewGuid():N}");
        foreach (var d in new[] {"lessons","assessments","questions","materials","knowledge"}) Directory.CreateDirectory(Path.Combine(stagingDir,d));
        try
        {
            foreach (var file in new[] {"manifest.json","curriculum.json"}) File.Copy(Path.Combine(sourceDir,file), Path.Combine(stagingDir,file));
            await File.WriteAllTextAsync(Path.Combine(stagingDir,"assessments","math12_assessments.json"), "[]");
            await File.WriteAllTextAsync(Path.Combine(stagingDir,"questions","math12_questions.json"), "[]");
            await File.WriteAllTextAsync(Path.Combine(stagingDir,"materials","math12_materials.json"), "[]");
            await File.WriteAllTextAsync(Path.Combine(stagingDir,"knowledge","math12_knowledge_base.json"), "{\"sources\":[],\"chunks\":[]}");
            await File.WriteAllTextAsync(Path.Combine(stagingDir,"lessons","math12_lesson_blocks.json"), blocks.ToJsonString(new JsonSerializerOptions { WriteIndented = true }));
            using var scope = _factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
            Assert.StartsWith("StudyAIDb_Clean_", db.Database.GetDbConnection().Database, StringComparison.OrdinalIgnoreCase);
            var authorId = await db.Users.AsNoTracking().Where(u => u.EmailNormalized == "CONTENT@STUDYAI.INTERNAL").Select(u => u.Id).SingleAsync();
            var importer = scope.ServiceProvider.GetRequiredService<Math12DatasetImportService>();
            var dry = await importer.ImportFromDirectoryAsync(stagingDir, true, authorId);
            Assert.Empty(dry.ValidationErrors);
            Assert.Equal(0, dry.RejectedCount);
            var result = await importer.ImportFromDirectoryAsync(stagingDir, false, authorId, allowPublishInIsolatedTest: true);
            Assert.Equal(36, result.LessonBlocksUpserted);
            Assert.Equal(0, result.RejectedCount);
            var ids = await db.LessonContentBlocks.AsNoTracking().Where(x => x.Id.Contains("_gap")).Select(x => x.LessonId).Distinct().ToListAsync();
            Assert.Equal(9, ids.Count);
            Assert.All(await db.LessonContentBlocks.AsNoTracking().Where(x => x.Id.Contains("_gap")).ToListAsync(), x => Assert.Equal("draft", x.Status));
        }
        finally { if (Directory.Exists(stagingDir)) Directory.Delete(stagingDir, true); }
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
