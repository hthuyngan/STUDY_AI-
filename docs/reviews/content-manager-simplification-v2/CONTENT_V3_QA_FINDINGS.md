# CONTENT MANAGER V3 — QA FINDINGS

1. **CM-F01 (Invalid Math 12 Scope / Multi-Subject Legacy Test):**
   - `CurriculumLifecycleIntegrationTests.EditionAwareLearnerProjection_MultiSubjectIsolation_OptionalVideo_And_PublishedChain_AreEnforced` (line 208): `POST /api/v1/content/chapters` -> `400 BadRequest` (`"Chương phải thuộc chương trình Toán 12 theo GDPT 2018."`).
2. **CM-F02 (Duplicate Chapter Slug in Shared Fixture):**
   - `CurriculumLifecycleIntegrationTests.Management_ToSql_ToLearner_PublishedChain_IsRealAndEditionScoped` (line 51): `POST /api/v1/content/chapters` -> `409 Conflict` (`"Mã chương đã tồn tại."`).
3. **CM-F03 (Missing Seeded/Expected Entity):**
   - `CurriculumLifecycleIntegrationTests.F03_DualLinked_CannotBypassUnpublishedAncestor_And_CanonicalQuestionsWorkWithoutLegacySubject` (line 402): `InvalidOperationException: Sequence contains no elements.`
4. **CM-F04 (QuestionBank 400/404/Count):**
   - `RBAC_Content_Primacy_Admin_And_Learner_Cannot_Approve_Or_Publish_Questions` (line 382 -> `400 BadRequest`)
   - `Question_CRUD_And_SoftDelete_Restore_Cycle` (line 173 -> `400 BadRequest`)
   - `Content_Can_Create_All_5_Question_Types_And_Get_Statistics` (line 60 -> `400 BadRequest`)
   - `Import_Pipeline_Deduplicates_Existing_Questions` (line 459 -> Expected 1, Actual 0)
   - `Workflow_ReviewQueue_Approve_Reject_Publish_Unpublish` (line 246 -> `404 NotFound`)
5. **CM-F05 (ContentManagement & LessonComposition 400 BadRequest):**
   - `ContentManagementIntegrationTests`: lines 215, 422, 525, 826 (`400 BadRequest`).
   - `LessonCompositionIntegrationTests.Composition_EndToEnd_Validation_CyclePrevention_RowVersion_Rollback_And_LearnerProjection`: line 170 (`400 BadRequest`).
