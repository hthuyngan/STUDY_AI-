# Findings Tracker

| ID | Severity | Finding | Status |
|---|---|---|---|
| CMV2-01 | P1 | Chapter creation requires an edition ID and does not resolve the one supported curriculum by stable scope attributes. | Resolved |
| CMV2-02 | P1 | Dashboard chapter counts use hardcoded chapter names/order and can misattribute lessons/questions. | Resolved |
| CMV2-03 | P2 | Curriculum/catalog and lesson authoring are separate top-level navigation destinations. | Resolved |
| CMV2-04 | P1 | Live database target, duplicate/orphan catalog data and Math 12 row identity. | Read-only anomaly findings recorded; impact/counts need isolated-clone confirmation; no primary DB writes |

## Content Manager V3 source remediation

| ID | Finding | Status |
|---|---|---|
| CM-F01 | Out-of-scope positive fixture | SOURCE_FIXED_RUNTIME_UNVERIFIED |
| CM-F02 | Shared edition chapter-code collision and reorder assumptions | SOURCE_FIXED_RUNTIME_UNVERIFIED |
| CM-F03 | Missing canonical content subject in fixture host | SOURCE_FIXED_RUNTIME_UNVERIFIED |
| CM-F04 | Question setup failures and downstream status/count assertions | SOURCE_FIXED_RUNTIME_UNVERIFIED |
| CM-F05 | Versioned lesson workflow and mismatched composition nodes | SOURCE_FIXED_RUNTIME_UNVERIFIED |
| SQL and browser | Isolated targeted SQL and authenticated browser verification | SQL PASS (23/23 historical evidence); browser PARTIAL (composition/responsive PASS, cross-role pending) |

See [source remediation](CONTENT_V3_SOURCE_REMEDIATION_REPORT.md) and [Local verification](CONTENT_V3_LOCAL_REVIEW_HANDOFF.md).

## Local independent retest (2026-12-07)

CM-F01 through CM-F05: CLOSED. Targeted isolated SQL suite passed 23/23 at `13f95d0d`. Authenticated isolated browser composition/responsive checks pass; cross-role browser QA and live StudyAIDb verification remain pending.

## Recovery verification (2026-12-07; HEAD `291c89cffea2eebd11530990b58a8f25a96abd26`)

- No new application findings confirmed.
- Cross-role browser/API scope remains blocked/not run because Testing listeners were absent.
- SQL Server connectivity is unresolved (error 53; Shared Memory error 87); FA08 stays pending until server and database identity are verified. No `StudyAIDb` access occurred.
- Details: [environment recovery](LOCAL_ENVIRONMENT_RECOVERY_REPORT.md).

## Fresh Testing HTTP checks (2026-12-07; unchanged HEAD)

- SQL instance and isolated test database were verified read-only; fresh Testing health reported the same isolated database. Process-scoped startup migrations and account bootstrap were disabled.
- Existing author, reviewer and learner authenticate. A teacher fixture exists but its credential is unknown and was not changed.
- Anonymous Content Manager requests returned 401; learner Content Manager reads returned 403; author read endpoints returned 200. No lifecycle browser tests or data mutations were run.
- FA07 remains PARTIAL/BLOCKED. FA08 anomaly record: canonical Math 12 curriculum/edition reported missing (count not retained; provisional P1, potential learner discovery and Content Manager scope impact); one unexpected synthetic E2E History curriculum row reported (references/status and actual learner impact unknown; provisional P2); migration history had 30 entries at the earlier inspection (informational, compare intended release set). No primary DB cleanup is authorized or performed.
- Current verdict: **ACCEPTANCE BLOCKED / NOT APPROVED**. Full evidence and safe remediation recommendations are in [LOCAL_ENVIRONMENT_RECOVERY_REPORT.md](LOCAL_ENVIRONMENT_RECOVERY_REPORT.md).
