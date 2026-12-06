# Grade 12 dataset validation report

Date: 2026-12-04 UTC  
Scope: repository data files only. No SQL Server or `StudyAIDb` was accessed.

## Reproducible audit

Command: `python3 scripts/audit_math12_dataset.py --write-manifest` followed by `python3 scripts/audit_math12_dataset.py`.

The audit found no duplicate entity IDs, broken lesson/chapter/assessment/source references, missing validation records, or multiple-choice keys absent from their options. It refreshed `backend/data/math12/manifest.json` from the current data files. A second run reported no stale count fields and exit code 0.

| Data | Actual count |
|---|---:|
| Chapters / lessons / content blocks | 6 / 19 / 190 |
| Questions | 1,200: 600 multiple choice, 300 true/false groups, 300 short answer |
| Assessments | 34 |
| Materials / AI knowledge sources / chunks | 30 / 30 / 210 |
| Validation manifest | 1,200 records: 681 `MATH_AUTO_VERIFIED`, 519 `HUMAN_REVIEW_REQUIRED`, 0 `FAILED` |

The previous `manifest.json` declared 112 questions, 12 assessments, 6 materials, 6 knowledge sources, and 19 chunks. Those stale values are now synchronized with source files. The historical `sympyChecksPassed: 16` remains intact; it describes a separate formula-check set and was not relabeled as 681 question proofs.

## Findings requiring content-owner review

- 519 question records have `status: published` in the source JSON while their validation manifest says `HUMAN_REVIEW_REQUIRED`. The importer protects persistent databases by refusing non-test writes and maps requested publication to `draft` unless the target is an isolated `StudyAIDb_Clean_{GUID}` with explicit `allowPublishInIsolatedTest`. Keep that gate. Do not treat the 519 as verified or publish them through the content workflow until reviewed.
- 157 repeated prompt groups were identified. Existing `familyId` and cross-assessment reuse indicate possible intentional reuse, so the audit did not delete or rewrite questions. A content owner should distinguish deliberate test reuse from accidental duplication.
- `verificationStatus` is absent on 1,088 question JSON records even though the separate validation manifest carries a per-question review result. The current dataset importer does not map that manifest result into a question-level field. This provenance gap should be addressed before treating source-level automated checks as persistent publication metadata.
- The current `data-vnhsge` license gate remains documented: restricted VNHSGE records stay draft/blocked.

The audit confirms structural/reference consistency; it does not independently re-solve 1,200 math questions or establish curriculum completeness. Historical report claims of SymPy and SQL import pass remain cited as prior evidence, not rerun in this environment (Python was available, .NET/SQL Server were not).
