# Database migration plan

This is a design checklist, not an executable migration. Do not generate/apply schema changes until the complete FK/index/history inventory is reviewed.

## Likely entities to map

- `TeacherCourse` (including nullable `ClassroomId`) becomes the course aggregate.
- `Classroom` and `ClassroomStudent` data map to course-scoped teaching groups or enrollments. A class with multiple courses cannot be flattened by copying its roster blindly; establish a deterministic mapping and retain source IDs for traceability.
- Assignments, submissions, materials, announcements, workspace state, analytics and any exam/practice artifacts carrying `ClassroomId` must be mapped and checked for orphans/duplicates.
- `CourseEnrollment` and financial order/ledger/refund records already carry course/financial identities; preserve immutable tuition and historical snapshots. Confirm uniqueness constraints and transitions against current data and migrations.

## Required sequence

1. Inventory actual deployed schema and migration history using read-only access; capture row counts and distinct/null/orphan distributions per affected relation. Never inspect secrets or export student PII into evidence.
2. Add target columns/tables/indexes/FKs compatibly; deploy code that can read old and new associations. Backfill in bounded, restartable batches with provenance and conflict report.
3. Compare source/target counts and checksums without exposing personal data. Validate all enrollment, assignment/submission, finance/refund and authorization relationships.
4. Cut reads/writes over; observe; only later remove legacy columns/tables in a separately reversible release after explicit evidence and backup/restore plan.
5. Provide down/rollback strategy. If rollback after writes would lose data, use forward-fix and document the point of no return rather than a misleading destructive down migration.

## Test database guard

All automated migration/integration tests must use an isolated `StudyAIDb_Clean_{GUID}`. Confirm selected connection before startup. Startup fails closed when `ConnectionStrings:DefaultConnection` is absent. Never test, seed, migrate, reset, truncate or drop `StudyAIDb`.
