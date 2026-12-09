# Root Cause Analysis

## Confirmed
- R01: Admin consistency repair treated range checks as proof of historical truth. It clamped `ScoreRaw`/`MasteryScore` and inferred counts/timestamps. The live write path is removed; the endpoint now returns manual review required and leaves source rows untouched.
- R03: legacy session finalization could preserve a stale `ScoreMax` while computing scaled score using the per-question effective maximum. The persisted denominator is now aligned with that effective maximum. Targeted regression passes.
- Route inventory test expected 236 routes although a diagnostic admin-only route is present. Contract inventory updated to 237 and unit suite passes.
- Two audit unit tests passed `"explain"` positionally into `LessonId`; test construction corrected to use named `AssistanceMode`.

## Unresolved observations
- Historical `ScoreRaw > ScoreMax`, null completion times, assessment/question lifecycle mismatch and expired refresh-session counts do not establish the correct historical value or a defect without original responses, lifecycle rules, and consumer tracing. No historical data was rewritten.
