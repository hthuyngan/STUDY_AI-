# PERF03 — Independent performance review

**Verdict: CHANGES REQUIRED.** Đây là review từng phần, không phải xác nhận đầy đủ toàn hệ thống. Branch `fix/simple-system-performance`; HEAD `7af438807566dc02ea0814bf92e1c4c258c92764`; baseline `8ab8c729072a05e20bbe3c647fc0d610c9db4cb5`. Remote origin GitHub STUDY_AI-. Diff gồm 17 files: 12 source/interface/controller/frontend và 5 báo cáo. Git diff --check sạch; workspace có thay đổi appsettings Development, bun.lock và Downloads có sẵn, được giữ nguyên.

| Kiểm tra | Kết quả |
|---|---|
| Content assessments | PARTIAL: projection/count/any/paging thể hiện trong source, client dùng trang; ordering không ổn định, trang cuối có thể kẹt sau xóa, contract default thay đổi. SQL translation/semantics và detail/publish chưa được kiểm thử độc lập. |
| Teacher assignments | PARTIAL: projection count/MySubmission theo user có trong source; consumer Teacher/Student vẫn unpaged. SQL translation và quyền chưa xác nhận runtime. |
| Teacher exams | PARTIAL: endpoint tùy chọn paging có sort ID, UI Teacher vẫn unpaged. Split query và readiness chưa kiểm tra bằng DB/browser. |
| Question statistics | PARTIAL: SQL GroupBy/Count theo source, chưa chứng minh parity/SQL translation/collation trên SQL Server. Student list và Content list có paging trong source. |
| No lazy loading | Tìm source frontend/backend không thấy React.lazy, runtime dynamic import, Suspense hay EF proxies/ILazyLoader; một `import()` trong type của test không phải route lazy load. Chưa đo thời gian startup/kiểm tra runtime mọi route. |
| Frontend | Lint PASS, 0 lỗi 5 warnings; typecheck PASS; production build PASS (1708 modules; index 791,44 kB, mathlive 819,24 kB trước gzip, build cảnh báo chunk >500 kB); Vitest bằng Node v24.22.3 PASS 19/19, 2 files. Startup chưa đo. |
| Backend unit | `--no-build --no-restore` ngoài sandbox PASS 463/463 từ binary có sẵn; chưa chứng minh binary khớp source hiện tại. Build/test thông thường BLOCKED vì apphost `StudyAI.Api.exe` bị tiến trình khác giữ; không dừng backend. Lần `--no-build` trong sandbox bị hủy do test runner không kết nối testhost sau 90 giây. |
| Integration và pending model | NOT RUN: chưa có DB cô lập sẵn sàng; không kết luận 16/18 hoặc model status. Baseline source đã chứa kỳ vọng 400 và service ném Conflict, cũng như yêu cầu biến connection của financial test; chưa tái chạy baseline nên không chứng minh kết quả fail cũ. |
| Benchmark | NOT VERIFIED độc lập; raw/script chưa tìm thấy, so sánh assessments khác lượng response; P95 báo cáo nhiều endpoint vượt mục tiêu. Xem `CODEX_PERFORMANCE_BENCHMARK_VERIFICATION.md`. |
| Browser QA | NOT RUN bốn role, xem `CODEX_PERFORMANCE_BROWSER_QA.md`. |
| Four roles / PERF02-E | Chưa bao phủ toàn bộ, không đủ bằng chứng hoàn thành PERF02-E. |
| Database safety | Không ghi/migrate/seed/load test StudyAIDb, không đổi guard, không dừng backend. SQL Server 17.0.1000.7 trả lời read-only, không thấy DB sạch. Khẳng định Anti không tác động DB chính hoặc restart backend không thể xác minh độc lập từ các báo cáo. |

Findings: 3 P1, 4 P2; 0 P0/P3 được nhận diện trong phạm vi đã xem. Bằng chứng và testcase xem `CODEX_PERFORMANCE_FINDINGS.md`; thứ tự xử lý xem `CODEX_PERFORMANCE_REMEDIATION_PLAN.md`. Các điểm chưa đo hay chưa kiểm thử không được đánh dấu PASS. Không sửa application source, không merge hoặc tạo worktree.
