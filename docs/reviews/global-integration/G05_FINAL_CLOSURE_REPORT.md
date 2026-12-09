> **Cập nhật cuối G05 — 2026-12-09:** Kết quả dưới đây thay thế trạng thái chưa hoàn tất trong phần lịch sử phía sau. Source được xác minh: `fb01b2c1d50d244f2dfa6280f9c29a06500e9953`; đây là tự xác minh sau direct fix, không phải một independent review mới. Kết luận: **APPROVED WITH CONDITIONS — READY FOR G06** cho nghiệm thu đồ án; chưa sẵn sàng production.

### Kết luận sau direct fix

**APPROVED WITH CONDITIONS — READY FOR G06**, cho phạm vi nghiệm thu đồ án. Đây là tự xác minh direct fix, không thay thế độc lập review ban đầu. Chi tiết kết quả, giới hạn analytics, dữ liệu lịch sử và các điều kiện production xem G05_FINAL_ACCEPTANCE.md, G05_FINAL_REGRESSION_REPORT.md và G05_EVIDENCE_TRACEABILITY_MATRIX.md.

---

# G05 — Independent final closure review

**Verdict: CHANGES REQUIRED.** Review target `1dea32d6a8e158a4f14945e38b6e76ce4e21477d`, delta from `b8bf2487`; remediation source `ed39c702`. The historical independent review remains unchanged. No source edits, database access, service calls or test reruns were performed for this review. G05 is not closed and is not READY FOR G06.

## Blocking findings and closure criteria

### G05-C01 — P1: lesson completion fabricates assessment completion
`frontend/src/student/StudentLearnPage.tsx:32` sends `assessmentStatus: 'completed'` and `overallProgress: 100` on the lesson button without any assessment attempt or result. `StudentProgressService.cs:80-94` persists these values, and the DTO defaults to `not-attempted`. Thus a learner can mark an unattempted assessment complete; the new E2E checks only the 100% result and does not detect this regression. Preserve or derive assessment status from actual assessment state, define overall progress correctly, and add a negative test for an unattempted assessment plus a persistence/reload check.

### G05-C02 — P1: Testing AI isolation is incomplete for proxy and credential-bearing URLs
`TestingAiMockIsolation.cs` rewrites only scheme/host/port from the original request, retaining its query and userinfo, and sanitizes only Authorization and x-goog-api-key. It also leaves `HttpClientHandler.UseProxy` at its default. Consequently a credential placed in an original URI or another credential header can reach the loopback mock, and an explicitly configured proxy may receive the request; loopback destination validation alone does not establish network isolation under all proxy configuration. Current provider paths use the two checked headers, and there is no evidence of an actual leak. Close by explicitly rejecting/removing sensitive URL and unapproved credential-bearing headers, disabling proxy for the Testing handler, and targeted negative tests with synthetic credentials, including proxy and query/userinfo. Testing must fail closed with no external fallback; retain normal Development/Production behavior.

## Finding closure assessment

| Finding | Assessment |
|---|---|
| F01 | **Open**: Testing-only factory, HTTP(S) loopback, default redirect disabled, 3xx blocked, invalid config fail-closed, and current provider header credentials checked. C02 remains; current targeted tests do not establish query/proxy isolation. |
| F02 | **Open**: new A/E/D checks materially improve persistence, balances, ledger, entitlement and displayed score, but C01 is a product regression. F evidence identifies `adminReply.json.id` as message ID even though reply returns `SupportTicketDetailDto`, whose inherited `id` is ticket ID and message IDs are in `messages`. The script and JSON therefore mislabel the ticket ID. Marker and reply body are matched in local SMTP and ticket/UI, but the helper only checks ID truthiness and does not bind the actual message ID or ticket code to the email. Close with actual response message selection and ticket/message correlation, negative controls, and isolated rerun. A raw response body was not retained; the source DTO and equal recorded IDs establish the mislabel, not a duplicate database ID. |
| F03 | **Open**: exit checks now include captured errors and route markers, but response listener captures only 401/403/404 and 5xx, not e.g. unexpected 400, 409 or 429. Console 401 exemption is blanket pre-login. Negative tests exercise helper arrays, not all browser response classes. Assert all unexpected HTTP errors with narrowly scoped documented exceptions, correlate console exemptions, and test representative 400/409/429. |
| F04 | **Open**: five G03 TRX counters total 90. EF log contains command, output and exit 0 but records baseline b8bf2487 and `--no-build`; no build artifact hash/source linkage proves it checked ed39c702. Capture an isolated fresh build and EF command against that exact source with verifiable provenance. |
| F05 | **Open**: admin policy, server-side Testing/Clean GUID check and verification before seeding mutations are present. But Node fetch defaults to following redirects for verification and subsequent calls; verification can be redirected to another endpoint, so it is not tied to the mutation server. Tests mock payloads and lack redirect/actual pre-mutation call sequence controls. Disable redirects and verify same origin for verification and mutation requests; add negative controls. Login occurs before verification and can mutate auth/session state, so no blanket claim of zero mutations before verification is supported. Endpoint reveals only Clean DB name in Testing and no DB name in non-Testing; it also returns environment name to authorized admins. |

## Focused contract and existing evidence

G02 cross-role records publication/course/assignment/support and G04 hybrid A–G covers published curriculum, course approval, assignment, exam publication, wallet, support and mock AI. These are selected flows, not a full contract or security audit. Student progress endpoint is user-scoped but accepts client assessment state (C01). Support service returns ticket detail, with message list, and user detail checks ownership in `SupportService.cs`; G02 auth TRX reports 16/16 including session and ownership cases. Historical reports and test names do not prove every IDOR case at target. G03 isolated tests and workflow E provide evidence for balance deltas, ledger and entitlement in the exercised scenario; historical tests cover idempotency, concurrency and insufficient funds, without independently proving all interleavings. G03 and workflow G report quota enforcement and one usage increment using mock AI; live provider and every plan boundary remain unverified.

Student `getSubjects` filters grade 12 and `sub_math12`, and G04 A exercises a published Math 12 lesson. This does not prove global server-side exclusion of other subjects in every endpoint. DatabaseSafetyGuard enforces required connection string and Clean GUID in Testing and blocks automatic primary-DB migration/seed contexts; startup wiring is visible in Program.cs. F05 remains an independent client-target verification issue. Do not infer that every external script is guarded.

Notes migration evidence: `STUDENT_V2_FINAL_EVIDENCE.md` and `evidence/task05_production_migration.log` report backup, RESTORE VERIFYONLY PASS, restored trial and pre/post counts. The latter is a summary rather than raw SQL command/output; no independent restore or primary database access was performed. Backup recoverability and exact present production state remain unverified.

## Regression evidence and provenance

Tracked TRX counters show unit 21/21 and integration 4/4. Node log reports 18/18. E2E JSON/log records 8/8 hybrid checks, browser log/JSON 109/109 checks, with the assertion limitations above. Reports claim frontend typecheck/lint/build and backend build PASS, but tracked raw build logs and source hashes were not supplied; the regression report labels baseline b8bf2487. EF and isolated E2E runner use `--no-build`, logs record b8bf2487 while source edits were uncommitted, so results cannot independently establish exact source/binary provenance. These are recorded results, not independently rerun target verification. Do not rerun full suites solely to restate them; collect exact-source provenance and targeted evidence for fixes.

## Readiness

Graduation acceptance is blocked by C01/C02 and open evidence/safety conditions above. After remediation, acceptance conditions must expressly disclose live AI, bank/VietQR and SMTP were not tested, and self-service forgot-password is not implemented. Production readiness is separate and requires real integration, operational security and recovery validation. Seven uncommitted Content Manager files remain separate for G06; artifacts and original review were preserved. No acceptance document was created because acceptance criteria are unmet.
