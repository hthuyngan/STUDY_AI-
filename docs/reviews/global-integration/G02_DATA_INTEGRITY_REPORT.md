# G02 Data Integrity Report

- **Database**: `StudyAIDb_Clean_0d3ba910d928469db23c8bf2da9e4209` (Isolated `Testing` DB)
- **Evidence**: [g02_db_integrity.log](file:///d:/TN/docs/reviews/global-integration/evidence/g02/g02_db_integrity.log)

| Check | Observed Value | Status |
| --- | --- | --- |
| `user_study_notes` table exists | `0` | PASS |
| `lesson_progress` row count | `6` | PASS |
| `assignment_submissions` row count | `6` | PASS |
| `assessment_attempts` row count | `12` | PASS |
| `support_tickets` row count | `4` | PASS |
| `learning_events` row count | `6` | PASS |
| EF pending model changes CLI check | `NOT RUN` (missing `.NET 10.0.0` shared runtime for `dotnet-ef`) | NOT RUN |
