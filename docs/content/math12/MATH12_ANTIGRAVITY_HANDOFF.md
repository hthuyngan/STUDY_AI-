# MATH12 Antigravity Handoff

Generated from the current staging checkpoint. This is a quality handoff only. No production SQL connection or write was performed.

## Scope and status

- 19 canonical lessons and 140 staged schema-v1 content blocks. All staged blocks remain `draft`.
- Shortlist: 1,186 unique question IDs from the preserved 3,746-question corpus.
- Reused valid evidence: 681 records with manifest status `MATH_AUTO_VERIFIED`.
- Remaining 505 records are unresolved (`true-false-group` 300, `multiple-choice` 179, `short-answer` 40). They remain `HUMAN_REVIEW_REQUIRED`/draft. No record was promoted to PASS without record-level mathematical evidence.

## Package paths and checksums

Packages are under `docs/content/math12/packages/`. Compute SHA-256 with `Get-ChildItem docs/content/math12/packages/*.json | Get-FileHash -Algorithm SHA256`. Inputs also include `docs/content/math12/question_selection_math12_v1.json`, `backend/data/math12/validation_manifest.json`, and `docs/content/math12/math12_deterministic_evidence.json`.

## Import classification

- **Eligible for later importer mapping:** the 681 manifest-verified question IDs, subject to official service validation and rights/provenance gates.
- **Draft only:** all 140 content blocks and all 505 unresolved questions. Preserve IDs, source references and provenance.
- **Publish now:** none. This handoff does not establish rights clearance, independent publication approval, or production authorization.

## Validation evidence

- `backend/tests/StudyAI.UnitTests/TestResults/math12-lesson-validation.trx`: 26/26.
- `backend/tests/StudyAI.IntegrationTests/TestResults/math12-ui-workspace.trx`: 2/2.
- Existing isolated rehearsals: C1–C2 80/80 with idempotent repeat, C3 24/24, C4–C6 36/36, aggregate 140/140; not rerun.
- `docs/content/math12/math12_deterministic_evidence.json`: substitution, washer volume, plane expansion, probability/Bayes checks.

## Official import guidance

Use the application service/API importer only. Resolve stable question IDs, upsert without deleting or archiving existing records, preserve provenance, and retain unresolved content as `draft`/pending. Run DatabaseSafetyGuard and the isolated combined rehearsal before any production request. This file authorizes no production write.

## Production importer

Endpoint: `POST /api/v1/content/curriculum/math12/production-import`. Requires active admin/content authorization, `confirmedDatabase` exactly `StudyAIDb`, the package SHA-256, and an explicit `dryRun` request before the approved write. Production mode uses a serializable transaction plus an application lock, is idempotent for unchanged blocks and the same package revision, writes an audit record containing the checksum, rejects conflicting block IDs, requires all question IDs to pre-exist, never rewrites questions or publishes content, and preserves published lessons. For published lessons, the importer creates an immutable draft `ContentRevision` through `ILessonCompositionService.CreateDraftRevisionFromPublishedAsync`; the active published blocks remain unchanged.

## Safety gates still open

- Record-level mathematical verification for the 505 unresolved questions.
- Rights/provenance eligibility and publication approval.
- Combined isolated rehearsal asserting history, assessment/exam, account, wallet and payment preservation.
- Production backup/restore verification immediately before a production write.
- Browser QA and post-import read-only acceptance.
