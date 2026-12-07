# Findings Tracker

| ID | Severity | Finding | Status |
|---|---|---|---|
| CMV2-01 | P1 | Chapter creation requires an edition ID and does not resolve the one supported curriculum by stable scope attributes. | Resolved |
| CMV2-02 | P1 | Dashboard chapter counts use hardcoded chapter names/order and can misattribute lessons/questions. | Resolved |
| CMV2-03 | P2 | Curriculum/catalog and lesson authoring are separate top-level navigation destinations. | Resolved |
| CMV2-04 | P1 | Live database target, duplicate/orphan catalog data and Math 12 row identity have not been verified. | Unverified; guarded DB |

## Content Manager V3 source remediation

| ID | Finding | Status |
|---|---|---|
| CM-F01 | Out-of-scope positive fixture | SOURCE_FIXED_RUNTIME_UNVERIFIED |
| CM-F02 | Shared edition chapter-code collision and reorder assumptions | SOURCE_FIXED_RUNTIME_UNVERIFIED |
| CM-F03 | Missing canonical content subject in fixture host | SOURCE_FIXED_RUNTIME_UNVERIFIED |
| CM-F04 | Question setup failures and downstream status/count assertions | SOURCE_FIXED_RUNTIME_UNVERIFIED |
| CM-F05 | Versioned lesson workflow and mismatched composition nodes | SOURCE_FIXED_RUNTIME_UNVERIFIED |
| SQL and browser | Isolated targeted SQL and authenticated browser verification | SQL PASS; browser PARTIAL (composition/responsive PASS, cross-role pending) |

See [source remediation](CONTENT_V3_SOURCE_REMEDIATION_REPORT.md) and [Local verification](CONTENT_V3_LOCAL_REVIEW_HANDOFF.md).

## Local independent retest (2026-12-07)

CM-F01 through CM-F05: CLOSED. Targeted isolated SQL suite passed 23/23 at `13f95d0d`. Authenticated isolated browser composition/responsive checks pass; cross-role browser QA and live StudyAIDb verification remain pending.
