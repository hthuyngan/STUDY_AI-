using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using System.IO;
using StudyAI.Models;
using StudyAI.Data;
using StudyAI.Common.Authorization;
using StudyAI.Common.Exceptions;
using StudyAI.Common.Security;
using StudyAI.Common.Utilities;
using StudyAI.Common.Middleware;
using StudyAI.Features.Auth;
using StudyAI.Features.Public;
using StudyAI.Features.Content;
using StudyAI.Features.Teacher;
using StudyAI.Features.Student;
using StudyAI.Features.Admin;
using StudyAI.Features.AI;
using StudyAI.Features.Payments;

var builder = WebApplication.CreateBuilder(args);

// Configuration
var configuration = builder.Configuration;

// 1. Database Context (Fail-Closed: no hardcoded E2E/Prod fallback connection string)
builder.Services.AddDbContext<StudyAIDbContext>((sp, options) =>
{
    var cfg = sp.GetRequiredService<IConfiguration>();
    var env = sp.GetRequiredService<IHostEnvironment>();
    var resolvedConnectionString = cfg.GetConnectionString("DefaultConnection");
    if (string.IsNullOrWhiteSpace(resolvedConnectionString))
    {
        throw new InvalidOperationException(
            "FATAL: ConnectionStrings:DefaultConnection is required and is missing or empty. Host execution aborted (fail-closed).");
    }

    DatabaseSafetyGuard.EnsureSafeDatabaseForEnvironment(
        resolvedConnectionString,
        env.EnvironmentName,
        "Program.cs DbContext Registration");

    options.UseSqlServer(resolvedConnectionString, sqlOptions =>
    {
        sqlOptions.EnableRetryOnFailure(maxRetryCount: 3, maxRetryDelay: TimeSpan.FromSeconds(5), errorNumbersToAdd: null);
    });
    options.ConfigureWarnings(w => w.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.RelationalEventId.PendingModelChangesWarning));
});

builder.Services.AddScoped<IApplicationDbContext>(sp => sp.GetRequiredService<StudyAIDbContext>());
builder.Services.AddScoped<FinancialService>();
builder.Services.AddScoped<RefundService>();
builder.Services.AddHostedService<PaymentExpiryWorker>();
builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();

// 2. Security & Token Services
builder.Services.AddMemoryCache();
var aiProtectionEnvironment = string.Concat(builder.Environment.EnvironmentName.Select(ch => char.IsLetterOrDigit(ch) || ch is '-' or '_' ? ch : '_'));
var aiConfiguredProtectionPath = configuration["AiProviders:DataProtectionKeysPath"];
var aiDataProtectionPath = string.IsNullOrWhiteSpace(aiConfiguredProtectionPath)
    ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "STUDY_AI", aiProtectionEnvironment, "DataProtection-Keys")
    : Path.GetFullPath(aiConfiguredProtectionPath);
Directory.CreateDirectory(aiDataProtectionPath);
if (!OperatingSystem.IsWindows())
    File.SetUnixFileMode(aiDataProtectionPath, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
builder.Services.AddDataProtection()
    .SetApplicationName($"STUDY_AI:{aiProtectionEnvironment}")
    .PersistKeysToFileSystem(new DirectoryInfo(aiDataProtectionPath));
builder.Services.AddSingleton<IPasswordHasher, Argon2PasswordHasher>();
builder.Services.AddSingleton<IJwtTokenService, JwtTokenService>();

// Common Foundation Services (Modular Monolith)
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUser, CurrentUser>();
builder.Services.AddSingleton<IClock, SystemClock>();
builder.Services.AddSingleton<IIdGenerator, IdGenerator>();
builder.Services.AddScoped<IAuditWriter, AuditWriter>();
builder.Services.AddScoped<ISubjectGradeResolver, SubjectGradeResolver>();

// Auth & Public Services
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IHealthService, HealthService>();

// Admin Services
builder.Services.AddScoped<IAdminDashboardService, AdminDashboardService>();
builder.Services.AddScoped<StudyAI.Features.Support.ISupportEmailService, StudyAI.Features.Support.SmtpSupportEmailService>();
builder.Services.AddScoped<StudyAI.Features.Support.ISupportService, StudyAI.Features.Support.SupportService>();
builder.Services.AddScoped<IAdminUsersService, AdminUsersService>();
builder.Services.AddScoped<IAdminTeachersService, AdminTeachersService>();
builder.Services.AddScoped<IAdminAuditService, AdminAuditService>();
builder.Services.AddScoped<IAdminAnnouncementsService, AdminAnnouncementsService>();
builder.Services.AddScoped<IAdminSettingsService, AdminSettingsService>();
builder.Services.AddScoped<IAdminOperationsService, AdminOperationsService>();
builder.Services.AddScoped<IAdminSystemService, AdminSystemService>();
builder.Services.AddScoped<ISystemHealthService, SystemHealthService>();
builder.Services.AddScoped<IAiCostOptimizationService, AiCostOptimizationService>();
builder.Services.AddScoped<IAiQualityEvaluationService, AiQualityEvaluationService>();
builder.Services.AddSingleton<AiProviderRuntimeCatalog>();
builder.Services.AddHostedService<AiProviderBootstrapService>();
builder.Services.AddScoped<IAiProviderManagementService, AiProviderManagementService>();
builder.Services.AddScoped<IContentQualityMonitoringService, ContentQualityMonitoringService>();
builder.Services.AddScoped<ILearningDataConsistencyService, LearningDataConsistencyService>();

// Content Services
builder.Services.AddScoped<IContentSubjectsService, ContentSubjectsService>();
builder.Services.AddScoped<IContentCatalogService, ContentCatalogService>();
builder.Services.AddScoped<IContentChaptersService, ContentChaptersService>();
builder.Services.AddScoped<IContentTopicsService, ContentTopicsService>();
builder.Services.AddScoped<IContentVideosService, ContentVideosService>();
builder.Services.AddScoped<ILessonResourcesService, LessonResourcesService>();
builder.Services.AddScoped<IContentLessonsService, ContentLessonsService>();
builder.Services.AddScoped<ILessonCompositionService, LessonCompositionService>();
builder.Services.AddScoped<IContentQuestionsService, ContentQuestionsService>();
builder.Services.AddScoped<IContentAssessmentsService, ContentAssessmentsService>();
builder.Services.AddScoped<IContentReviewService, ContentReviewService>();
builder.Services.AddScoped<IContentImportService, ContentImportService>();
builder.Services.AddScoped<IContentGovernanceService, ContentGovernanceService>();
builder.Services.AddScoped<IContentWorkspaceService, ContentWorkspaceService>();
builder.Services.AddScoped<Math12DatasetImportService>();
builder.Services.AddScoped<ITeacherWorkspaceService, TeacherWorkspaceService>();
builder.Services.AddScoped<IStudentWorkspaceService, StudentWorkspaceService>();
builder.Services.AddScoped<ICurriculumImportParser, CurriculumImportParser>();
builder.Services.AddScoped<ICurriculumImportValidator, CurriculumImportValidator>();
builder.Services.AddScoped<ICurriculumImportConfirmService, CurriculumImportConfirmService>();
builder.Services.AddScoped<IQuestionQualityService, QuestionQualityService>();
builder.Services.AddHttpClient<IVideoVerificationService, VideoVerificationService>();

// Student Services (Modular Monolith with backward compatibility)
builder.Services.AddScoped<StudentCurriculumService>();
builder.Services.AddScoped<IStudentCurriculumService>(sp => sp.GetRequiredService<StudentCurriculumService>());
builder.Services.AddScoped<ILearnerCurriculumService>(sp => sp.GetRequiredService<StudentCurriculumService>());

builder.Services.AddScoped<StudentProgressService>();
builder.Services.AddScoped<IStudentProgressService>(sp => sp.GetRequiredService<StudentProgressService>());
builder.Services.AddScoped<ILearnerProgressService>(sp => sp.GetRequiredService<StudentProgressService>());

builder.Services.AddScoped<StudentAssessmentService>();
builder.Services.AddScoped<IStudentAssessmentService>(sp => sp.GetRequiredService<StudentAssessmentService>());
builder.Services.AddScoped<ILearnerAssessmentService>(sp => sp.GetRequiredService<StudentAssessmentService>());

builder.Services.AddScoped<StudentEventsService>();
builder.Services.AddScoped<IStudentEventsService>(sp => sp.GetRequiredService<StudentEventsService>());
builder.Services.AddScoped<ILearnerEventsService>(sp => sp.GetRequiredService<StudentEventsService>());

builder.Services.AddScoped<StudentProfileService>();
builder.Services.AddScoped<IStudentProfileService>(sp => sp.GetRequiredService<StudentProfileService>());
builder.Services.AddScoped<ILearnerProfileService>(sp => sp.GetRequiredService<StudentProfileService>());
builder.Services.AddScoped<IStudentSectionBookmarksService, StudentSectionBookmarksService>();

builder.Services.AddScoped<StudentPracticeService>();
builder.Services.AddScoped<IStudentPracticeService>(sp => sp.GetRequiredService<StudentPracticeService>());
builder.Services.AddScoped<ILearnerPracticeService>(sp => sp.GetRequiredService<StudentPracticeService>());
builder.Services.AddScoped<IStudentMasteryService, StudentMasteryService>();
builder.Services.AddScoped<IExamBlueprintService, ExamBlueprintService>();
builder.Services.AddScoped<IRevisionPlannerService, RevisionPlannerService>();
builder.Services.AddScoped<ISpacedRepetitionService, SpacedRepetitionService>();
builder.Services.AddScoped<ILearningAnalyticsService, LearningAnalyticsService>();
builder.Services.AddScoped<ILearningRecommendationService, LearningRecommendationService>();
builder.Services.AddScoped<IIntelligentExamService, IntelligentExamService>();
builder.Services.AddScoped<IExamReadinessService, ExamReadinessService>();

// Teacher Services
builder.Services.AddScoped<ITeacherClassroomsService, TeacherClassroomsService>();
builder.Services.AddScoped<ITeacherCoursesService, TeacherCoursesService>();
builder.Services.AddScoped<ITeacherStudentsService, TeacherStudentsService>();
builder.Services.AddScoped<ITeacherAssignmentsService, TeacherAssignmentsService>();
builder.Services.AddScoped<ITeacherSubmissionsService, TeacherSubmissionsService>();
builder.Services.AddScoped<ITeacherAnalyticsService, TeacherAnalyticsService>();
builder.Services.AddScoped<ITeacherManagementService, TeacherManagementService>();
builder.Services.AddScoped<ITeachingRecommendationService, TeachingRecommendationService>();
builder.Services.AddScoped<StudyAI.Features.Student.IWalletQueryService, StudyAI.Features.Student.WalletQueryService>();
builder.Services.AddScoped<ITeacherQuestionBankService, TeacherQuestionBankService>();
builder.Services.AddScoped<ITeacherExamResultsService, TeacherExamResultsService>();
builder.Services.AddScoped<StudyAI.Features.Student.IClassroomExamsService, StudyAI.Features.Student.ClassroomExamsService>();
builder.Services.AddScoped<StudyAI.Features.Payments.IPaymentsQueryService, StudyAI.Features.Payments.PaymentsQueryService>();
builder.Services.AddScoped<StudyAI.Features.Student.ISubscriptionsService, StudyAI.Features.Student.SubscriptionsService>();

// AI Tutor Services
builder.Services.AddHttpClient();
builder.Services.AddHttpClient("ai-provider", client => client.Timeout = Timeout.InfiniteTimeSpan)
    .ConfigurePrimaryHttpMessageHandler(() =>
    {
        var mockBase = builder.Environment.IsEnvironment("Testing")
            ? builder.Configuration["AiProviders:MockBaseUrl"]
            : null;
        if (!string.IsNullOrWhiteSpace(mockBase) && Uri.TryCreate(mockBase, UriKind.Absolute, out var mockUri) && mockUri.IsLoopback)
        {
            return new TestingLoopbackRewriteHandler(mockUri);
        }
        return new HttpClientHandler();
    });
builder.Services.AddScoped<RuntimeLlmProvider>();
builder.Services.AddScoped<ILlmProvider>(sp => sp.GetRequiredService<RuntimeLlmProvider>());

builder.Services.AddScoped<IAiModelRouter, AiModelRouter>();
builder.Services.AddScoped<IAiTutorService, AiTutorService>();
builder.Services.AddScoped<IAiUsageService, AiUsageService>();
builder.Services.AddScoped<IAiHintService, AiHintService>();
builder.Services.AddScoped<IAiAnalysisService, AiAnalysisService>();
builder.Services.AddScoped<IAiLessonAuthoringService, AiLessonAuthoringService>();

// 3. JWT Secret Validation & Authentication
var jwtSecret = configuration["Jwt:SecretKey"]
    ?? Environment.GetEnvironmentVariable("JWT_SECRET_KEY")
    ?? Environment.GetEnvironmentVariable("Jwt__SecretKey");

if (builder.Environment.IsProduction())
{
    if (string.IsNullOrWhiteSpace(jwtSecret) || jwtSecret.Length < 32)
    {
        throw new InvalidOperationException("FATAL: In production, Jwt:SecretKey must be securely configured via environment variable (JWT_SECRET_KEY) or secret manager with at least 32 characters.");
    }

    var weakPatterns = new[] { "development", "change_in_production", "test", "demo", "placeholder", "secret_key_minimum_32_characters", "study_ai_development", "123456" };
    if (weakPatterns.Any(p => jwtSecret.Contains(p, StringComparison.OrdinalIgnoreCase)))
    {
        throw new InvalidOperationException("FATAL: Insecure default or placeholder Jwt:SecretKey cannot be used in a production environment!");
    }
}
else
{
    if (string.IsNullOrWhiteSpace(jwtSecret) || jwtSecret.Length < 32)
    {
        throw new InvalidOperationException("FATAL: Jwt:SecretKey must be configured with at least 32 characters.");
    }
}

builder.Configuration["Jwt:SecretKey"] = jwtSecret;

var key = Encoding.UTF8.GetBytes(jwtSecret);
var issuer = configuration["Jwt:Issuer"] ?? JwtTokenService.DefaultIssuer;
var audience = configuration["Jwt:Audience"] ?? JwtTokenService.DefaultAudience;

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = builder.Environment.IsProduction();
    options.SaveToken = true;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(key),
        ValidateIssuer = true,
        ValidIssuer = issuer,
        ValidateAudience = true,
        ValidAudience = audience,
        ValidateLifetime = true,
        ClockSkew = TimeSpan.FromSeconds(30)
    };
    options.Events = new JwtBearerEvents
    {
        OnTokenValidated = async context =>
        {
            var tokenType = context.Principal?.FindFirst("type")?.Value;
            if (tokenType != "access")
            {
                context.Fail("Token type is invalid for API access.");
                return;
            }

            var userId = context.Principal?.FindFirst(ClaimTypes.NameIdentifier)?.Value
                         ?? context.Principal?.FindFirst("sub")?.Value;

            if (!string.IsNullOrEmpty(userId))
            {
                var db = context.HttpContext.RequestServices.GetRequiredService<StudyAIDbContext>();
                var user = await db.Users.FindAsync(userId);
                if (user == null || user.Status is "suspended" or "disabled")
                {
                    context.Fail("Tài khoản đã bị vô hiệu hóa hoặc không tồn tại trên hệ thống.");
                }
            }
        }
    };
});

// 4. Authorization Policies
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("AdminOnly", policy => policy.RequireRole("admin"));
    options.AddPolicy("StaffOnly", policy => policy.RequireRole("admin", "teacher", "content"));
    options.AddPolicy("ContentStaff", policy => policy.RequireRole("admin", "content"));
    options.AddPolicy("ContentAdminOnly", policy => policy.RequireRole("admin", "content_admin", "content"));
    options.AddPolicy("ContentAuthor", policy => policy.RequireRole("admin", "content_admin", "content", "content_creator", "author"));
    options.AddPolicy("ContentReviewer", policy => policy.RequireAssertion(ctx =>
        ctx.User.IsInRole("admin") ||
        ctx.User.IsInRole("content_admin") ||
        ctx.User.IsInRole("content") ||
        ctx.User.HasClaim("permission", "content.approve")));
    options.AddPolicy("ContentPublisher", policy => policy.RequireAssertion(ctx =>
        ctx.User.IsInRole("admin") ||
        ctx.User.IsInRole("content_admin") ||
        ctx.User.HasClaim("permission", "content.publish")));
});

// 5. CORS
var allowedOrigins = configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? new[]
{
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "http://localhost:3000",
    "http://127.0.0.1:3000"
};

builder.Services.AddCors(options =>
{
    options.AddPolicy("DefaultCorsPolicy", policy =>
    {
        if (builder.Environment.IsDevelopment() || builder.Environment.IsEnvironment("Testing") || builder.Environment.IsEnvironment("Demo"))
        {
            policy.SetIsOriginAllowed(origin =>
            {
                if (Uri.TryCreate(origin, UriKind.Absolute, out var uri))
                {
                    return uri.Host is "localhost" or "127.0.0.1";
                }
                return false;
            })
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
        }
        else
        {
            policy.WithOrigins(allowedOrigins)
                  .AllowAnyHeader()
                  .AllowAnyMethod()
                  .AllowCredentials();
        }
    });
});

// 6. Controllers & JSON Options
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
        options.JsonSerializerOptions.DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.Never;
    });

// 7. OpenAPI & Swagger Documentation
builder.Services.AddOpenApi("v1", options =>
{
    options.AddDocumentTransformer((document, context, cancellationToken) =>
    {
        document.Info = new OpenApiInfo
        {
            Title = "STUDY_AI Intelligent Learning Platform API",
            Version = "v1",
            Description = "Hệ thống API nền tảng học tập thông minh STUDY_AI theo chuẩn GDPT 2018 (Ngân hàng câu hỏi VNHSGE, Lộ trình thích ứng, AI Tutor, Lớp học & Bài tập)",
            Contact = new OpenApiContact
            {
                Name = "STUDY_AI Engineering Team",
                Email = "engineering@studyai.internal"
            }
        };

        document.Components ??= new OpenApiComponents();
        document.Components.SecuritySchemes ??= new Dictionary<string, IOpenApiSecurityScheme>();
        var scheme = new OpenApiSecurityScheme
        {
            Type = SecuritySchemeType.Http,
            Scheme = "bearer",
            BearerFormat = "JWT",
            Description = "Nhập JWT Access Token để xác thực các API phân quyền. Định dạng: {token} (không cần gõ tiền tố Bearer)",
            In = ParameterLocation.Header,
            Name = "Authorization"
        };
        document.Components.SecuritySchemes["Bearer"] = scheme;

        var schemeRef = new OpenApiSecuritySchemeReference("Bearer", document);
        var securityRequirement = new OpenApiSecurityRequirement
        {
            { schemeRef, new List<string>() }
        };
        document.Security ??= new List<OpenApiSecurityRequirement>();
        document.Security.Add(securityRequirement);

        return Task.CompletedTask;
    });
});

var app = builder.Build();

// CLI Export Endpoint Inventory Support: --export-endpoint-inventory [output-path]
if (args.Contains("--export-endpoint-inventory"))
{
    var outputPath = "docs/audit/endpoint_inventory.md";
    for (int i = 0; i < args.Length; i++)
    {
        if (args[i].Equals("--export-endpoint-inventory", StringComparison.OrdinalIgnoreCase) && i + 1 < args.Length && !args[i + 1].StartsWith("--"))
        {
            outputPath = args[i + 1];
        }
    }

    var provider = app.Services.GetRequiredService<Microsoft.AspNetCore.Mvc.Infrastructure.IActionDescriptorCollectionProvider>();
    var actionDescriptors = provider.ActionDescriptors.Items
        .OfType<Microsoft.AspNetCore.Mvc.Controllers.ControllerActionDescriptor>()
        .OrderBy(a => a.ControllerTypeInfo.Namespace)
        .ThenBy(a => a.ControllerName)
        .ThenBy(a => a.AttributeRouteInfo?.Template)
        .ToList();

    var sb = new StringBuilder();
    sb.AppendLine("# Endpoint Inventory (Generated automatically from ASP.NET Core ActionDescriptors)");
    sb.AppendLine();
    sb.AppendLine($"Total registered action descriptors: **{actionDescriptors.Count}**");
    sb.AppendLine();
    sb.AppendLine("| # | Module | Controller | Action | Method | Route Template | Auth |");
    sb.AppendLine("|---|---|---|---|---|---|---|");

    int index = 1;
    foreach (var action in actionDescriptors)
    {
        var module = action.ControllerTypeInfo.Namespace?.Replace("StudyAI.Features.", "") ?? "Unknown";
        var controller = action.ControllerName;
        var actionName = action.MethodInfo.Name;
        var route = action.AttributeRouteInfo?.Template ?? "(none)";

        var httpMethod = action.ActionConstraints?.OfType<Microsoft.AspNetCore.Mvc.ActionConstraints.HttpMethodActionConstraint>()
            .SelectMany(c => c.HttpMethods)
            .FirstOrDefault() ??
            action.MethodInfo.GetCustomAttributes(true).OfType<Microsoft.AspNetCore.Mvc.Routing.HttpMethodAttribute>().FirstOrDefault()?.HttpMethods.FirstOrDefault() ??
            "ANY";

        var isAllowAnon = action.MethodInfo.GetCustomAttributes(true).OfType<Microsoft.AspNetCore.Authorization.AllowAnonymousAttribute>().Any() ||
                          action.ControllerTypeInfo.GetCustomAttributes(true).OfType<Microsoft.AspNetCore.Authorization.AllowAnonymousAttribute>().Any();
        var authAttr = action.MethodInfo.GetCustomAttributes(true).OfType<Microsoft.AspNetCore.Authorization.AuthorizeAttribute>().FirstOrDefault() ??
                       action.ControllerTypeInfo.GetCustomAttributes(true).OfType<Microsoft.AspNetCore.Authorization.AuthorizeAttribute>().FirstOrDefault();

        string authInfo = isAllowAnon ? "AllowAnonymous" :
            (authAttr != null ? (string.IsNullOrEmpty(authAttr.Roles) && string.IsNullOrEmpty(authAttr.Policy) ? "Authorize" : $"Auth({authAttr.Roles ?? authAttr.Policy})") : "Implicit");

        sb.AppendLine($"| {index++} | `{module}` | `{controller}` | `{actionName}` | `{httpMethod.ToUpperInvariant()}` | `{route}` | {authInfo} |");
    }

    var fullPath = Path.IsPathRooted(outputPath) ? outputPath : Path.Combine(Directory.GetCurrentDirectory(), outputPath);
    var parentDir = Path.GetDirectoryName(fullPath);
    if (!string.IsNullOrEmpty(parentDir) && !Directory.Exists(parentDir))
    {
        Directory.CreateDirectory(parentDir);
    }

    File.WriteAllText(fullPath, sb.ToString(), Encoding.UTF8);
    Console.WriteLine($"[ENDPOINT INVENTORY] Successfully generated {actionDescriptors.Count} endpoints into: {fullPath}");
    return;
}

// CLI Bootstrap Admin Command Support: --bootstrap-admin
// Fail-closed BEFORE resolving DbContext or executing any SQL query/write:
// strictly permitted ONLY in Testing environment targeting an authorized disposable StudyAIDb_Clean_{GUID} database.
if (args.Contains("--bootstrap-admin"))
{
    if (!app.Environment.IsEnvironment("Testing"))
    {
        Console.Error.WriteLine(
            $"CRITICAL DATABASE SAFETY GUARD TRIGGERED [CLI --bootstrap-admin]: " +
            $"--bootstrap-admin is strictly forbidden in '{app.Environment.EnvironmentName}' and against 'StudyAIDb'. " +
            "Only Testing environment with a disposable StudyAIDb_Clean_{GUID} database is permitted.");
        Environment.Exit(1);
    }

    try
    {
        var cliConn = app.Configuration.GetConnectionString("DefaultConnection");
        DatabaseSafetyGuard.EnsureSafeDatabaseForEnvironment(cliConn, app.Environment.EnvironmentName, "CLI --bootstrap-admin");
    }
    catch (Exception ex)
    {
        Console.Error.WriteLine($"FATAL: {ex.Message}");
        Environment.Exit(1);
    }

    if (args.Any(a => a.StartsWith("--admin-password", StringComparison.OrdinalIgnoreCase)))
    {
        Console.Error.WriteLine("SECURITY ERROR: Passing passwords via command-line arguments is forbidden because it exposes credentials in process listings. Use the ADMIN_BOOTSTRAP_PASSWORD environment variable or enter it securely via the interactive console prompt.");
        Environment.Exit(1);
    }

    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
    var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();

    string? adminEmail = Environment.GetEnvironmentVariable("ADMIN_BOOTSTRAP_EMAIL");
    for (int i = 0; i < args.Length; i++)
    {
        if (args[i].Equals("--admin-email", StringComparison.OrdinalIgnoreCase) && i + 1 < args.Length)
        {
            adminEmail = args[i + 1];
        }
    }

    if (string.IsNullOrWhiteSpace(adminEmail) && !Console.IsInputRedirected)
    {
        Console.Write("Enter admin email: ");
        adminEmail = Console.ReadLine();
    }

    string? adminPass = Environment.GetEnvironmentVariable("ADMIN_BOOTSTRAP_PASSWORD");
    if (string.IsNullOrWhiteSpace(adminPass) && !Console.IsInputRedirected)
    {
        Console.Write("Enter admin password (min 10 chars, upper, lower, digit): ");
        adminPass = ReadMaskedPassword();
    }

    if (string.IsNullOrWhiteSpace(adminEmail) || string.IsNullOrWhiteSpace(adminPass))
    {
        Console.Error.WriteLine("ERROR: Admin email or password missing. Set ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD environment variables, or enter them when prompted.");
        Environment.Exit(1);
    }

    var result = await DbInitializer.BootstrapAdminAsync(db, hasher, adminEmail, adminPass);
    if (result.Created)
    {
        Console.WriteLine($"SUCCESS: {result.Message}");
        Environment.Exit(0);
    }
    else
    {
        Console.WriteLine($"INFO: {result.Message}");
        Environment.Exit(result.Message.Contains("already exists", StringComparison.OrdinalIgnoreCase) ? 0 : 1);
    }
}

// Database Connection, Migration & Account Bootstrap Guards (Fail-Closed on error)
using (var scope = app.Services.CreateScope())
{
    try
    {
        var resolvedConfiguration = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var shouldSeed = resolvedConfiguration.GetValue<bool>("Database:SeedReferenceData", false);
        if (shouldSeed)
        {
            throw new InvalidOperationException(
                "Database:SeedReferenceData is disabled in runtime StudyAI.Api (CURR-002). " +
                "Use isolated test fixtures in StudyAI.IntegrationTests instead.");
        }

        var activeConn = resolvedConfiguration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(activeConn))
        {
            throw new InvalidOperationException(
                "FATAL: ConnectionStrings:DefaultConnection is required and is missing or empty. Host startup aborted (fail-closed).");
        }

        var resolvedDbName = DatabaseSafetyGuard.EnsureSafeDatabaseForEnvironment(
            activeConn,
            app.Environment.EnvironmentName,
            "Program.cs Startup Guard");

        var isTestingEnv = app.Environment.IsEnvironment("Testing");
        var applyMigrationsDefault = isTestingEnv;
        var shouldMigrate = resolvedConfiguration.GetValue<bool>("Database:ApplyMigrationsOnStartup", applyMigrationsDefault);

        var db = scope.ServiceProvider.GetRequiredService<StudyAIDbContext>();
        if (shouldMigrate)
        {
            // Automatic startup migrations are strictly forbidden on StudyAIDb (controlled migration only)
            if (string.Equals(resolvedDbName, DatabaseSafetyGuard.ProductionDatabaseName, StringComparison.OrdinalIgnoreCase) || !isTestingEnv)
            {
                throw new InvalidOperationException(
                    "CRITICAL DATABASE SAFETY GUARD TRIGGERED [Program.cs Startup Migration]: " +
                    "Automatic migrations on startup are strictly disabled for StudyAIDb and non-Testing environments. Apply controlled EF Core migrations explicitly.");
            }

            DatabaseSafetyGuard.EnsureSafeTestDatabase(activeConn, "Program.cs Startup Migration");
            await db.Database.MigrateAsync();
        }

        // Startup deterministic test account bootstrap is allowed ONLY in Testing on StudyAIDb_Clean_{GUID},
        // and strictly forbidden on StudyAIDb or in Development/Production/Staging.
        var bootstrapDefault = isTestingEnv;
        var shouldBootstrapAccounts = resolvedConfiguration.GetValue<bool>("Database:BootstrapTestAccounts", bootstrapDefault);
        if (shouldBootstrapAccounts)
        {
            if (!isTestingEnv ||
                string.Equals(resolvedDbName, DatabaseSafetyGuard.ProductionDatabaseName, StringComparison.OrdinalIgnoreCase) ||
                !DatabaseSafetyGuard.IsAuthorizedTestDatabase(resolvedDbName))
            {
                throw new InvalidOperationException(
                    "CRITICAL DATABASE SAFETY GUARD TRIGGERED [Program.cs Account Bootstrap]: " +
                    "Automatic startup test account bootstrap is strictly forbidden outside Testing or against 'StudyAIDb'.");
            }

            var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
            await DbInitializer.BootstrapAdminAsync(db, hasher, "admin@studyai.internal", "Admin@123456", "Integration Test Admin");
            await DbInitializer.BootstrapLearnerAsync(db, hasher, "learner@studyai.internal", "Learner@123456", "Integration Test Learner", "12");
            await DbInitializer.BootstrapStaffAsync(db, hasher, "content@studyai.internal", "Content@123456", "content", "Biên tập viên Nội dung");
            await DbInitializer.BootstrapStaffAsync(db, hasher, "content2@studyai.internal", "Content2@123456", "content", "Kiểm duyệt viên Nội dung");
        }
    }
    catch (Exception ex)
    {
        var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
        logger.LogCritical(ex, "FATAL: Database initialization or environment guard failed. Terminating host startup.");
        Console.Error.WriteLine($"FATAL: Database initialization failed: {ex.Message}");
        Environment.Exit(1);
    }
}

// HTTP request pipeline
if (app.Environment.IsDevelopment() || app.Environment.IsEnvironment("Testing") || app.Environment.IsEnvironment("Demo"))
{
    app.MapOpenApi();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "STUDY_AI API v1");
        options.RoutePrefix = "swagger";
        options.DocumentTitle = "STUDY_AI API Documentation & Explorer";
        options.DisplayRequestDuration();
        options.EnablePersistAuthorization();
        options.DocExpansion(Swashbuckle.AspNetCore.SwaggerUI.DocExpansion.None);
    });
}
else
{
    app.UseHsts();
}

app.UseCors("DefaultCorsPolicy");

app.UseMiddleware<GlobalExceptionHandlingMiddleware>();

app.UseStaticFiles();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();

static string ReadMaskedPassword()
{
    var sb = new StringBuilder();
    while (true)
    {
        var key = Console.ReadKey(intercept: true);
        if (key.Key == ConsoleKey.Enter)
        {
            Console.WriteLine();
            break;
        }
        if (key.Key == ConsoleKey.Backspace && sb.Length > 0)
        {
            sb.Remove(sb.Length - 1, 1);
            Console.Write("\b \b");
        }
        else if (!char.IsControl(key.KeyChar))
        {
            sb.Append(key.KeyChar);
            Console.Write("*");
        }
    }
    return sb.ToString();
}

public partial class Program { }

internal sealed class TestingLoopbackRewriteHandler(Uri mockBaseUri) : HttpClientHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        if (request.RequestUri != null)
        {
            var builder = new UriBuilder(request.RequestUri)
            {
                Scheme = mockBaseUri.Scheme,
                Host = mockBaseUri.Host,
                Port = mockBaseUri.Port
            };
            request.RequestUri = builder.Uri;
        }
        return base.SendAsync(request, cancellationToken);
    }
}
