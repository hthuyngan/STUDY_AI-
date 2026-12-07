# CONTENT V3 — INTEGRATION FAILURE REMEDIATION

- **Branch:** `feature/content-manager-v3`
- **Previous Review HEAD:** `d3cfb2165a72df2a31ea6b3fb0eec0e3f3e1e31f`
- **Technical Verdict:** **APPROVED** (297/297 IntegrationTests PASS, 407/407 UnitTests PASS, 19/19 Frontend Vitest PASS)

## 3 Integration Failures Resolved
1. **RF01 (`EmptyDatabaseStartup_CreatesZeroCurriculumOrLearningData`):**
   - Root cause: `StudyAIApiFixture` khởi tạo canonical `sub_math12` trong `content_subjects` khi startup; test cũ assert `ContentSubjects.Count == 0`.
   - Fix: Xác minh chỉ có canonical `sub_math12` (không có demo/learning data: `ContentChapters = 0`, `ContentLessons = 0`, `ContentQuestions = 0`, `ContentLessonVideos = 0`, `LessonProgresses = 0`) tại [EmptyDatabaseStartupTests.cs](file:///d:/TN/backend/tests/StudyAI.IntegrationTests/EmptyDatabaseStartupTests.cs).
2. **RF02 (`P05_DurableKey_FingerprintDuplicate_SkillMapping_AssessmentCompose_ZeroLeak_And_ImmutableFinalize`):**
   - Root cause: `AssessmentPublicationReadiness.cs` so sánh `ContentQuestion.SubjectId` (`sub_math12`) với `Curriculum.SubjectId` (`catalog_math12`, thuộc `CatalogSubjects`) và gọi `ProductScope.IsSupportedSubjectId("catalog_math12")` gây 409; test cũ cũng tạo trùng `catalog_subjects.Code = MATH12`.
   - Fix: Sửa [AssessmentPublicationReadiness.cs](file:///d:/TN/backend/src/StudyAI.Api/Features/Content/AssessmentPublicationReadiness.cs#L22) dùng `curriculum?.Subject?.Code` và chỉ đối chiếu `q.SubjectId` khi `chapter?.SubjectId` có giá trị; cập nhật [QuestionMappingAndAssessmentIntegrityTests.cs](file:///d:/TN/backend/tests/StudyAI.IntegrationTests/QuestionMappingAndAssessmentIntegrityTests.cs) dùng `_fixture.Math12EditionId`.
3. **RF03 (`Resources_EndToEnd_Auth_Validation_RowVersion_Workflow_Reorder_Archive_And_LearnerProjection`):**
   - Root cause: Test cũ tạo môn học ngoài Toán 12 nên `POST /api/v1/content/chapters` trả `400`, gây `KeyNotFoundException` tại dòng 80.
   - Fix: Dùng `_fixture.Math12EditionId` tại [LessonResourceIntegrationTests.cs](file:///d:/TN/backend/tests/StudyAI.IntegrationTests/LessonResourceIntegrationTests.cs).
