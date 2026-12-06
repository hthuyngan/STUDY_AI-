# FINAL QA FINDINGS

## QA-F01 — ArchitectureTests: Controllers inject DbContext directly
- **Severity:** P2
- **Test Name:** `StudyAI.UnitTests.ArchitectureTests.FeatureControllers_MustNotInjectAnyDbContextDirectly`
- **File:** `backend/src/StudyAI.Api/Features/Teacher/TeacherCoursesController.cs`, `backend/src/StudyAI.Api/Features/Admin/AdminCoursesController.cs`
- **Nguyên nhân sơ bộ:** `TeacherCoursesController`, `StudentCoursesController` và `AdminCoursesController` inject trực tiếp `StudyAIDbContext`.
- **Tái hiện:** `dotnet test backend/tests/StudyAI.UnitTests/StudyAI.UnitTests.csproj`
- **Đề xuất sửa (Codex Local):** Tách logic truy vấn sang `ITeacherCoursesService` / `TeacherCoursesService` và inject service vào controller.

## QA-F02 — EF Core Pending Model Changes
- **Severity:** P1
- **Test Name:** `dotnet ef migrations has-pending-model-changes`
- **File:** `backend/src/StudyAI.Api/Migrations/StudyAIDbContextModelSnapshot.cs`
- **Nguyên nhân sơ bộ:** Model hiện tại có thay đổi chưa được đồng bộ vào migration cuối (`20261206155921_AddTeacherCoursesApproval`).
- **Tái hiện:** `$env:DOTNET_ROOT="C:\Program Files\dotnet"; dotnet ef migrations has-pending-model-changes --project backend\src\StudyAI.Api\StudyAI.Api.csproj --no-build`
- **Đề xuất sửa (Codex Local):** Kiểm tra diff model và đồng bộ `StudyAIDbContextModelSnapshot.cs` hoặc tạo migration bổ sung.
