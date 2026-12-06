# Math 12 Data Quality Report (LOCAL09)

Date: 2026-12-05 (UTC+7)
Branch: `feature/aitutor-payment-wallet-vietqr`

## 1. Live Dataset Audit (`scripts/audit_math12_dataset.py`)

- **Database touched**: `false` (source dataset audit only).
- **Chapters**: `6`
- **Lessons**: `19` (`190` lesson blocks)
- **Questions**: `1,200` (`600` multiple-choice, `300` true-false-group, `300` short-answer)
- **Assessments**: `34`
- **Materials**: `30`
- **Knowledge Sources / Chunks**: `30` / `210`
- **SymPy Checks Passed**: `16`
- **Validation Breakdown**:
  - `MATH_AUTO_VERIFIED`: **681**
  - `HUMAN_REVIEW_REQUIRED`: **519**
  - `FAILED`: **0**
- **Warnings**:
  - `519` source questions are marked `published` while their validation manifest states `HUMAN_REVIEW_REQUIRED`.
  - `157` repeated prompt groups exist; cross-assessment reuse requires content-owner classification.

## 2. Publication Controls & Policy

- Direct question publication bypass was fixed in `ROLE01` (requires prior approval).
- Per policy, the 519 flagged questions are **not** mass-deleted or auto-approved; they are queued in [QUESTION_REVIEW_QUEUE.md](file:///d:/TN/docs/verification/QUESTION_REVIEW_QUEUE.md) for human review.

## 3. Representative Database Migration Status

- **Status**: **PENDING** — No owner-approved sanitized representative backup of `StudyAIDb` is available. Clean-DB migration (`29/29`) and schema verification (`1/1`) passed on `StudyAIDb_Clean_<GUID>`.
