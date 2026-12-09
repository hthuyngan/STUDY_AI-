> **Cập nhật cuối G05 — 2026-12-09:** Kết quả dưới đây thay thế trạng thái chưa hoàn tất trong phần lịch sử phía sau. Source được xác minh: `fb01b2c1d50d244f2dfa6280f9c29a06500e9953`; đây là tự xác minh sau direct fix, không phải một independent review mới. Kết luận: **APPROVED WITH CONDITIONS — READY FOR G06** cho nghiệm thu đồ án; chưa sẵn sàng production.

### Direct fix và giới hạn

- Đồng bộ tiến độ khi hoàn thành bài: tạo bản ghi nếu chưa có, giữ nội dung đã học; assessment chưa làm không được tính hoàn thành. Điểm exam chỉ được trả sau khi giáo viên công bố. Các bản ghi tiến độ cũ không nhất quán chỉ được tính lại khi có cập nhật hoặc hoàn thành bài tiếp theo; chưa đối soát hàng loạt.
- Browser harness chỉ miễn GET `ERR_ABORTED` có tương quan điều hướng hoặc React cleanup; lỗi HTTP bất ngờ, console, page và failed request còn lại gây fail. Negative controls gồm 400/409/429.
- F01–F05 đã kiểm tra trong phạm vi G05, gồm mock Testing loopback, credential/proxy và redirect; business persistence và local sinks; harness; EF và safety guard. Xem bằng chứng cuối và giới hạn trong regression và traceability.

---

# G05 direct fix — incomplete

Verdict: **CHANGES REQUIRED — G05 OPEN; NOT READY FOR G06**. This is self-verification of direct fixes, not an independent review. Historical independent reports remain unchanged.

Source and test commit: `38cd59554783c513e72c29a24314a649b062cd02` (baseline `369e2a2a`). The lesson button now records content completion without supplying a new assessment completion; the server ignores assessment fields supplied by the progress request and can derive completed assessment state from a finalized attempt. Existing progress and section IDs are preserved. A test covers a forged request, reload, and a finalized attempt. The server currently sets overall progress to 100 only when both content is complete and a finalized attempt exists, and otherwise preserves existing overall values. A documented business formula for partial/no-assessment lessons was not established; teacher/admin consumers use overall progress, so correctness and historical data reconciliation remain open.

Testing AI requests now reject query/userinfo/fragment and unexpected headers, disable proxy and default credentials, and retain redirect blocking. Unit tests pass, but an actual proxy sink and the complete requested routing regression have not been demonstrated on this commit. F01/C02 remain open pending those checks.

Support assertions now obtain the persisted message ID from ticket messages and correlate sender, ticket, text, marker and sink email; browser checks include all HTTP errors and no longer blanket-exempt aborted requests; seeder verification and mutation calls reject redirects. These changes do not yet establish end-to-end closure. Console exemptions are not correlated with an observed network response. Seeder now requires an existing admin token before verification; the isolated runner creates a fresh target but does not provision a corresponding token safely, so it cannot yet run end-to-end. The runner no longer deletes the isolated database or kills unrelated port owners, and fails if ports are occupied.

Required before closing: establish the progress business rule and historical behavior; implement safe isolated bootstrap and negative controls proving zero mutation before failed preflight; correlate console exemptions with actual expected responses; exercise support correlation, A–G, browser and targeted integration on the exact source; complete proxy/redirect sink controls and record sanitized evidence. Do not carry forward the old 8/8 or 109/109 as proof of the changed source.

Live AI, real bank/VietQR, real SMTP, self-service forgot-password and independent production backup recovery remain unverified or unavailable. Seven pre-existing Content Manager changes remain for G06. Graduation readiness and production readiness are separate; neither is accepted by this report.

## Resume checkpoint — 8c11bf1d

**CHANGES REQUIRED; G05 OPEN; NOT READY FOR G06.** Content-only lessons can reach 100%; lessons with published assessments weight content and finalized assessment equally. Unit checks cover no assessment, forged payload, pending and completed attempts, and reload. Finalizing an attempt does not itself recalculate a persisted progress row; existing invalid assessment fields may remain without a matching attempt. Teacher/Admin analytics remain unverified. C01 remains open.

The runner bootstrapped a randomly credentialed QA admin on a newly generated Clean database, verified the runtime target before HTTP seeding, and seeded successfully. Bootstrap is an intentional isolated-database mutation, distinct from HTTP seeding after verification. Mutation-free rejected preflight still needs end-to-end proof.

AI proxy sink integration and browser console/network correlation remain open. The browser run failed on 137 failed requests although 109 route/auth/responsive assertions passed. Exact-source fresh-build provenance and final targeted regression remain required.
