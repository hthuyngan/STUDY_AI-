# Business Rules — Content Manager Simplification V2

1. Content Manager authoring is scoped to Math 12 GDPT 2018 (`ProductScope` canonical scope).
2. A manager does not select grade or subject during routine lesson/question/import authoring.
3. The backend must resolve the configured curriculum/edition using stable catalog attributes and reject ambiguous or absent configuration. A frontend supplied ID is never authority for scope.
4. Chapters and lessons are attached only to a valid Math 12 curriculum edition. Existing read APIs and historical rows remain available to dependent roles.
5. Existing status transitions, reviewer permissions, four-eyes rules, revisions, concurrency tokens and learner publication checks remain in force.
6. Import payloads that explicitly identify a non-Math-12 scope are rejected with a useful validation error; omitted scope resolves to the configured product scope.
7. Keep grade, subject, curriculum and edition tables for extensibility and integrity. No automatic cleanup, migration application or cross-scope data movement.
8. Dashboard counts must be computed from actual related records, not chapter ordering assumptions.
