using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc.ActionConstraints;
using Microsoft.AspNetCore.Mvc.ApplicationParts;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Mvc.Infrastructure;
using Microsoft.AspNetCore.Mvc.Routing;
using Microsoft.Extensions.DependencyInjection;
using StudyAI.Features.Student;
using Xunit;

namespace StudyAI.UnitTests;

/// <summary>
/// Prevents compatibility types from being registered as duplicate HTTP endpoints
/// and strictly guards against API contract regression by verifying all 237 baseline endpoints.
/// </summary>
public class ControllerRouteDiscoveryTests
{
    private static string FindRepositoryRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir != null)
        {
            if (File.Exists(Path.Combine(dir.FullName, "docs", "refactor", "route-contract-map.md")))
            {
                return dir.FullName;
            }
            if (Directory.Exists(Path.Combine(dir.FullName, ".git")))
            {
                return dir.FullName;
            }
            dir = dir.Parent;
        }

        throw new InvalidOperationException("Could not find repository root containing docs/refactor/route-contract-map.md or .git");
    }

    [Fact]
    public void LegacyControllerAliases_MustNotBeDiscoveredByMvc()
    {
        var manager = new ApplicationPartManager();
        manager.ApplicationParts.Add(new AssemblyPart(typeof(StudentPracticeController).Assembly));
        manager.FeatureProviders.Add(new ControllerFeatureProvider());

        var feature = new ControllerFeature();
        manager.PopulateFeature(feature);
        var discoveredControllers = feature.Controllers.Select(type => type.AsType()).ToHashSet();

        Assert.Contains(typeof(StudentPracticeController), discoveredControllers);
        Assert.Contains(typeof(ExamPreparationController), discoveredControllers);

        var compatibilityAliases = new[]
        {
            typeof(LearnerCurriculumController),
            typeof(LearnerProgressController),
            typeof(LearnerAssessmentAttemptsController),
            typeof(LearnerEventsController),
            typeof(StudentExamPreparationController),
            typeof(LearnerExamPreparationController),
            typeof(LearnerPracticeController),
            typeof(LearnerProfileController),
            typeof(StudentAdaptiveLearningController),
            typeof(LearnerAdaptiveLearningController),
            typeof(StudentAnalyticsController),
            typeof(LearnerAnalyticsController),
            typeof(LearnerAiChatController)
        };

        foreach (var alias in compatibilityAliases)
        {
            Assert.DoesNotContain(alias, discoveredControllers);
        }
    }

    [Fact]
    public void PracticeDashboardStatsRoute_MustMapToExactlyOneAction()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddControllers().AddApplicationPart(typeof(StudentPracticeController).Assembly);

        using var provider = services.BuildServiceProvider();
        var routes = provider.GetRequiredService<IActionDescriptorCollectionProvider>()
            .ActionDescriptors.Items
            .OfType<ControllerActionDescriptor>()
            .Where(action => string.Equals(
                action.AttributeRouteInfo?.Template?.Trim('/'),
                "api/v1/practice/dashboard-stats",
                StringComparison.OrdinalIgnoreCase))
            .ToArray();

        var route = Assert.Single(routes);
        Assert.Equal(typeof(StudentPracticeController), route.ControllerTypeInfo.AsType());
    }

    [Fact]
    public void EntireApiAssembly_HasZeroDuplicateRouteAndMethodCollisions()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddControllers().AddApplicationPart(typeof(StudentPracticeController).Assembly);

        using var provider = services.BuildServiceProvider();
        var actionDescriptors = provider.GetRequiredService<IActionDescriptorCollectionProvider>()
            .ActionDescriptors.Items
            .OfType<ControllerActionDescriptor>()
            .ToList();

        Assert.NotEmpty(actionDescriptors);

        var endpoints = new List<(string HttpMethod, string Route, ControllerActionDescriptor Action)>();

        foreach (var action in actionDescriptors)
        {
            var rawTemplate = action.AttributeRouteInfo?.Template?.Trim('/') ?? "";
            var normalizedTemplate = Regex.Replace(rawTemplate, @"\{[a-zA-Z0-9_?]+\}", "{param}");

            var httpMethods = action.ActionConstraints?.OfType<HttpMethodActionConstraint>()
                .SelectMany(c => c.HttpMethods)
                .Distinct()
                .ToList();

            if (httpMethods == null || !httpMethods.Any())
            {
                var methodAttr = action.MethodInfo.GetCustomAttributes(true).OfType<HttpMethodAttribute>().FirstOrDefault();
                if (methodAttr != null && methodAttr.HttpMethods.Any())
                {
                    httpMethods = methodAttr.HttpMethods.ToList();
                }
                else
                {
                    httpMethods = new List<string> { "ANY" };
                }
            }

            foreach (var method in httpMethods)
            {
                endpoints.Add((method.ToUpperInvariant(), normalizedTemplate.ToLowerInvariant(), action));
            }
        }

        var duplicates = endpoints
            .GroupBy(e => (e.HttpMethod, e.Route))
            .Where(g => g.Count() > 1 && !string.IsNullOrEmpty(g.Key.Route))
            .ToList();

        var collisionMessages = duplicates.Select(g =>
            $"Collision on [{g.Key.HttpMethod}] {g.Key.Route}:\n" +
            string.Join("\n", g.Select(x => $"  - {x.Action.ControllerTypeInfo.FullName}.{x.Action.MethodInfo.Name}"))
        ).ToList();

        Assert.True(collisionMessages.Count == 0, $"Duplicate API endpoints detected across assembly ({collisionMessages.Count} collisions):\n\n{string.Join("\n\n", collisionMessages)}");
    }

    [Fact]
    public void BaselineRouteContract_All237EndpointsMustBePresentAndMatchExactly()
    {
        var repoRoot = FindRepositoryRoot();
        var routeContractPath = Path.Combine(repoRoot, "docs", "refactor", "route-contract-map.md");
        Assert.True(File.Exists(routeContractPath), $"Route contract baseline file not found at: {routeContractPath}");

        var contractLines = File.ReadAllLines(routeContractPath);
        var baselineEndpoints = new Dictionary<string, string>(); // Key: "METHOD normalized_route", Value: raw route

        var tableRowRegex = new Regex(@"^\|\s*\d+\s*\|\s*`([A-Z]+)`\s*\|\s*`([^`]+)`", RegexOptions.Compiled);

        foreach (var line in contractLines)
        {
            var match = tableRowRegex.Match(line);
            if (match.Success)
            {
                var method = match.Groups[1].Value.ToUpperInvariant();
                var rawRoute = match.Groups[2].Value.Trim('/');
                var normalizedRoute = Regex.Replace(rawRoute, @"\{[a-zA-Z0-9_?]+\}", "{param}").ToLowerInvariant();
                var key = $"{method} {normalizedRoute}";
                baselineEndpoints[key] = match.Groups[2].Value;
            }
        }

        Assert.Equal(237, baselineEndpoints.Count);

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddControllers().AddApplicationPart(typeof(StudentPracticeController).Assembly);

        using var provider = services.BuildServiceProvider();
        var actionDescriptors = provider.GetRequiredService<IActionDescriptorCollectionProvider>()
            .ActionDescriptors.Items
            .OfType<ControllerActionDescriptor>()
            .ToList();

        var registeredEndpoints = new HashSet<string>();

        foreach (var action in actionDescriptors)
        {
            var rawTemplate = action.AttributeRouteInfo?.Template?.Trim('/') ?? "";
            var normalizedTemplate = Regex.Replace(rawTemplate, @"\{[a-zA-Z0-9_?]+\}", "{param}").ToLowerInvariant();

            var httpMethods = action.ActionConstraints?.OfType<HttpMethodActionConstraint>()
                .SelectMany(c => c.HttpMethods)
                .Distinct()
                .ToList();

            if (httpMethods == null || !httpMethods.Any())
            {
                var methodAttr = action.MethodInfo.GetCustomAttributes(true).OfType<HttpMethodAttribute>().FirstOrDefault();
                if (methodAttr != null && methodAttr.HttpMethods.Any())
                {
                    httpMethods = methodAttr.HttpMethods.ToList();
                }
                else
                {
                    httpMethods = new List<string> { "ANY" };
                }
            }

            foreach (var method in httpMethods)
            {
                registeredEndpoints.Add($"{method.ToUpperInvariant()} {normalizedTemplate}");
            }
        }

        // Verify no baseline endpoints are missing from registered descriptors
        var missingEndpoints = baselineEndpoints
            .Where(b => !registeredEndpoints.Contains(b.Key))
            .Select(b => $"Missing: [{b.Key}] (from baseline: {b.Value})")
            .ToList();

        Assert.True(missingEndpoints.Count == 0,
            $"API Contract Regression! {missingEndpoints.Count} baseline endpoint(s) missing from assembly:\n" +
            string.Join("\n", missingEndpoints));
        Assert.DoesNotContain(registeredEndpoints, endpoint =>
            endpoint.Contains("api/v1/me/notes", StringComparison.OrdinalIgnoreCase));

        // Approved feature extensions (P01: Multi-subject catalog)
        var approvedExtensions = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "GET api/v1/content/catalog/grades",
            "GET api/v1/content/catalog/grades/{param}",
            "POST api/v1/content/catalog/grades",
            "PUT api/v1/content/catalog/grades/{param}",
            "PATCH api/v1/content/catalog/grades/{param}",
            "POST api/v1/content/catalog/grades/{param}/archive",
            "POST api/v1/content/catalog/grades/{param}/reactivate",
            "GET api/v1/content/catalog/subjects",
            "GET api/v1/content/catalog/subjects/{param}",
            "POST api/v1/content/catalog/subjects",
            "PUT api/v1/content/catalog/subjects/{param}",
            "PATCH api/v1/content/catalog/subjects/{param}",
            "POST api/v1/content/catalog/subjects/{param}/archive",
            "POST api/v1/content/catalog/subjects/{param}/reactivate",
            "GET api/v1/content/catalog/curricula",
            "GET api/v1/content/catalog/curricula/{param}",
            "POST api/v1/content/catalog/curricula",
            "PUT api/v1/content/catalog/curricula/{param}",
            "PATCH api/v1/content/catalog/curricula/{param}",
            "POST api/v1/content/catalog/curricula/{param}/archive",
            "POST api/v1/content/catalog/curricula/{param}/reactivate",
            "POST api/v1/content/catalog/curricula/{param}/publish",
            "GET api/v1/content/catalog/textbook-series",
            "GET api/v1/content/catalog/textbook-series/{param}",
            "POST api/v1/content/catalog/textbook-series",
            "PUT api/v1/content/catalog/textbook-series/{param}",
            "PATCH api/v1/content/catalog/textbook-series/{param}",
            "POST api/v1/content/catalog/textbook-series/{param}/archive",
            "POST api/v1/content/catalog/textbook-series/{param}/reactivate",
            "GET api/v1/content/catalog/editions",
            "GET api/v1/content/catalog/editions/{param}",
            "POST api/v1/content/catalog/editions",
            "PUT api/v1/content/catalog/editions/{param}",
            "PATCH api/v1/content/catalog/editions/{param}",
            "POST api/v1/content/catalog/editions/{param}/archive",
            "POST api/v1/content/catalog/editions/{param}/reactivate",
            "POST api/v1/content/catalog/editions/{param}/publish",
            "POST api/v1/content/chapters/{param}/submit-review",
            "POST api/v1/content/chapters/{param}/approve",
            "POST api/v1/content/chapters/{param}/publish",
            "POST api/v1/content/chapters/{param}/unpublish",
            "POST api/v1/content/chapters/{param}/request-changes",
            "POST api/v1/content/chapters/{param}/archive",
            "POST api/v1/content/chapters/{param}/reactivate",
            "POST api/v1/content/lessons/{param}/archive",
            "POST api/v1/content/lessons/{param}/reactivate",
            "GET api/v1/curriculum/editions",
            "GET api/v1/curriculum/editions/{param}/chapters",
            "GET api/v1/content/catalog/compatibility-mapping",
            "GET api/v1/content/lessons/{param}/composition",
            "PUT api/v1/content/lessons/{param}/composition",
            "GET api/v1/content/lessons/{param}/revisions",
            "POST api/v1/content/lessons/{param}/revisions/{param}/rollback",
            "GET api/v1/content/curricula/{param}/objectives",
            "POST api/v1/content/curricula/{param}/objectives",
            "GET api/v1/content/curricula/{param}/knowledge-units",
            "POST api/v1/content/curricula/{param}/knowledge-units",
            "GET api/v1/content/curricula/{param}/skills",
            "POST api/v1/content/curricula/{param}/skills",
            "POST api/v1/content/curricula/{param}/{param}/{param}/publish",
            "GET api/v1/content/curricula/{param}/lessons",
            "GET api/v1/content/lessons/{param}/resources",
            "POST api/v1/content/lessons/{param}/resources",
            "PATCH api/v1/content/resources/{param}",
            "POST api/v1/content/resources/reorder",
            "POST api/v1/content/resources/{param}/archive",
            "POST api/v1/content/resources/{param}/verify",
            "POST api/v1/content/resources/{param}/reject",
            "POST api/v1/content/resources/{param}/publish",
            "POST api/v1/content/resources/{param}/unpublish",
            "PUT api/v1/content/questions/{param}/skills",
            "PUT api/v1/content/assessments/{param}/questions",
            "POST api/v1/users/{param}/assessment-attempts/{param}/finalize",
            "POST api/v1/me/assessment-attempts/{param}/finalize",
            "GET api/v1/support/tickets",
            "GET api/v1/support/tickets/{param}",
            "POST api/v1/support/tickets",
            "POST api/v1/support/tickets/{param}/messages",
            "GET api/v1/admin/support/tickets",
            "GET api/v1/admin/support/tickets/{param}",
            "PATCH api/v1/admin/support/tickets/{param}",
            "POST api/v1/admin/support/tickets/{param}/messages",
            "GET api/v1/admin/users/{param}/wallet",
            "GET api/v1/admin/wallets",
            "GET api/v1/admin/users/{param}/subscriptions",
            "GET api/v1/admin/support/tickets/stats",
            "GET api/v1/admin/ai/providers",
            "PUT api/v1/admin/ai/providers/{param}",
            "POST api/v1/admin/ai/providers/{param}/models",
            "POST api/v1/admin/ai/providers/{param}/test",
            "POST api/v1/admin/ai/providers/{param}/activate",
            "PATCH api/v1/admin/ai/providers/{param}/enabled",
            "GET api/v1/admin/refunds",
            "POST api/v1/admin/refunds/{param}/execute",
            "POST api/v1/admin/refunds/{param}/reject",
            "GET api/v1/content/workspace/dashboard",
            "GET api/v1/content/workspace/materials",
            "POST api/v1/content/workspace/materials",
            "PATCH api/v1/content/workspace/materials/{param}/status",
            "GET api/v1/content/workspace/knowledge-sources",
            "POST api/v1/content/workspace/knowledge-sources",
            "POST api/v1/content/workspace/knowledge-sources/{param}/sync",
            "DELETE api/v1/content/workspace/knowledge-sources/{param}",
            "POST api/v1/content/workspace/knowledge-sources/retrieve-test",
            "GET api/v1/content/workspace/error-reports",
            "POST api/v1/content/workspace/error-reports",
            "PATCH api/v1/content/workspace/error-reports/{param}",
            "GET api/v1/teacher/workspace/exams/{param}/attempts/{param}",
            "POST api/v1/teacher/workspace/exams/{param}/attempts/{param}/grade",
            "GET api/v1/teacher/workspace/assessment-sources/{param}/questions",
            "GET api/v1/teacher/workspace/exams/{param}",
            "PUT api/v1/teacher/workspace/exams/{param}",
            "GET api/v1/teacher/workspace/materials/{param}",
            "POST api/v1/teacher/workspace/lectures",
            "PUT api/v1/teacher/workspace/lectures/{param}",
            "PATCH api/v1/teacher/workspace/materials/{param}/status",
            "POST api/v1/teacher/workspace/uploads/image",
            "GET api/v1/teacher/workspace/uploads/{param}",
            "GET api/v1/learner/workspace/courses/{param}/materials/{param}",
            "GET api/v1/teacher/workspace/exams",
            "POST api/v1/teacher/workspace/exams",
            "PATCH api/v1/teacher/workspace/exams/{param}/status",
            "GET api/v1/teacher/workspace/materials",
            "POST api/v1/teacher/workspace/materials",
            "DELETE api/v1/teacher/workspace/materials/{param}",
            "GET api/v1/teacher/workspace/announcements",
            "POST api/v1/teacher/workspace/announcements",
            "GET api/v1/teacher/workspace/schedule",
            "POST api/v1/teacher/workspace/ai-assistant",
            "GET api/v1/learner/workspace/mistakes",
            "PATCH api/v1/learner/workspace/mistakes/{param}/resolve",
            "GET api/v1/learner/workspace/classrooms",
            "POST api/v1/learner/workspace/classrooms/join",
            "GET api/v1/learner/workspace/courses/{param}",
            "GET api/v1/learner/workspace/courses/{param}/materials/{param}/download",
            "POST api/v1/content/workspace/materials/upload",
            "GET api/v1/content/workspace/materials/{param}/download",
            "POST api/v1/teacher/workspace/materials/upload",
            "GET api/v1/teacher/workspace/materials/{param}/download",
            "POST api/v1/subscriptions/admin/plans",
            "GET api/v1/teacher/courses",
            "POST api/v1/teacher/courses",
            "PUT api/v1/teacher/courses/{param}",
            "POST api/v1/teacher/courses/{param}/submit",
            "GET api/v1/teacher/courses/summary",
            "GET api/v1/teacher/courses/{param}/analytics",
            "GET api/v1/student/courses",
            "GET api/v1/student/courses/{param}",
            "POST api/v1/content/curriculum/math12/production-import",
            "GET api/v1/content/courses",
            "GET api/v1/content/courses/{param}",
            "POST api/v1/content/courses/{param}/approve",
            "POST api/v1/content/courses/{param}/reject",
            "GET api/v1/teacher/workspace/exams/{param}/results",
            "GET api/v1/teacher/question-bank",
            "GET api/v1/teacher/workspace/assessment-sources",
            "GET api/v1/learner/course-exams",
            "GET api/v1/practice/blueprints",
            "GET api/v1/practice/published-assessments",
            "POST api/v1/practice/sessions/blueprints/{param}",
            "POST api/v1/practice/sessions/assessments/{param}",
            "POST api/v1/practice/sessions/courses/{param}",
            "GET api/v1/subscriptions/plans",
            "GET api/v1/subscriptions/plans/{param}",
            "GET api/v1/subscriptions/purchases",
            "GET api/v1/subscriptions/entitlement",
            "GET api/v1/subscriptions/me",
            "POST api/v1/subscriptions/purchases/wallet",
            "POST api/v1/subscriptions/requests",
            "GET api/v1/subscriptions/admin",
            "PUT api/v1/subscriptions/admin/plans/{param}",
            "POST api/v1/subscriptions/admin/requests/{param}/review",
            "POST api/v1/subscriptions/admin/users/{param}/subscription",
            "GET api/v1/wallet",
            "GET api/v1/wallet/transactions",
            "POST api/v1/payments/orders",
            "POST api/v1/payments/subscriptions/wallet",
            "GET api/v1/payments/orders",
            "GET api/v1/payments/orders/{param}",
            "GET api/v1/payments/orders/{param}/vietqr",
            "POST api/v1/payments/orders/{param}/report-transfer",
            "POST api/v1/payments/orders/{param}/cancel",
            "GET api/v1/payments/admin/orders",
            "GET api/v1/payments/admin/late-transfers",
            "GET api/v1/payments/admin/audit",
            "GET api/v1/payments/admin/bank-account",
            "GET api/v1/payments/admin/reconciliation",
            "POST api/v1/refunds",
            "GET api/v1/refunds",
            "GET api/v1/content/assessments/{param}/readiness",
            "PUT api/v1/auth/me",
            "POST api/v1/auth/change-password",
            "GET api/v1/teacher/courses/{param}/enrollments",
            "POST api/v1/teacher/courses/{param}/assignments",
            "POST api/v1/teacher/courses/{param}/complete",
            "POST api/v1/teacher/courses/{param}/cancel",
            "POST api/v1/student/courses/{param}/enroll",
            "POST api/v1/payments/orders/{param}/demo-confirm",
            "GET api/v1/payments/withdrawals",
            "GET api/v1/payments/mode",
            "POST api/v1/payments/withdrawals",
            "POST api/v1/payments/withdrawals/{param}/demo-outcome",
            "GET api/v1/student/courses/enrolled",
            "GET api/v1/student/courses/{param}/grades",
            "GET api/v1/student/courses/{param}/workspace",
            "GET api/v1/payments/admin/withdrawals",
            "GET api/v1/payments/admin/provider-status",
            "POST api/v1/payments/admin/sepay/test-connection",
            "PUT api/v1/payments/admin/sepay/config",
            "POST api/v1/payments/admin/sepay/toggle",
            "DELETE api/v1/payments/admin/sepay/connection",
            "GET api/v1/content/courses",
            "GET api/v1/content/courses/{param}",
            "POST api/v1/content/courses/{param}/approve",
            "POST api/v1/content/courses/{param}/reject",
            "GET api/v1/content/teachers",
            "GET api/v1/content/teachers/kpis",
            "PATCH api/v1/content/teachers/{param}",
            "PUT api/v1/content/teachers/{param}"
        };

        // Admin financial routes are read-only; write endpoints are intentionally absent.
        Assert.True(actionDescriptors.Count == 237 + approvedExtensions.Count,
            $"Expected {237 + approvedExtensions.Count} registered routes, found {actionDescriptors.Count}. Unlisted routes: " +
            string.Join(", ", registeredEndpoints.Where(r => !baselineEndpoints.ContainsKey(r) && !approvedExtensions.Contains(r))));

        // Verify no unexpected extra endpoints outside baseline and approved extensions
        var extraEndpoints = registeredEndpoints
            .Where(r => !baselineEndpoints.ContainsKey(r) && !approvedExtensions.Contains(r))
            .Select(r => $"Extra: [{r}]")
            .ToList();

        Assert.True(extraEndpoints.Count == 0,
            $"API Contract Regression! {extraEndpoints.Count} unexpected extra endpoint(s) detected in assembly:\n" +
            string.Join("\n", extraEndpoints));
    }
}
