using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

using StudyAI.Common.Utilities;
using StudyAI.Data;
using Xunit;

[assembly: CollectionBehavior(DisableTestParallelization = true)]

namespace StudyAI.IntegrationTests;

public class StudyAIApiFixture : WebApplicationFactory<Program>
{
    protected virtual bool UseFakeLlmProvider => true;
    private string? _ownedDisposableDbName;
    private string? _ownedMasterConnStr;
    private string? _ownedRunId;
    private string? _ownedOwnershipToken;
    private string? _resolvedConnStr;
    private bool _disposed;

    public string Math12CurriculumId { get; private set; } = string.Empty;
    public string Math12EditionId { get; private set; } = string.Empty;

    /// <summary>
    /// Explicit override for testing the database safety guard.
    /// When null, defaults to environment variable ConnectionStrings__DefaultConnection (if pointing to StudyAIDb_Clean_{GUID})
    /// or automatically creates a fresh, ownership-tracked StudyAIDb_Clean_{GUID} database.
    /// </summary>
    public string? TestConnectionStringOverride { get; set; }

    static StudyAIApiFixture()
    {
        // Enforce test execution mode across all DbContext instances in test domain
        DatabaseSafetyGuard.IsTestExecutionContext = true;
    }

    private string ResolveOrProvisionTestConnectionString()
    {
        if (TestConnectionStringOverride != null)
        {
            return TestConnectionStringOverride;
        }

        if (!string.IsNullOrWhiteSpace(_resolvedConnStr))
        {
            return _resolvedConnStr;
        }

        var envConn = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection");
        if (!string.IsNullOrWhiteSpace(envConn))
        {
            // Validate strictly (rejects StudyAIDb, StudyAIDb_Dev, StudyAIDb_E2E)
            DatabaseSafetyGuard.EnsureSafeTestDatabase(envConn, "StudyAIApiFixture.EnvConnection");
            // A supplied Clean database belongs to its caller (for example, the CI run
            // orchestrator). Reuse it; never silently substitute a second random database.
            _resolvedConnStr = envConn;
            return _resolvedConnStr;
        }

        // Provision a fresh disposable StudyAIDb_Clean_{GUID} on local .\SQLEXPRESS.
        // Prior-run recovery is intentionally an explicit operation: it must not delete
        // databases created before this fixture invocation without review.
        var cleanDbName = $"StudyAIDb_Clean_{Guid.NewGuid():N}";
        var localMaster = "Server=.\\SQLEXPRESS;Database=master;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=true;";

        var ownedEntry = DisposableDatabaseOrchestrator.CreateOwnedDatabase(
            localMaster,
            cleanDbName,
            "StudyAIApiFixture.AutoProvision");

        _ownedMasterConnStr = localMaster;
        _ownedDisposableDbName = ownedEntry.DatabaseName;
        _ownedRunId = ownedEntry.RunId;
        _ownedOwnershipToken = ownedEntry.OwnershipToken;
        _resolvedConnStr = new SqlConnectionStringBuilder(localMaster) { InitialCatalog = cleanDbName }.ConnectionString;
        return _resolvedConnStr;
    }

    protected override void Dispose(bool disposing)
    {
        if (!disposing || _disposed)
        {
            base.Dispose(disposing);
            return;
        }
        _disposed = true;
        try
        {
            // Stop the host and its DbContexts before cleanup. Only a database created by
            // this fixture, with its manifest and SQL ownership token, can be dropped.
            base.Dispose(disposing);
        }
        finally
        {
            if (_ownedDisposableDbName is not null &&
                _ownedMasterConnStr is not null &&
                _ownedRunId is not null &&
                _ownedOwnershipToken is not null)
            {
                var ownedConnection = new SqlConnectionStringBuilder(_ownedMasterConnStr)
                {
                    InitialCatalog = _ownedDisposableDbName
                }.ConnectionString;
                DatabaseSafetyGuard.EnsureSafeTestDatabase(ownedConnection, "StudyAIApiFixture.Dispose");
                SqlConnection.ClearAllPools();
                DisposableDatabaseOrchestrator.SafeDropOwnedDatabase(
                    _ownedMasterConnStr,
                    _ownedDisposableDbName,
                    _ownedRunId,
                    _ownedOwnershipToken);
            }
        }
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        var effectiveConn = ResolveOrProvisionTestConnectionString();

        // 1. Fail-closed configuration: Inject the explicit test connection string into configuration
        builder.ConfigureAppConfiguration((context, configBuilder) =>
        {
            configBuilder.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = effectiveConn
            });
        });

        // 2. Pre-flight Guard and Service Re-configuration in ConfigureServices
        builder.ConfigureServices((context, services) =>
        {
            var resolvedConn = context.Configuration.GetConnectionString("DefaultConnection")
                ?? effectiveConn;

            // Fail-closed validation BEFORE any service is resolved or created
            DatabaseSafetyGuard.EnsureSafeTestDatabase(resolvedConn, "StudyAIApiFixture.ConfigureServices");

            // Replace DbContextOptions with the validated test connection string to override Program.cs default
            var descriptor = services.SingleOrDefault(d => d.ServiceType == typeof(DbContextOptions<StudyAIDbContext>));
            if (descriptor != null)
            {
                services.Remove(descriptor);
            }

            var emailDescriptor = services.SingleOrDefault(d => d.ServiceType == typeof(StudyAI.Features.Support.ISupportEmailService));
            if (emailDescriptor != null)
            {
                services.Remove(emailDescriptor);
            }
            services.AddSingleton<StudyAI.Features.Support.ISupportEmailService, NoOpSupportEmailService>();

            services.AddDbContext<StudyAIDbContext>(options =>
            {
                options.UseSqlServer(resolvedConn, sqlOptions =>
                {
                    sqlOptions.EnableRetryOnFailure(maxRetryCount: 3, maxRetryDelay: TimeSpan.FromSeconds(5), errorNumbersToAdd: null);
                });
                options.ConfigureWarnings(w => w.Ignore(RelationalEventId.PendingModelChangesWarning));
                options.AddInterceptors(new TestDatabaseSafetySaveChangesInterceptor());
            });

            // Keep ordinary integration tests deterministic; provider-routing tests opt into RuntimeLlmProvider.
            if (UseFakeLlmProvider)
            {
                var llmDescriptor = services.SingleOrDefault(d => d.ServiceType == typeof(ILlmProvider));
                if (llmDescriptor != null)
                {
                    services.Remove(llmDescriptor);
                }
                services.AddScoped<ILlmProvider, FakeLlmProvider>();
            }

            // 3. Register SaveChanges Interceptor for defense-in-depth on all write operations
            services.AddSingleton<ISaveChangesInterceptor, TestDatabaseSafetySaveChangesInterceptor>();
        });
    }

    protected override IHost CreateHost(IHostBuilder builder)
    {
        var host = base.CreateHost(builder);

        // 4. Post-build pre-execution Guard: verify actual resolved IConfiguration & DbContext connection
        using var scope = host.Services.CreateScope();
        var configuration = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var resolvedConn = configuration.GetConnectionString("DefaultConnection");
        DatabaseSafetyGuard.EnsureSafeTestDatabase(resolvedConn, "StudyAIApiFixture.CreateHost (IConfiguration)");

        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        var dbConnStr = db.Database.GetDbConnection().ConnectionString;
        DatabaseSafetyGuard.EnsureSafeTestDatabase(dbConnStr, "StudyAIApiFixture.CreateHost (DbContext)");

        // Apply any pending migrations automatically to the verified test database
        db.Database.Migrate();

        // 5. Ensure dedicated deterministic test users for integration tests on test database
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();

        var admin = db.Users.FirstOrDefault(u => u.EmailNormalized == "admin@studyai.internal");
        if (admin != null)
        {
            admin.Role = "admin";
            admin.Status = "active";
            admin.PasswordHash = hasher.HashPassword("Admin@123456");
        }
        else
        {
            DbInitializer.BootstrapAdminAsync(db, hasher, "admin@studyai.internal", "Admin@123456", "Integration Test Admin").GetAwaiter().GetResult();
        }

        // Clean up any lingering temporary test admins so admin@studyai.internal and admin@gmail.com remain active admins
        var otherAdmins = db.Users.Where(u => u.Role == "admin" 
            && u.EmailNormalized != "ADMIN@STUDYAI.INTERNAL" 
            && u.EmailNormalized != "admin@studyai.internal"
            && u.EmailNormalized != "ADMIN@GMAIL.COM"
            && u.EmailNormalized != "admin@gmail.com").ToList();
        foreach (var oa in otherAdmins)
        {
            oa.Role = "learner";
        }

        var adminGmail = db.Users.FirstOrDefault(u => u.EmailNormalized == "ADMIN@GMAIL.COM" || u.EmailNormalized == "admin@gmail.com");
        if (adminGmail != null)
        {
            adminGmail.Role = "admin";
            adminGmail.Status = "active";
            adminGmail.PasswordHash = hasher.HashPassword("admin");
        }

        var contentGmail = db.Users.FirstOrDefault(u => u.EmailNormalized == "CONTENT@GMAIL.COM" || u.EmailNormalized == "content@gmail.com");
        if (contentGmail != null)
        {
            contentGmail.Role = "content";
            contentGmail.Status = "active";
            contentGmail.PasswordHash = hasher.HashPassword("Vinh123!@#");
        }

        var learner = db.Users.FirstOrDefault(u => u.EmailNormalized == "learner@studyai.internal");
        if (learner != null)
        {
            learner.Role = "learner";
            learner.Status = "active";
            learner.PasswordHash = hasher.HashPassword("Learner@123456");
        }
        else
        {
            DbInitializer.BootstrapLearnerAsync(db, hasher, "learner@studyai.internal", "Learner@123456", "Integration Test Learner", "12").GetAwaiter().GetResult();
        }

        var contentStaff = db.Users.FirstOrDefault(u => u.EmailNormalized == "content@studyai.internal");
        if (contentStaff != null)
        {
            contentStaff.Role = "content";
            contentStaff.Status = "active";
            contentStaff.PasswordHash = hasher.HashPassword("Content@123456");
        }
        else
        {
            DbInitializer.BootstrapStaffAsync(db, hasher, "content@studyai.internal", "Content@123456", "content", "Integration Test Content Staff").GetAwaiter().GetResult();
        }

        var contentStaff2 = db.Users.FirstOrDefault(u => u.EmailNormalized == "content2@studyai.internal");
        if (contentStaff2 != null)
        {
            contentStaff2.Role = "content";
            contentStaff2.Status = "active";
            contentStaff2.PasswordHash = hasher.HashPassword("Content2@123456");
        }
        else
        {
            DbInitializer.BootstrapStaffAsync(db, hasher, "content2@studyai.internal", "Content2@123456", "content", "Integration Test Content Reviewer").GetAwaiter().GetResult();
        }

        db.SaveChanges();

        // Question authoring resolves omitted scope to the canonical content subject.
        if (!db.ContentSubjects.Any(x => x.Id == ProductScope.SubjectId))
        {
            db.ContentSubjects.Add(new StudyAI.Models.ContentSubject
            {
                Id = ProductScope.SubjectId,
                Code = ProductScope.SubjectCode,
                Grade = ProductScope.Grade,
                Name = "Toán 12",
                IsActive = true,
                CreatedAt = DateTimeOffset.UtcNow
            });
        }

        // Catalog edition used by current Content Manager integration scenarios.
        // Keep legacy subjects/chapters for compatibility tests, but new chapter
        // creation must be rooted in the canonical Math 12 GDPT 2018 catalog.
        var grade12 = db.GradeLevels.FirstOrDefault(x => x.Code == "12");
        if (grade12 == null)
        {
            grade12 = new StudyAI.Models.GradeLevel { Id = "grade_12", Code = "12", Name = "Khối 12", OrderIndex = 12, Status = "active", CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow };
            db.GradeLevels.Add(grade12);
        }
        var catalogMath12 = db.CatalogSubjects.FirstOrDefault(x => x.Code == "MATH12");
        if (catalogMath12 == null)
        {
            catalogMath12 = new StudyAI.Models.CatalogSubject { Id = "catalog_math12", Code = "MATH12", Name = "Toán 12", Status = "active", CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow };
            db.CatalogSubjects.Add(catalogMath12);
        }
        db.SaveChanges();
        var math12Curriculum = db.Curricula.FirstOrDefault(x => x.GradeLevelId == grade12.Id && x.SubjectId == catalogMath12.Id && x.Framework == "GDPT 2018");
        if (math12Curriculum == null)
        {
            math12Curriculum = new StudyAI.Models.Curriculum { Id = "curr_math12_gdpt2018_test", Code = "CURR_MATH12_GDPT2018_TEST", GradeLevelId = grade12.Id, SubjectId = catalogMath12.Id, Name = "Toán 12 GDPT 2018 (Integration Tests)", Framework = "GDPT 2018", Status = "published", CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow };
            db.Curricula.Add(math12Curriculum);
        }
        db.SaveChanges();
        var math12Edition = db.CurriculumEditions.FirstOrDefault(x => x.CurriculumId == math12Curriculum.Id);
        if (math12Edition == null)
        {
            math12Edition = new StudyAI.Models.CurriculumEdition { Id = "edition_math12_gdpt2018_test", Code = "ED_MATH12_GDPT2018_TEST", CurriculumId = math12Curriculum.Id, EditionName = "GDPT 2018 Integration Test Edition", Status = "published", CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow };
            db.CurriculumEditions.Add(math12Edition);
        }
        db.SaveChanges();
        Math12CurriculumId = math12Curriculum.Id;
        Math12EditionId = math12Edition.Id;

        return host;
    }
}

/// <summary>
/// EF Core interceptor that executes right before any SaveChanges / SaveChangesAsync call,
/// blocking any write if the underlying connection targets StudyAIDb or a non-test database.
/// </summary>
public class TestDatabaseSafetySaveChangesInterceptor : SaveChangesInterceptor
{
    public override InterceptionResult<int> SavingChanges(DbContextEventData eventData, InterceptionResult<int> result)
    {
        ValidateConnection(eventData.Context);
        return base.SavingChanges(eventData, result);
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
    {
        ValidateConnection(eventData.Context);
        return base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    private static void ValidateConnection(DbContext? context)
    {
        if (context == null) return;
        var connStr = context.Database.GetDbConnection().ConnectionString;
        DatabaseSafetyGuard.EnsureSafeTestDatabase(connStr, "TestDatabaseSafetySaveChangesInterceptor");
    }
}

file sealed class NoOpSupportEmailService : StudyAI.Features.Support.ISupportEmailService
{
    public Task SendReplyAsync(string toEmail, string toName, string ticketCode, string ticketSubject, string replyBody, CancellationToken ct = default)
        => Task.CompletedTask;
}
