# AITutor — Student V2 Master Prompt

## 0. Baseline và quy tắc
- Repository: hthuyngan/STUDY_AI-
- Branch tích hợp duy nhất: feature/content-manager-v3. Workspace Windows: D:\TN.
- Teacher V2 đã nghiệm thu phạm vi T00–T08 tại e508efde14614b9bc4994f7aefe05fcae165548a.
- SV00 audit: 762f408b2123c0408e1c3ce04817650529410fe2. Đọc AGENTS.md và ba báo cáo docs/reviews/student-v2/STUDENT_V2_{CURRENT_STATE,FINDINGS,MODULE_MATRIX}.md.
- Sản phẩm chỉ Toán 12 GDPT 2018, sub_math12. Không hồi sinh UI đa môn.
- Single writer: không chạy nhiều agent sửa source đồng thời, không gọi agent chéo, không tạo Windows worktree/branch mới, không reset/force-push/merge main. Cloud nếu bắt buộc dùng task branch thì PR về branch tích hợp, không tự merge; Local tích hợp an toàn sau khi Cloud dừng. Bảo toàn file local ngoài phạm vi. Không lặp preflight/audit khi baseline không đổi.
- StudyAIDb tuyệt đối không dùng để test, seed, migrate tự động, reset hoặc QA; chỉ Testing với StudyAIDb_Clean_{GUID}, DatabaseSafetyGuard, fail closed nếu thiếu connection. Không mang database/credential thật lên Cloud.
- Giữ UI design system Student hiện tại; UI/UX skill chế độ DỰNG LUÔN — JUST BUILD IT — SKIP THE WIREFRAME, vẫn audit bắt buộc. Không mock fallback, không báo PASS khi chưa chạy, không đưa credential/token/PII vào Git.

## 1. Phạm vi đề xuất (SV01 xác nhận theo source)
12 mục sidebar từ 17 view hiện tại. HỌC TẬP: Tổng quan (overview), Học Toán 12 (learn), Luyện tập (practice + review), Bài tập và kiểm tra (assignments + assessments), Lộ trình và kết quả (path + progress), Gia sư AI (ai-tutor). KHÔNG GIAN CỦA TÔI: Khóa học (courses), Lớp học (classrooms), Ghi chú (notes). TÀI KHOẢN: Gói học tập và ví (subscription + wallet), Tài khoản (profile + settings), Hỗ trợ (support).
- Dùng tab/workspace khi gộp; giữ legacy routes và deep links, query/id cần thiết, định tuyến đúng tab; không xóa dữ liệu, API, lịch sử, chức năng độc lập hữu ích như luyện đề tự học nếu hiện có. Legacy /subjects/* về nội dung Toán 12 hợp lệ, không UI đa môn.
- SV-01/02/03 là trọng tâm. SV-04 chỉ tách component/service liên quan nếu thực sự cần, không refactor toàn bộ vì kích thước file. SV-05 giữ adapter. SV-06 sửa cảnh báo thuộc phạm vi nếu an toàn, không sửa lint bằng cách bỏ logic hoặc tắt rule.
- Khóa học: UI chi tiết, trạng thái thật; kiểm tra API/đăng ký hiện có trước khi thiết kế. Không bịa enrollment, thanh toán hay quyền lợi mới; nếu thiếu contract thì SV01 chốt phương án tối thiểu hoặc ghi giới hạn, migration riêng nếu cần.
- Tách bài tập, đề giáo viên giao và bài tự luyện bằng ngữ cảnh rõ ràng, không trộn attempts hay quyền công bố kết quả. Giáo viên đã nghiệm thu, không audit lại Teacher; chỉ kiểm tra giao diện liên vai trò bị ảnh hưởng. Không bổ sung ghép đề từ câu hỏi rời vào Teacher.
- Gia sư AI: giữ provider/entitlement guard thật, fake/unconfigured không được giả thành hoạt động. Không gửi dữ liệu thật hoặc key vào test/log.
- Ví và gói: không thay đổi business rule tiền, ledger, idempotency, entitlement, VietQR, refund; không tự ý kích hoạt/gia hạn gói. Tài khoản: không lộ dữ liệu, không thay RBAC trái contract.

## 2. SV01 — Codex Local, xác nhận kiến trúc/contract (read-only source)
Đọc ba báo cáo SV00, AGENTS.md, file liên quan theo lazy context. Xác minh routes/component/API/SQL của từng finding, đặc biệt khóa học và khả năng hiển thị trạng thái đăng ký thực, phân biệt đề tự học với đề Teacher, gating kết quả, dữ liệu lộ trình, các route ví/gói và profile/settings. Không audit lại toàn repo hoặc thực hiện test tràn lan. Lập STUDENT_V2_IMPLEMENTATION_PLAN.md và STUDENT_V2_STATUS.md trong docs/reviews/student-v2/ với route mapping cũ/mới/tab, contract hiện hữu hoặc gap cần BE, danh sách P0/P1/P2/P3, test matrix, thứ tự file thay đổi. Chốt 12 mục theo đề xuất nếu source phù hợp, ghi rõ mọi điều chỉnh. Không sửa source. Commit/push docs và dừng.

## 3. SV02 — Codex Cloud, FE theo plan SV01
Base mới nhất sau SV01. Audit UI/UX, dùng components/tokens/stylesheet sẵn có. Thực hiện hai batch trong cùng nhiệm vụ nếu đủ context, lưu checkpoint sau mỗi batch:
A: shell/routing/RBAC hiển thị, overview, learn, practice/review, assignment/exam, path/progress. Đồng bộ Teacher V2: học sinh thấy bài/đề đúng lớp, hạn nộp, làm/nộp, kết quả đúng quyền công bố; vẫn bảo toàn tự luyện.
B: courses/classrooms/notes/AI, wallet/subscription, profile/settings/support. Chỉ chỉnh các view liên quan; giữ chức năng đã hoạt động. Gộp tab và deep link, khóa học detail/status thật. Không tạo route giả; BE tối thiểu chỉ nếu SV01 cho phép và thật sự cần; gap khác chuyển Antigravity.
Loading/empty/error/success, không overflow 375/768/1440, keyboard/modal, KaTeX đúng. Chạy typecheck/lint/build/tests theo package manager thực tế; thiếu .NET/SQL thì NOT RUN. Không dừng vì thiếu .NET nếu FE vẫn làm được. Lưu STUDENT_V2_CLOUD_HANDOFF.md: base/head, file/route/API mapping, checks, gap, instructions QA. Cập nhật checkpoint, commit/PR/push theo môi trường và dừng ghi source.

## 4. SV03–SV04 — Antigravity Local, tích hợp BE/SQL/FE và QA
Đồng bộ an toàn Cloud handoff. Sửa P0/P1 và gap đã duyệt, chỉ thay đổi BE/SQL tối thiểu cần thiết; migration nếu cần thì lập kế hoạch và thử isolated, không tự áp production. Giữ dữ liệu/contract/route compatibility, không redesign Cloud. Sửa P2/P3 liên quan nếu ít rủi ro. Chạy backend build/unit và targeted SQL integration, FE checks sau thay đổi. 
E2E thật Testing:
- Login learner, RBAC và IDOR Learner A/B; chỉ học liệu published Toán 12; tiến độ, notes, tự luyện và review, lỗi/empty, reload/deep link.
- Teacher giao bài -> learner nộp -> Teacher chấm -> learner đọc điểm. Teacher tạo/publish đề từ assessment hợp lệ -> learner start/finalize -> Teacher xem attempt/publish results -> learner thấy điểm thực tế. Lưu JSON cùng exam/attempt trước/sau: điểm null khi chưa công bố, điểm số thật sau công bố. Kiểm tra lớp/ownership, deadline, snapshot/history, không lộ đáp án/điểm ngoài quyền.
- Khóa học/lớp: dữ liệu thật, detail/status phù hợp contract, không giả đăng ký. AI: guard provider chưa cấu hình/fake, entitlement; provider mock chỉ trong test, real provider nếu có điều kiện và được phép, nếu không ghi NOT RUN.
- Ví/gói: isolated fixture, số dư/ledger, top-up/report/cancel/idempotency/entitlement theo contract; không chuyển tiền thật hoặc gọi bank thật. Profile/settings/notes/support: lưu và tải lại, privacy/RBAC.
- Browser QA 375/768/1440: sidebar 12 mục, merged tabs, legacy routes đúng tab, responsive, luồng chính và điểm hiển thị thật, console/page errors/HTTP; không bỏ qua mọi 401. Chỉ ngoại lệ refresh ban đầu đúng request và giai đoạn. Phân biệt E2E API vs Browser; không dùng check table visibility để tuyên bố workflow đã test.
- Evidence bắt buộc ngay lần đầu: docs/reviews/student-v2/evidence/ chứa script chạy được với credential env, command, commit, timestamp, exit code, stdout/stderr, TRX summary, JSON/screenshot chọn lọc đã loại PII/token/secret. Đảm bảo gitignore không làm mất log cần thiết (chỉ ngoại lệ scoped đã kiểm tra), không commit password. Không gọi PASS nếu exit 1; giải thích các run fail, không yếu assertion. Lưu artifact/hash thực tế. Test DB guard trước mọi seed.
- STUDENT_V2_IMPLEMENTATION_REPORT.md + STUDENT_V2_STATUS.md: findings traceability, thực tế pass/fail/not run, giới hạn, evidence links, source/test commit; push và dừng.

## 5. SV05 — Codex Local Final Review
Review một đợt sau SV04, bounded diff + contract liên quan, kiểm tra evidence trực tiếp. Không audit Admin/CM/Teacher rộng hơn, không rerun PASS có evidence hợp lệ. Không tự thêm module. Báo STUDENT_V2_CODEX_REVIEW.md với finding P0/P1/P2/P3, điều kiện đóng; APPROVED/APPROVED WITH CONDITIONS/CHANGES REQUIRED. P0/P1 chưa đóng thì Antigravity sửa đúng finding và Codex delta re-review trong SV05. Không vòng review mới. Khi đủ điều kiện, cập nhật STUDENT_V2_FINAL_ACCEPTANCE.md + status và dừng. Không merge main, không tự migrate production, không tự chuyển giai đoạn.
