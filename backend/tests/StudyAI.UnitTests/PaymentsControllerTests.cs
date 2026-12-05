using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyAI.Data;
using StudyAI.Features.Payments;
using StudyAI.Models;

namespace StudyAI.UnitTests;

public sealed class PaymentsControllerTests
{
    [Fact]
    public async Task LearnerCannotReadAnotherUsersOrderById()
    {
        await using var db = CreateDb();
        db.PaymentOrders.Add(new PaymentOrder
        {
            Id = "pay-private", UserId = "owner", AmountVnd = 500, Status = "pending_payment",
            IdempotencyKey = "key", TransferReference = "STPRIVATE", ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(30),
        });
        await db.SaveChangesAsync();
        var controller = Controller(db, "other-learner");

        var result = await controller.MineById("pay-private", default);

        Assert.IsType<NotFoundResult>(result);
    }

    [Fact]
    public async Task LearnerCanReadOwnOrderById()
    {
        await using var db = CreateDb();
        db.PaymentOrders.Add(new PaymentOrder
        {
            Id = "pay-owned", UserId = "learner", AmountVnd = 500, Status = "pending_payment",
            IdempotencyKey = "key", TransferReference = "STOWNED", ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(30),
        });
        await db.SaveChangesAsync();
        var controller = Controller(db, "learner");

        var result = await controller.MineById("pay-owned", default);

        Assert.IsType<OkObjectResult>(result);
    }

    [Fact]
    public void AdminPaymentRoutesRequireAdminRole()
    {
        var adminOrders = typeof(PaymentsController).GetMethod(nameof(PaymentsController.AdminOrders))!;
        var bankAccount = typeof(PaymentsController).GetMethods().Single(method => method.Name == nameof(PaymentsController.BankAccount) && method.GetParameters().Length == 1);

        Assert.Equal("admin", Assert.Single(adminOrders.GetCustomAttributes(typeof(AuthorizeAttribute), true).Cast<AuthorizeAttribute>()).Roles);
        Assert.Equal("admin", Assert.Single(bankAccount.GetCustomAttributes(typeof(AuthorizeAttribute), true).Cast<AuthorizeAttribute>()).Roles);
    }

    private static PaymentsController Controller(StudyAIDbContext db, string userId)
    {
        var controller = new PaymentsController(new StudyAI.Features.Payments.PaymentsQueryService(db), new StudyAI.Features.Payments.FinancialService(db));
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, userId)], "unit-test")),
            },
        };
        return controller;
    }

    private static StudyAIDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<StudyAIDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        return new StudyAIDbContext(options);
    }
}
