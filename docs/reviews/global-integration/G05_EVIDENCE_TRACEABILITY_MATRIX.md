# G05 — Evidence traceability

Baseline source/remote `d07bacdc6308115cdb0514fd2f467f8acdf0ad48`. Đây là đánh giá bằng chứng, không phải chạy lại toàn bộ.

| Claim | Evidence tracked tại baseline | Đánh giá độc lập |
|---|---|---|
| G01 FE 13/13 | `evidence/g01/g01_fe_auth_qa.mjs`, `g01_fe_auth_qa.log` | Log ghi 13/13; không phải chứng minh mọi auth edge case. |
| Auth 16/16 | `evidence/g02/g02_auth_closure.trx` | Counters 16 passed, 0 failed; test run lịch sử. |
| G03 91 | năm TRX `evidence/g03/` | Counters lần lượt 49,14,11,9,7: tổng 90 lượt, không cộng vào tổng độc lập khác. |
| G04 109/109 | `g04_routes_responsive.json`, `g04_browser_qa.log`, script | JSON 7 auth + 40 route + 62 responsive = 109; smoke/overflow, không phải 109 workflow độc lập; xem F03. |
| G04 8/8 | `g04_business_e2e.json`, script | 8 record, hybrid API + browser, không phải full UI E2E; A/E/F có lỗ hổng F02. D score qua API. G kiểm tra quota +1. |
| EF pending | `g03_ef_toolchain.log` | Chỉ có exit 0; thiếu command và output để chứng minh claim, F04. |
| Notes migration / backup | G00 report, `docs/reviews/student-v2/STUDENT_V2_FINAL_EVIDENCE.md` | Các báo cáo ghi applied, backup, VERIFYONLY và counts; bằng chứng thứ cấp, review này không chạy lại migration/restore và chưa xác minh độc lập output SQL. Bookmark API có báo cáo lịch sử riêng; G04 A không chứng minh persistence. |
| DB test | G01–G04 reports, `g04_env_db.txt`, TRX và guard source | Báo cáo chỉ định Clean GUID, guard bắt buộc trong Testing; không thể xác minh DB target của mọi run từ TRX một cách độc lập. Không ghi StudyAIDb trong G05. |
| Remote evidence | `git ls-tree` baseline và remote HEAD trùng | Các log G01, G02, EF, G04 và TRX được tracked trong commit remote; không xác minh tính đúng chỉ bằng việc file tồn tại. |

G02 JSON before/after exam và G03 TRX là bằng chứng API/test lịch sử, không thay thế live payment/AI/SMTP. Các bằng chứng có baseline trước d07bacdc; không tự động chứng minh regression ở HEAD.

## Independent delta assessment at 1dea32d6

Tracked remediation TRX: 21/21 unit and 4/4 integration. Node log: 18/18. Hybrid JSON: 8/8; browser log: 109/109. These are recorded results with assertion limitations, not independent reruns. E2E/EF logs identify b8bf2487 and use `--no-build`; exact ed39c702 build provenance is unproved. Build/typecheck/lint are reported PASS but raw outputs are not tracked in remediation evidence. EF output/command/exit 0 is now present but binary provenance remains open. G03 total is 90. Support JSON messageId is actually the ticket ID per response DTO; marker matching is partial evidence. Migration log records VERIFYONLY PASS as a summary, not raw SQL output. See `G05_FINAL_CLOSURE_REPORT.md`.
# Direct fix update at 38cd5955

Exact-source build, EF and selected test logs are in `evidence/g05-direct-fix/`; runtime/browser evidence for this source is missing. See `G05_FINAL_REGRESSION_REPORT.md`. Earlier evidence refers to prior source revisions.
