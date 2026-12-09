# Findings tracker

| ID | Priority | Finding | Evidence/status | Root cause | Scope | Remediation / validation | State |
|---|---|---|---|---|---|---|---|
| R01 | P1 | Admin repair endpoint clamps score and infers historical values | Source confirmed in `LearningDataConsistencyService`; tests previously asserted clamp | Repair logic assumed bounds/invariants prove historical truth | Admin tool can overwrite score/mastery, counts, timestamps | Disable inferred writes; dry-run labels manual review; unit regression; inspect persisted values only in isolated test | SOURCE FIXED; UNIT TEST PASS |
| R02 | P1 | 34 published assessments link 233 draft questions | Prior read-only evidence; current student start flow validates current status | Lifecycle/mapping mismatch is plausible; not yet established whether immutable snapshots are sufficient | Student start and all affected assessments | Re-query IDs/counts without exposing identities; inspect snapshot completeness/access rules; isolated integration regression | OPEN |
| R03 | P2 | 21 finalized attempts have raw score above max | Prior aggregate read-only query | Unknown: units, bonus/partial credit, legacy scoring or bad max | Historical result/progress/analytics | Trace scoring and reconstruct from original responses/rubric; manual review if not exact; no clamp | OPEN / MANUAL REVIEW |
| R04 | P2 | 9 completed attempts have null completion timestamp | Prior aggregate only | Unknown semantics/backfill history | Progress and reports | Inspect relevant lifecycle and aggregate distribution; do not invent timestamps | OPEN |
| R05 | P3 | Legacy/E2E catalog and backup tables | Prior metadata/count evidence; no row payload or consumer proof | Provenance unknown | Catalog and recovery dependencies | Trace FKs/source/API scope; preserve until proven safe to archive | OPEN |
| R06 | P2 | 193 expired unrevoked refresh sessions | Prior aggregate only | Expiry may be enforced without revocation cleanup | Authentication/session storage | Inspect token validation and cleanup policy; no mass revocation without impact analysis | OPEN |
| R07 | P1 | Physical database integrity not verified | Clone DBCC CHECKDB/CHECKCONSTRAINTS evidence: zero errors/violations | Verified on isolated restored Clean GUID clone | Entire DB | Keep production read-only; repeat if DB changes | VERIFIED ON CLONE |
| R08 | P2 | Seven Content Manager files and other local artifacts are user changes | Current git status confirms dirty/untracked files | Existing local work/output | User workspace | Leave all unrelated files untouched; stage only task-owned files if commit is eventually safe | VERIFIED PRESERVED |

## Closing criteria

`FIXED` requires code/data change and a targeted regression. `VERIFIED` requires evidence for current state. `FALSE POSITIVE` requires a reproducible counter-proof. `MANUAL REVIEW` is appropriate when original source data or business rules cannot produce a unique correct value. `BLOCKED` requires a named external dependency.


## Closeout snapshot

- R01: fixed and unit-tested; historical rows protected from inference.
- R02–R06: unresolved/manual review or business workflow verification; no production data cleanup.
- R07: isolated clone integrity verified.
- Frontend and backend unit checks pass; integration pass evidence split across initial 305 passing tests and 7 isolated financial reruns.
- Overall acceptance: AUDIT INCOMPLETE; browser role matrix and responsive checks remain unverified.
