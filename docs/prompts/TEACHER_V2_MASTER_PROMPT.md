# AITutor — Teacher V2: Master Prompt (2 đợt)

## 0. Bối cảnh và cách vận hành

- Repository: hthuyngan/STUDY_AI-
- Workspace Windows duy nhất: D:\TN
- Branch: feature/content-manager-v3
- Baseline Teacher audit: 16fd65357044fea9e4d0119bf645d013b44d5cb5 (Math12 technical acceptance).
- Sản phẩm hiện chỉ phục vụ Toán 12 GDPT 2018. Không tái đưa đa môn/khối khác vào sản phẩm.
- Người dùng phản ánh nhiều chức năng Teacher không hoạt động và giao diện lỗi. Đây là yêu cầu audit, sửa lỗi toàn diện FE/BE/API/SQL, không phải chỉ redesign.
- Antigravity Local là agent sửa code, chạy SQL/Browser QA. Codex Local là reviewer độc lập (ưu tiên Luna Medium theo AGENTS.md; High chỉ khi cần). Antigravity ưu tiên Gemini 4 Hydrogen Low nếu có.
- Chia đúng hai đợt: A1 -> R1 -> sửa finding A1 -> đóng R1 -> A2 -> R2 -> sửa finding A2 -> final. Không chạy đồng thời hai agent ghi code. Không gọi chéo agent, không MCP bridge, không native multi-agent. Người dùng mở từng phiên theo prompt khởi động bên dưới.
- Codex review read-only source; được ghi báo cáo review riêng và push báo cáo sau khi Antigravity đã ngừng ghi. Không tự sửa source ứng dụng hoặc ghi production DB. Nếu có finding, Antigravity là single writer tiếp tục sửa; Codex xác minh delta trong đúng đợt, không mở đợt audit mới.
- Mỗi đợt có commit bàn giao rõ ràng. Không sang đợt 2 khi còn P0/P1 chưa giải quyết của đợt 1. P2 có thể defer nếu ghi rõ lý do/rủi ro và không cản nghiệm thu.

## 1. Contract bắt buộc cho cả hai đợt

Đọc AGENTS.md trước; chỉ đọc PROGRESS.md, FE_CONTEXT.md, COMPONENTS.md, DESIGN.md và contract/symbol liên quan nếu tồn tại. Không nạp lại toàn repo sau compact. Giữ UI/UX hiện tại làm baseline, đọc .agents/skills/ui-ux/SKILL.md khi sửa giao diện; thống nhất design direction một lần cho cả role, không redesign tự phát từng trang.

- Git: fetch, kiểm tra HEAD/branch/status; đồng bộ không phá hủy nếu an toàn. Không reset, force-push, merge main, tạo branch/worktree hoặc stash/xóa dữ liệu local người dùng. Không commit output, credentials, fixture data, TestResults hay file ngoài phạm vi. Nếu xung đột local, dừng phần bị ảnh hưởng và báo chính xác.
- SQL Server: DESKTOP-CFII6FK\SQLEXPRESS; StudyAIDb là database chính. Không chạy test/fixture/Playwright/seed/auto-migration/reset/truncate/drop trên StudyAIDb. Mọi test ghi dữ liệu phải chạy với Testing, connection string xác định rõ, DB StudyAIDb_Clean_{GUID}, DatabaseSafetyGuard bật. Backup/restore thử nghiệm nếu cần, VERIFYONLY; không tự restore đè DB chính. Không tự áp dụng migration production; nếu thật sự cần schema change, migration additive an toàn, review/test trên restore, lập kế hoạch triển khai riêng.
- Bảo toàn dữ liệu hiện hữu: accounts, quyền, financial ledgers, wallet/payment/refund, lịch sử học tập/thi, course enrollment và snapshot/revision. Math12 baseline báo cáo: 19 published lessons, 190 published blocks, 3.746 questions, 19 draft ContentRevisions (140 blocks). Không tự xuất bản, sửa, xóa hoặc nhập lại học liệu Math12. Đối chiếu baseline thực tế read-only nếu cần; các con số chỉ là checkpoint, không hardcode làm expected cho DB đã thay đổi hợp lệ.
- Bảo mật: xác minh role/ownership ở BE; Teacher không đọc/sửa lớp, học viên, bài giao, kết quả hoặc dữ liệu tài chính của Teacher khác. Không chỉ ẩn nút FE. Không lộ secret/PII; không bỏ guard để test PASS.
- Nghiệp vụ: kiểm tra code và contract hiện có; không tự phát minh module, tự nới quyền, tự thay chính sách phê duyệt/học phí/chấm điểm. Không dùng mock fallback/hardcoded số liệu như dữ liệu thật. Nếu chức năng chưa có contract, ghi gap và đề xuất tối thiểu; không tự làm thay đổi nghiệp vụ lớn.
- FE: desktop/tablet/mobile 1440/768/375; loading/empty/error/success, validation rõ ràng, khóa submit khi pending, confirm thao tác nguy hiểm, modal focus/scroll/keyboard, table overflow, KaTeX nếu có, tiếng Việt nhất quán, không console errors do app. Giữ chung TeacherShell, teacher.css, component/style conventions. Không sửa global CSS gây regression.
- QA: đối chiếu route -> component -> api client -> controller -> service -> DB. Thử happy path, validation, authorization/IDOR, duplicate/concurrency nếu liên quan, failure states. Kiểm tra dữ liệu thật qua DB cô lập, không chỉ screenshot hoặc build. Ghi actual/expected và evidence. Không thay expected test để che lỗi; không đánh PASS khi chưa chạy.
- Phân loại P0: bảo mật/mất dữ liệu/sai tài chính/luồng cốt lõi không dùng được; P1: chức năng chính lỗi, sai nghiệp vụ hoặc UI cản sử dụng; P2: lỗi nhỏ, polish hoặc gap chưa blocking.

## 2. Đợt 1 — A1: Foundation và quản lý giảng dạy (Antigravity)

### A1.0 Audit tập trung

Đăng nhập Teacher test trên DB cô lập. Lập route/action inventory từ App.tsx, TeacherShell.tsx, api.ts và controller thực tế; ghi endpoint/status/role/ownership, UI lỗi, CRUD thất bại, button no-op, page trắng, mock/hardcode, dữ liệu sai, lỗi network/console. Xác định design baseline duy nhất (layout, sidebar/header, typography, màu sắc, spacing, component states); sửa dựa trên design hiện có, không thay đổi chủ đề ngoài yêu cầu. Ghi finding theo ID T1-xx, P0/P1/P2, bước tái hiện, file/symbol, expected, actual.

### A1.1 Teacher foundation và dashboard

- TeacherShell.tsx, teacher.css, useTeacherModalLock.ts, teacherStatus.ts, TeacherOverviewPage.tsx.
- Routing/active nav, auth/role guard, layout, responsive menu, loading và error, dashboard dữ liệu thật và links dẫn đúng trang. Kiểm tra TeacherWorkspaceController/Service và DTO tương ứng.
- Sửa overflow, bảng, forms, dialogs, status label và shared state nếu ảnh hưởng các module đợt 1; không rewrite toàn bộ shell.

### A1.2 Lớp học và học viên

- TeacherClassroomsPage.tsx, TeacherClassroomsController/Service, TeacherStudentsController/Service, ClassroomDTOs.cs.
- Kiểm tra danh sách/chi tiết/tạo/sửa và các thao tác enrollment/member thực tế được contract hỗ trợ. Kiểm tra class/student ownership, trạng thái, trùng đăng ký, validation, pagination/search/filter, thông báo lỗi. Không xóa lịch sử khi lớp/học viên thay trạng thái.
- Teacher chỉ quản lý dữ liệu thuộc quyền mình; test teacher A/B và learner. Không truy cập chéo bằng ID trực tiếp.
- Quản lý học viên qua màn hình thực tế, không tự tạo trang mới nếu chỉ có tab trong lớp.

### A1.3 Khóa học và học liệu

- TeacherCoursesPage.tsx, TeacherCoursesController/Service, TeacherManagementController/Service nếu có (xác minh symbol thực tế), TeacherMaterialsPage.tsx, các workspace endpoints.
- Kiểm tra create/edit/list/detail, trạng thái, enrollment, học phí và phê duyệt Admin theo contract thật; không bypass approval hoặc tự thay financial logic.
- Liên kết đúng Math12, chỉ dùng học liệu hệ thống đủ điều kiện; phân biệt học liệu published và draft/private, giữ snapshot và provenance. Không sửa Content Manager ngoài bug tích hợp cần thiết.
- Kiểm tra empty states, form field options, modal, table và action status.

### A1.4 Lịch giảng dạy và hồ sơ

- TeacherSchedulePage.tsx, TeacherProfilePage.tsx và endpoints/workspace thực tế.
- Kiểm tra dữ liệu lịch và profile, thao tác được hệ thống hỗ trợ, thời gian/timezone, liên kết lớp/khóa. Điểm danh chỉ kiểm tra nếu chức năng tồn tại trong code/contract. Không tự thêm lịch hoặc thay đổi quyền tùy tiện.
- Giữ account security, không đổi email/password hoặc reset tài khoản thật để QA.

### A1.5 Gate bàn giao

Chạy targeted BE unit/integration (SQL cô lập), FE lint/typecheck/build/tests theo package scripts hiện có, Browser QA 375/768/1440 cho các trang đợt 1, ít nhất một flow lớp/khóa/học viên thật trên DB cô lập và cross-role regression liên quan. Ghi số liệu trước/sau với preservation assertions nếu thao tác ảnh hưởng dữ liệu lịch sử/tài chính.
Tạo docs/reviews/teacher-v2/ROUND1_IMPLEMENTATION.md và cập nhật TEACHER_V2_STATUS.md cùng thư mục. Commit/push source+tests+report đúng phạm vi. Ghi commit SHA bằng báo cáo/checkpoint hoặc thông báo bàn giao; không ghi SHA tự tham chiếu giả. Dừng ghi code, chuyển R1.

## 3. Review R1 — Codex (chỉ đợt 1)

Fetch branch, đọc AGENTS.md, master prompt, status và ROUND1_IMPLEMENTATION.md. Xác định BASE và HEAD chính xác; review git diff trong phạm vi A1, mở symbol/test liên quan thay vì đọc toàn repo. Đối chiếu UI design baseline một lần và kiểm tra integration contract.
- Review P0/P1: quyền/ownership/IDOR, mutation validation, lost history, state transitions, DTO/client mapping, khóa học/học phí/phê duyệt, routing, UI regression, test coverage. Tìm lỗi thực tế, không bắt buộc redesign.
- Kiểm tra test evidence và phạm vi môi trường. Nếu Codex không truy cập SQL/Browser, ghi NOT RUN và dùng evidence có nguồn của Antigravity; không tắt sandbox hoặc tự ghi DB thật.
- Không sửa source. Ghi docs/reviews/teacher-v2/ROUND1_CODEX_REVIEW.md: reviewed SHA, base, verdict APPROVED / APPROVED WITH CONDITIONS / CHANGES REQUIRED; mỗi finding severity, path:line, reproducer, risk, minimal fix, acceptance test; test nào trực tiếp chạy/được cung cấp/chưa chạy.
- Commit/push chỉ báo cáo review, nếu được phép đồng bộ an toàn. Nếu có P0/P1, Antigravity sửa đúng finding và chạy test liên quan, cập nhật report; Codex chỉ re-review delta để đóng finding trong R1. Không sang A2 trước khi R1 không còn blocker.

## 4. Đợt 2 — A2: Dạy học, đánh giá và tích hợp (Antigravity)

Chỉ bắt đầu khi R1 đã đóng. Đọc checkpoint và report, không audit lại phần A1 nếu chưa có regression. Xác minh HEAD sau R1.

### A2.1 Ngân hàng câu hỏi, bài tập và đề thi

- TeacherQuestionBankPage.tsx, TeacherQuestionBankController/Service, TeacherAssignmentsPage.tsx, TeacherAssignmentsController/Service, các exam/assessment endpoints đang được dùng.
- Kiểm tra list/search/filter/select, mapping Toán 12, quyền câu hỏi cá nhân/hệ thống, trạng thái published/eligible, hiển thị đáp án đúng quyền và KaTeX.
- Kiểm tra tạo/chỉnh/giao bài theo lớp/học viên nếu contract cho phép; deadline, duplicate submission, assignment visibility, chọn câu hỏi, validation, snapshot đề và lịch sử. Không sử dụng 505 câu chưa có evidence để tự publish hoặc thay đổi trạng thái hiện có.
- Nếu có tạo đề thi trong assignment hoặc module hiện hữu, kiểm tra end-to-end, không tự tạo exam module mới ngoài kiến trúc.

### A2.2 Nộp bài, chấm điểm và kết quả thi

- TeacherGradingPage.tsx, TeacherGradingController, TeacherSubmissionsController/Service, TeacherExamResultsController/Service.
- Kiểm tra truy xuất submission/attempt, filter theo lớp/học viên, đáp án, điểm, phản hồi, manual/auto grading và publish/confirm theo contract. Test Teacher không chấm bài của lớp khác, range điểm, trạng thái, submit/retry, chống ghi đè attempt/snapshot, learner nhìn đúng kết quả theo quyền.
- Không tự thay đổi quy tắc chấm điểm hoặc yêu cầu phê duyệt nếu contract chưa xác lập. Không sử dụng AI để tự chấm điểm chính thức ngoài nghiệp vụ hiện có.

### A2.3 Analytics, trợ lý AI, hỗ trợ

- TeacherAnalyticsPage.tsx, TeacherAiAssistantPage.tsx, TeacherSupportPage.tsx; TeacherAnalyticsController/Service, TeachingRecommendationService, các AI/support endpoints thật.
- Dữ liệu thống kê từ DB và đúng scope Teacher; filter, date range, denominator, empty/error; không hardcode.
- Kiểm tra AI trợ giảng trong phạm vi Toán 12; lỗi provider/quota/timeout hiển thị đúng, không làm lộ secret hoặc dữ liệu học viên. Nếu thiếu provider, báo BLOCKED_EXTERNAL với evidence, không giả kết quả.
- Support ticket/notification theo luồng thật, không tạo role mới; thu nhập/tài chính chỉ kiểm tra nếu UI/API Teacher hiện có, không xây thêm payout.

### A2.4 Final cross-role integration

Thực hiện ít nhất một flow trên DB cô lập: Teacher tạo/quản lý lớp hoặc khóa theo contract -> learner tham gia hợp lệ -> Teacher giao bài -> learner nộp -> Teacher chấm/xác nhận theo contract -> learner xem kết quả -> analytics cập nhật. Nếu approval/payment là prerequisite thật, kiểm tra cơ chế có sẵn trên fixture cô lập, không giao dịch tiền thật.
Kiểm tra toàn bộ 12 Teacher pages hiện có và các route phát hiện trong repo; 375/768/1440; cross-role RBAC, admin approval, content published/draft, learner learning/exam history, wallet/payment/refund regression liên quan. Chạy targeted tests và cuối cùng full BE unit/integration + FE lint/build/tests nếu môi trường hỗ trợ; không lặp lại full suite vô cớ, ghi rõ fail baseline và blocker thật.
Tạo ROUND2_IMPLEMENTATION.md và cập nhật status. Commit/push, dừng ghi code, bàn giao R2. Không tự triển khai schema hoặc test ghi dữ liệu trên production.

## 5. Review R2 — Codex (đợt 2 + kết luận)

Fetch/read status, ROUND2_IMPLEMENTATION.md, kết luận R1 và delta sau R1. Review source/test của A2 và interface bị ảnh hưởng từ A1, không review lại tất cả source đợt 1. Kiểm tra authorization/IDOR, assignment/assessment/submission/grade state, lịch sử và snapshot, analytics, AI error handling, learner integration, financial safety và QA evidence.
Ghi ROUND2_CODEX_REVIEW.md với format R1; mọi P0/P1 phải được Antigravity fix + targeted re-review trong R2. Ghi các P2 chưa xử lý có lý do. Không dùng SQL production, không tự sửa source.
Sau khi không còn blocking finding và evidence đầy đủ, verdict kỹ thuật APPROVED; nếu chưa đủ, CHANGES REQUIRED hoặc APPROVED WITH CONDITIONS với phạm vi chính xác. Không tuyên bố full PASS chỉ vì build thành công.

## 6. Checkpoint và tiết kiệm token

Dùng một file docs/reviews/teacher-v2/TEACHER_V2_STATUS.md xuyên suốt: round, step, baseline, current SHA, changed files, finding IDs open/closed, tests/evidence, database target, next action. Mỗi module xong cập nhật ngắn gọn. Sau compact/restart chỉ đọc master prompt phần đang làm + status + report của đợt hiện tại + file liên quan. Không lặp audit hoặc test PASS không bị ảnh hưởng; rerun test đúng dependency khi code đổi. Dừng phiên đúng checkpoint để người dùng mở agent khác.
Báo cáo từng đợt ngắn, có ma trận module/route, lỗi đã sửa, test thực tế (command, count, TRX hoặc browser artifact nếu có), dữ liệu trước/sau, commit, unresolved và quyết định. Không commit thông tin nhạy cảm hoặc ảnh chứa PII. Giữ các file local người dùng.

Final: Antigravity tạo TEACHER_V2_FINAL_ACCEPTANCE.md tổng hợp A1/R1/A2/R2, known gaps, build/test/browser evidence, commit review cuối, verdict TECHNICAL ACCEPTED hoặc BLOCKED. Không merge main hoặc chuyển Student tự động. Nếu cần migration production, nêu riêng plan/test/backup và xin quyền triển khai theo AGENTS.md. Phạm vi đã cấp quyền là sửa và kiểm thử Teacher; không phải cho phép thay đổi dữ liệu thật tùy ý.

## 7. Lệnh khởi động từng phiên (copy vào agent)

**Antigravity A1:** Fetch origin, đọc docs/prompts/TEACHER_V2_MASTER_PROMPT.md từ origin/feature/content-manager-v3. Thực hiện duy nhất A1 (mục 2) theo contract mục 0–1,6. Tự fix trong phạm vi, test, commit/push, checkpoint rồi dừng bàn giao R1.

**Codex R1:** Fetch origin, đọc master prompt, TEACHER_V2_STATUS.md và ROUND1_IMPLEMENTATION.md. Review độc lập đợt 1 theo mục 3, chỉ diff/contract/evidence liên quan. Ghi và push ROUND1_CODEX_REVIEW.md, không sửa source, không ghi SQL production. Nếu CHANGES REQUIRED, giao finding cụ thể cho Antigravity.

**Antigravity A2:** Fetch origin, đọc checkpoint và ROUND1_CODEX_REVIEW.md. Nếu R1 còn blocker, chỉ sửa finding và bàn giao delta R1. Khi R1 đã đóng, thực hiện duy nhất A2 theo mục 4, commit/push rồi dừng bàn giao R2.

**Codex R2:** Fetch origin, đọc checkpoint, ROUND2_IMPLEMENTATION.md và R1 verdict. Review đợt 2 theo mục 5; không audit lại đợt 1, chỉ interface/regression liên quan. Ghi và push ROUND2_CODEX_REVIEW.md, không sửa source. Antigravity đóng finding còn lại, Codex xác minh delta R2, Antigravity tổng hợp final theo mục 6.
