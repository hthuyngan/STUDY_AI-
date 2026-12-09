# UAT Findings

## UAT-F01 (P1 — Fixed): Multi-User Bookmark Primary Key Collision (`HTTP 500`)
- **Discovery**: During multi-student UAT (`uat_04_student.mjs`), HS01 and HS02 succeeded when bookmarking a lesson (`POST /api/v1/me/bookmarks`), while HS03, HS04, and HS05 hit `HTTP 500 Internal Server Error` when bookmarking a lesson.
- **Root Cause**: `StudentSectionBookmarksService.cs:73` generated `var bookmarkId = $"bm_{dto.LessonId}_{dto.SectionId}";` without including `userId` or a unique GUID. When a second student bookmarked the same lesson/section, `UserSectionBookmark.Id` collided on `PK_user_section_bookmarks` despite `(UserId, LessonId, SectionId)` being unique.
- **Fix & Verification**: Changed `bookmarkId` to `$"bm_{Guid.NewGuid():N}"` in [StudentSectionBookmarksService.cs](file:///d:/TN/backend/src/StudyAI.Api/Features/Student/StudentSectionBookmarksService.cs#L73). Rebuilt `StudyAI.Api`, ran `StudyAI.UnitTests` (26/26 PASS), and re-ran `uat_04_student.mjs` across all 5 students (`bmPersisted=true`, `Http5xx=0`, `Bookmarks=8`).

## UAT-F02 (Info): Pre-existing Non-Blocking Observations
- **Self-service forgot-password**: Remains `NOT IMPLEMENTED` (Admin-assisted reset verified in UAT).
- **Live external AI/VietQR/SMTP**: Simulated safely via local loopback mock (`g04_mock_services.mjs`) and isolated `Testing` DB (`StudyAIDb_Clean_de002026120900000000000000000001`).
