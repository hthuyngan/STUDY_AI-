using StudyAI.Data;
using Xunit;

namespace StudyAI.UnitTests;

public class DatabaseSafetyGuardDemoTests
{
    [Fact]
    public void DemoEnvironment_AcceptsOnly_StudyAIDb_Demo()
    {
        var ok = DatabaseSafetyGuard.EnsureSafeDatabaseForEnvironment(
            "Server=.\\SQLEXPRESS;Database=StudyAIDb_Demo;Trusted_Connection=True;",
            "Demo",
            "Runtime");
        Assert.Equal("StudyAIDb_Demo", ok);

        Assert.Throws<InvalidOperationException>(() =>
            DatabaseSafetyGuard.EnsureSafeDatabaseForEnvironment(
                "Server=.\\SQLEXPRESS;Database=StudyAIDb;Trusted_Connection=True;",
                "Demo",
                "Runtime"));

        Assert.Throws<InvalidOperationException>(() =>
            DatabaseSafetyGuard.EnsureSafeDatabaseForEnvironment(
                "Server=.\\SQLEXPRESS;Database=StudyAIDb_E2E;Trusted_Connection=True;",
                "Demo",
                "Runtime"));

        Assert.Throws<InvalidOperationException>(() =>
            DatabaseSafetyGuard.EnsureSafeDatabaseForEnvironment(
                "Server=.\\SQLEXPRESS;Database=StudyAIDb_Clean_11111111111111111111111111111111;Trusted_Connection=True;",
                "Demo",
                "Runtime"));
    }

    [Fact]
    public void TestingEnvironment_StillRejects_StudyAIDb_Demo()
    {
        Assert.Throws<InvalidOperationException>(() =>
            DatabaseSafetyGuard.EnsureSafeDatabaseForEnvironment(
                "Server=.\\SQLEXPRESS;Database=StudyAIDb_Demo;Trusted_Connection=True;",
                "Testing",
                "Runtime"));

        Assert.Throws<InvalidOperationException>(() =>
            DatabaseSafetyGuard.EnsureSafeTestDatabase(
                "Server=.\\SQLEXPRESS;Database=StudyAIDb_Demo;Trusted_Connection=True;",
                "UnitTest"));
    }
}
