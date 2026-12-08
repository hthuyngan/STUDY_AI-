# Math 12 Question Inventory Reconciliation (MC01/MC06 checkpoint)

- Read-only SQL Server aggregation on `StudyAIDb`, `.\SQLEXPRESS`; 2026-12-08 (Asia/Bangkok).
- No rows were modified. See MC00 for the 2,544-row grade-12 baseline.

## Count reconciliation

| Cohort | Grade | Subject | Status | IsDeleted | SourceType | Type | Count |
|---|---:|---|---|---:|---|---|---:|
| Existing grade-12 import cohort | 12 | sub_math12 | draft | 0 | vnhsge | multiple-choice | 2,541 |
| Existing grade-12 import cohort | 12 | sub_math12 | draft | 0 | vnhsge | short-answer | 3 |
| Additional records in total | NULL | sub_math12 | draft | 0 | manual | multiple-choice | 179 |
| Additional records in total | NULL | sub_math12 | draft | 0 | manual | short-answer | 40 |
| Additional records in total | NULL | sub_math12 | draft | 0 | manual | true-false-group | 300 |
| Additional records in total | NULL | sub_math12 | published | 0 | manual | multiple-choice | 423 |
| Additional records in total | NULL | sub_math12 | published | 0 | manual | short-answer | 260 |
| **Total** | | | | | | | **3,746** |

Thus 3,746 = 2,544 Grade 12 + 1,202 records whose `Grade` is NULL. The count difference is reconciled arithmetically, not classified as out-of-scope or legacy. All 1,202 are same subject, `SourceType=manual`, `IsDeleted=0`; 902 draft and 683 published records overall (3,063 draft / 683 published). None of these facts establishes legal provenance or curriculum alignment.

## Requested dimensions and evidence status

| Dimension | Observed | Unresolved |
|---|---|---|
| Grade | 2,544 grade 12; 1,202 NULL | Why Grade is absent on manual records; do not infer grade from chapter. |
| Subject | All 3,746 `sub_math12` | Subject membership does not itself prove grade/curriculum scope. |
| Status | 3,063 draft; 683 published | Whether manual published questions meet current quality gates; no status changes made. |
| IsDeleted | All 3,746 are 0 | No inference about archived records outside the queried live table. |
| Legacy | The 1,202 are an additional manual cohort; prior read-only inspection reports chapter mappings distributed across all six chapters. | “Legacy” is not a database field and provenance/history is not yet demonstrated. No deletion proposed. |
| Source | 2,544 `vnhsge`; 1,202 `manual` | `SourceType` is a label, not proof of source or reuse rights. The MC00 sample has metadata provenance keys for the vnhsge cohort; manual cohort still needs record-level provenance review. |
| Type | Grade 12: 2,541 MC + 3 short answer. Additional: 602 MC + 300 true-false-group + 300 short answer. | Validate schema subtype semantics and links before deriving assessment readiness. |
| Curriculum scope | Grade-12 cohort has `Grade=12`, `SubjectId=sub_math12`; chapter/lesson mapping absent per MC00. | Determine edition/learning outcomes and links/history. No curriculum-edition field was observed in the question table columns inspected. |
| Batch provenance | Grade-12 cohort has `SourceBatchId` on all 2,544. Manual cohort has no batch IDs. | Batch IDs for the grade-12 cohort: 250, 250, 250, 250, 250, 248, 248, 227, 219, 203, 96, 30, 23 (sum 2,544). The manual cohort was created across 2026-11-09 through 2026-11-28 with null batch ID; these timestamps alone do not identify author/import process. |

## Safe next reconciliation steps

1. Inspect schema-supported history/provenance and aggregate relationships (question versions, assessments, attempts) without exposing student data.
2. Compare `QuestionKey`, fingerprints, source metadata, and chapter/topic assignments for the manual cohort; distinguish only if evidence is reproducible.
3. Review import/audit records matching its dates and actors through approved aggregate queries.
4. Preserve all records, published status, pinned versions, and historical attempt relationships until source and history are established. Do not bulk-edit grade, delete, or remap on inference alone.
