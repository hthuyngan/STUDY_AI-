# Findings Tracker

| ID | Severity | Finding | Status |
|---|---|---|---|
| CMV2-01 | P1 | Chapter creation requires an edition ID and does not resolve the one supported curriculum by stable scope attributes. | Resolved |
| CMV2-02 | P1 | Dashboard chapter counts use hardcoded chapter names/order and can misattribute lessons/questions. | Resolved |
| CMV2-03 | P2 | Curriculum/catalog and lesson authoring are separate top-level navigation destinations. | Resolved |
| CMV2-04 | P1 | Live database target, duplicate/orphan catalog data and Math 12 row identity have not been verified. | Unverified; guarded DB |

## Cloud remediation checkpoint — 2026-12-07

- Branch baseline `8f89b10dec50335bb20cab8e08cbfca49f4cad30` verified; V2 baseline remains ancestor.
- Current recorded SQL result remains **10/23 PASS, 13 FAIL**. Cloud does not have `dotnet` or isolated SQL Server; no safe per-test reproduction was possible.
- Runtime and fixture hypotheses are classified in `CONTENT_V3_ROOT_CAUSE_REPORT.md`; none of the 13 is claimed fixed-and-verified.
- No source, database, migration, or RBAC changes in this pass.
- Status: **CHANGES REQUIRED**; next step is isolated Windows Local failure capture as documented in `CONTENT_V3_LOCAL_REVIEW_HANDOFF.md`.
