# AITutor payment and system acceptance

Date: 2026-12-04  
Branch: `feature/aitutor-payment-wallet-vietqr`  
Latest pushed commit: `b5d5ff68ab1df8dcf0329510725768e22413e23e`  
Draft PR: [#44](https://github.com/hthuyngan/STUDY_AI-/pull/44)

## Verdict: BLOCKED

The implementation and audit work is committed and pushed for review. Mandatory backend, SQL Server, browser/API, and independent final verification gates remain unverified, so this is not production acceptance.

## Traceability summary

| Area | Implementation/evidence | Status |
|---|---|---|
| Payments and wallet (PAY03.2–PAY07) | Payment source, learner wallet/subscription UI, admin finance review, and `docs/payment/PAYMENT_TRACEABILITY_MATRIX.md` | Implemented; full runtime acceptance pending |
| Refunds/teacher payments (PAY06, PAY08) | Teacher workflow audit found no payment/earnings model. No refund authorization or immutable refund ledger exists. | PAY06 N/A with evidence; PAY08 gated |
| AI | `docs/audit/AI_VALIDATION_REPORT.md`; provider status is honest about untested generation; no live credentials/model call used | Partial; provider and quality runs pending |
| Dataset | `scripts/audit_math12_dataset.py`, `docs/audit/DATA_VALIDATION_REPORT.md` | Static audit done; 519 human-review-required items and missing per-question verification persistence remain findings |
| Roles and security | `docs/audit/ROLE_COVERAGE_REPORT.md`, `docs/audit/SECURITY_REVIEW_REPORT.md` | Static review and targeted source fix; full runtime matrix pending |
| UI/accessibility | `docs/audit/UI_ACCESSIBILITY_REPORT.md` | Static review; browser walkthrough pending |
| SQL/concurrency | `docs/payment/LOCAL_SQL_VERIFICATION_GUIDE.md` and SQL integration tests | Prepared; SQL Server execution pending |
| QA | `docs/payment/BASELINE_FAILURES.md`; frontend build passes | Backend suite and browser E2E not run here |

## Actual verification and blockers

- `npm run build` in `frontend/`: passed. Vite emitted the existing large-bundle warning (1,793.34 kB JS before gzip).
- `dotnet test`: unavailable because the .NET SDK is not installed. Do not count previously reported baseline totals as a current run.
- SQL Server migration/concurrency checks: not executed; SQL Server image layers are blocked by the Cloud proxy. The verification guide limits this work to an isolated, sanitized non-production database. Production `StudyAIDb` was not accessed.
- Browser/API acceptance: not performed in a live browser/backend environment. No screenshots or real payment confirmations are claimed.
- Six known baseline failures and their attribution limits are documented in `docs/payment/BASELINE_FAILURES.md`; the C# suite was not rerun against this branch or a pristine base during this checkpoint.

## Operational handoff

Use `docs/payment/LOCAL_SQL_VERIFICATION_GUIDE.md` from a .NET 10 and SQL Server environment with an isolated sanitized TEST clone. Run the complete backend suite, execute migration and concurrency checks, then complete QA02 learner/admin/teacher/content-role and responsive browser acceptance without real transactions. Resolve or explicitly disposition the documented baseline failures. Complete an independent review before changing this verdict. Do not merge or deploy based on this report.
