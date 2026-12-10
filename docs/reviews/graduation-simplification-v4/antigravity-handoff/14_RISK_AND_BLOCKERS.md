# Risks and blockers

| Risk | Severity/evidence | Mitigation / exit |
|---|---|---|
| Dirty shared worktree | Critical: source, evidence, output, release and user artifacts mixed. | Fresh git status, preserve all, stage exact reviewed paths. |
| Antigravity stop pending | Operational: prior Desktop implementation conversation was busy; stop receipt pending. | Confirm stop/current status before new writes; preserve edits. |
| Primary DB safety | Critical: no automated tests/migrations/fixtures against StudyAIDb. | Verify resolved DB name and guard; fail closed. |
| Demo DB guard mismatch | High: code checks DemoDatabaseName while requirement says Clean GUID isolation. | Reconcile architecture without broadening guard. |
| QR mistaken for proof | Critical: current adapter only creates QR; report is not receipt. | No credit absent authenticated event. |
| Ledger concurrency | High: rowversion exists, but all paths and unique refs need proof. | Constraints, atomic transactions, concurrent SQL tests. |
| Held tuition accounting | High: active enrollment is liability record; no separate bucket. | Reconcile active tuition; don't create another wallet absent acceptance. |
| Course access integration | High: finance enrollment may not grant existing learning access. | Reuse required existing membership atomically. |
| Exam workflow | Medium: backend create starts draft and result publishing defaults false. | Immediate-open workflow with readiness, canonical assignment and visibility tests. |
| Legacy content parity | Medium: main four-eyes removal doesn't prove legacy routes. | Endpoint/service parity tests; preserve validations/history. |
| Stale Admin test | Medium: historic integration expected removed bank-account PUT/manual approval. | Replace with read-only/provider-boundary expectations. |
| LIVE provider unavailable | Non-blocking for Demo; no selected provider/authenticated callback/payout. | Complete Demo and keep LIVE off. |
| Old test evidence | Medium: prior checkpoint evidence predates dirty source. | Rerun relevant gates and label historical evidence accurately. |

Demo and other implementation work can continue; LIVE payment capabilities remain explicitly gated.
