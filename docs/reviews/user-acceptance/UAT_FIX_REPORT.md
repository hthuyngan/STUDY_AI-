# UAT Fix Report

| Finding | File Modified | Change | Post-Fix Verification |
|---|---|---|---|
| **UAT-F01** (`HTTP 500` on multi-user `POST /api/v1/me/bookmarks`) | `backend/src/StudyAI.Api/Features/Student/StudentSectionBookmarksService.cs` (line 73) | Replaced `$"bm_{dto.LessonId}_{dto.SectionId}"` with `$"bm_{Guid.NewGuid():N}"` so each user's bookmark row has a globally unique primary key while preserving the `(UserId, LessonId, SectionId)` unique index. | 1. `dotnet build StudyAI.Api.csproj` (0 errors)<br>2. `dotnet test StudyAI.UnitTests.csproj --filter "FullyQualifiedName~DatabaseSafetyGuardTests\|FullyQualifiedName~TestingAiMockIsolationTests"` (26/26 PASS)<br>3. Re-ran `uat_04_student.mjs` across HS01–HS05: `bmPersisted=true` on 5/5 students, `Http5xx=0`, `ConsoleErrors=0`, `Bookmarks=8` in DB. |
