# AITutor — Teacher V2: Master Prompt (2 đợt)

## 0. Bối cảnh và cách vận hành

- Repository: hthuyngan/STUDY_AI-
- Workspace Windows duy nhất: D:\TN
- Branch: feature/content-manager-v3
- Baseline Teacher audit: 16fd65357044fea9e4d0119bf645d013b44d5cb5 (Math12 technical acceptance).
- Sản phẩm hiện chỉ phục vụ Toán 12 GDPT 2018. Không tái đưa đa môn/khối khác vào sản phẩm.
- Người dùng phản ánh nhiều chức năng Teacher không hoạt động và giao diện lỗi. Đây là yêu cầu audit, sửa lỗi toàn diện FE/BE/API/SQL, không phải chỉ redesign.
- A1 và sửa finding R1: Antigravity Local. A2 (T06–T08 hợp nhất): Codex Cloud là agent triển khai FE, tích hợp API và sửa BE tối thiểu nếu cần trong phạm vi. Antigravity Local tiếp nhận A2 để chạy SQL integration, Browser QA thật và sửa blocker môi trường/BE nếu cần sau khi Cloud ngừng ghi. Codex Local là reviewer độc lập R1/R2 (ưu tiên Luna Medium theo AGENTS.md; High chỉ khi cần). Antigravity ưu tiên Gemini 4 Hydrogen Low nếu có. Không phân công Codex Cloud làm reviewer cho chính thay đổi của mình.
- Phạm vi duy nhất được phép audit/sửa: T00 Foundation (shell/layout/routing/RBAC), T01 Dashboard, T02 Quản lý lớp học, T03 Khóa học, T04 Quản lý học viên, T05 Giáo trình/học liệu và T06–T08 gộp thành một chức năng "Bài tập, kiểm tra và chấm điểm". Không tách T06, T07, T08 thành module/đợt nghiệm thu riêng.
- Ngoài phạm vi: lịch giảng dạy/điểm danh, báo cáo/analytics riêng, AI assistant, support, thu nhập, hồ sơ/cài đặt/thông báo và các module T09 trở đi. Giữ nguyên route, UI và dữ liệu hiện có; không audit, redesign, xóa hoặc triển khai thêm các module này. Chỉ kiểm tra interface tối thiểu nếu cần để chứng minh một luồng trong phạm vi không bị regression. Không biến kiểm thử interface thành audit module khác.
- Chia đúng hai đợt: A1 (Antigravity) -> R1 (Codex Local) -> đóng R1 -> A2-Cloud (Codex Cloud) -> A2-Local QA (Antigravity) -> R2 (Codex Local) -> đóng finding R2 -> final. Không chạy đồng thời hai agent ghi code. Không gọi chéo agent, không MCP bridge, không native multi-agent. Người dùng mở từng phiên theo prompt khởi động bên dưới.
- Codex Local review read-only source; chỉ ghi/push báo cáo khi agent triển khai đã ngừng ghi, không sửa source ứng dụng hoặc ghi production DB. Codex Cloud được phép sửa source trong A2, không dùng credential/DB thật. Nếu có finding R1, Antigravity sửa; nếu finding R2, Antigravity sửa trong phạm vi liên quan và Codex Local re-review delta. Chỉ một agent được ghi source tại một thời điểm.
- Mỗi đợt có commit bàn giao rõ ràng. Không sang đợt 2 khi còn P0/P1 chưa giải quyết của đợt 1. P2 có thể defer nếu ghi rõ lý do/rủi ro và không cản nghiệm thu.

## 1. Contract bắt buộc cho cả hai đợt

Đọc AGENTS.md trước; chỉ đọc PROGRESS.md, FE_CONTEXT.md, COMPONENTS.md, DESIGN.md và contract/symbol liên quan nếu tồn tại. Không nạp lại toàn repo sau compact. Giữ UI/UX hiện tại làm baseline, đọc .agents/skills/ui-ux/SKILL.md khi sửa giao diện; thống nhất design direction một lần cho cả role, không redesign tự phát từng trang.

- Git: fetch, kiểm tra HEAD/branch/status; đồng bộ không phá hủy nếu an toàn. Không reset, force-push, merge main, tạo branch/worktree tùy tiện trên D:\TN hoặc stash/xóa dữ liệu local người dùng. Riêng Codex Cloud sử dụng checkout/nhánh task do nền tảng cấp nếu cần; không tạo thêm worktree Windows. Base phải là HEAD của feature/content-manager-v3 sau R1. Bàn giao diff/commit hoặc PR với base feature/content-manager-v3, không mở PR vào main, không auto-merge; Antigravity đồng bộ/tích hợp an toàn sau khi Cloud kết thúc và kiểm tra diff. Nếu cần thao tác merge chưa được phép hoặc xung đột local, báo chính xác thay vì ghi đè. Không commit output, credentials, fixture data, TestResults hay file ngoài phạm vi. Nếu xung đột local, dừng phần bị ảnh hưởng và báo chính xác.
- SQL Server: DESKTOP-CFII6FK\SQLEXPRESS; StudyAIDb là database chính. Không chạy test/fixture/Playwright/seed/auto-migration/reset/truncate/drop trên StudyAIDb. Mọi test ghi dữ liệu phải chạy với Testing, connection string xác định rõ, DB StudyAIDb_Clean_{GUID}, DatabaseSafetyGuard bật. Backup/restore thử nghiệm nếu cần, VERIFYONLY; không tự restore đè DB chính. Không tự áp dụng migration production; nếu thật sự cần schema change, migration additive an toàn, review/test trên restore, lập kế hoạch triển khai riêng.
- Bảo toàn dữ liệu hiện hữu: accounts, quyền, financial ledgers, wallet/payment/refund, lịch sử học tập/thi, course enrollment và snapshot/revision. Math12 baseline báo cáo: 19 published lessons, 190 published blocks, 3.746 questions, 19 draft ContentRevisions (140 blocks). Không tự xuất bản, sửa, xóa hoặc nhập lại học liệu Math12. Đối chiếu baseline thực tế read-only nếu cần; các con số chỉ là checkpoint, không hardcode làm expected cho DB đã thay đổi hợp lệ.
- Bảo mật: xác minh role/ownership ở BE; Teacher không đọc/sửa lớp, học viên, bài giao, kết quả hoặc dữ liệu tài chính của Teacher khác. Không chỉ ẩn nút FE. Không lộ secret/PII; không bỏ guard để test PASS.
- Nghiệp vụ: kiểm tra code và contract hiện có; không tự phát minh module, tự nới quyền, tự thay chính sách phê duyệt/học phí/chấm điểm. Không dùng mock fallback/hardcoded số liệu như dữ liệu thật. Nếu chức năng chưa có contract, ghi gap và đề xuất tối thiểu; không tự làm thay đổi nghiệp vụ lớn.
- FE: desktop/tablet/mobile 1440/768/375; loading/empty/error/success, validation rõ ràng, khóa submit khi pending, confirm thao tác nguy hiểm, modal focus/scroll/keyboard, table overflow, KaTeX nếu có, tiếng Việt nhất quán, không console errors do app. Giữ chung TeacherShell, teacher.css, component/style conventions. Không sửa global CSS gây regression.
- QA: đối chiếu route -> component -> api client -> controller -> service -> DB. Thử happy path, validation, authorization/IDOR, duplicate/concurrency nếu liên quan, failure states. Kiểm tra dữ liệu thật qua DB cô lập, không chỉ screenshot hoặc build. Ghi actual/expected và evidence. Không thay expected test để che lỗi; không đánh PASS khi chưa chạy.
- Phân loại P0: bảo mật/mất dữ liệu/sai tài chính/luồng cốt lõi không dùng được; P1: chức năng chính lỗi, sai nghiệp vụ hoặc UI cản sử dụng; P2: lỗi nhỏ, polish hoặc gap chưa blocking.

## 2. Đợt 1 — A1: T00–T05 (Antigravity)

### A1.0 Audit tập trung

Đăng nhập Teacher test trên DB cô lập. Lập route/action inventory chỉ cho T00–T05 từ App.tsx, TeacherShell.tsx, api.ts và controller thực tế; ghi endpoint/status/role/ownership, UI lỗi, CRUD thất bại, button no-op, page trắng, mock/hardcode, dữ liệu sai, lỗi network/console. Xác định design baseline duy nhất (layout, sidebar/header, typography, màu sắc, spacing, component states); sửa dựa trên design hiện có, không thay đổi chủ đề ngoài yêu cầu. Ghi finding theo ID T1-xx, P0/P1/P2, bước tái hiện, file/symbol, expected, actual.

### A1.1 T00–T01 — Foundation và dashboard

- TeacherShell.tsx, teacher.css, useTeacherModalLock.ts, teacherStatus.ts, TeacherOverviewPage.tsx.
- Routing/active nav, auth/role guard, layout, responsive menu, loading và error, dashboard dữ liệu thật và links dẫn đúng trang. Kiểm tra TeacherWorkspaceController/Service và DTO tương ứng.
- Sửa overflow, bảng, forms, dialogs, status label và shared state nếu ảnh hưởng các module đợt 1; không rewrite toàn bộ shell.

### A1.2 T02, T04 — Lớp học và học viên

- TeacherClassroomsPage.tsx, TeacherClassroomsController/Service, TeacherStudentsController/Service, ClassroomDTOs.cs.
- Kiểm tra danh sách/chi tiết/tạo/sửa và các thao tác enrollment/member thực tế được contract hỗ trợ. Kiểm tra class/student ownership, trạng thái, trùng đăng ký, validation, pagination/search/filter, thông báo lỗi. Không xóa lịch sử khi lớp/học viên thay trạng thái.
- Teacher chỉ quản lý dữ liệu thuộc quyền mình; test teacher A/B và learner. Không truy cập chéo bằng ID trực tiếp.
- Quản lý học viên qua màn hình thực tế, không tự tạo trang mới nếu chỉ có tab trong lớp.

### A1.3 T03, T05 — Khóa học và học liệu

- TeacherCoursesPage.tsx, TeacherCoursesController/Service, TeacherManagementController/Service nếu có (xác minh symbol thực tế), TeacherMaterialsPage.tsx, các workspace endpoints.
- Kiểm tra create/edit/list/detail, trạng thái, enrollment, học phí và phê duyệt Admin theo contract thật; không bypass approval hoặc tự thay financial logic.
- Liên kết đúng Math12, chỉ dùng học liệu hệ thống đủ điều kiện; phân biệt học liệu published và draft/private, giữ snapshot và provenance. Không sửa Content Manager ngoài bug tích hợp cần thiết.
- Kiểm tra empty states, form field options, modal, table và action status.

### A1.4 Gate bàn giao

Chạy targeted BE unit/integration (SQL cô lập), FE lint/typecheck/build/tests theo package scripts hiện có, Browser QA 375/768/1440 cho các trang đợt 1, ít nhất một flow lớp/khóa/học viên thật trên DB cô lập và cross-role regression liên quan. Ghi số liệu trước/sau với preservation assertions nếu thao tác ảnh hưởng dữ liệu lịch sử/tài chính.
Tạo docs/reviews/teacher-v2/ROUND1_IMPLEMENTATION.md và cập nhật TEACHER_V2_STATUS.md cùng thư mục. Commit/push source+tests+report đúng phạm vi. Ghi commit SHA bằng báo cáo/checkpoint hoặc thông báo bàn giao; không ghi SHA tự tham chiếu giả. Dừng ghi code, chuyển R1.

## 3. Review R1 — Codex (chỉ đợt 1)

Fetch branch, đọc AGENTS.md, master prompt, status và ROUND1_IMPLEMENTATION.md. Xác định BASE và HEAD chính xác; review git diff trong phạm vi A1, mở symbol/test liên quan thay vì đọc toàn repo. Đối chiếu UI design baseline một lần và kiểm tra integration contract.
- Review P0/P1: quyền/ownership/IDOR, mutation validation, lost history, state transitions, DTO/client mapping, khóa học/học phí/phê duyệt, routing, UI regression, test coverage. Tìm lỗi thực tế, không bắt buộc redesign.
- Kiểm tra test evidence và phạm vi môi trường. Nếu Codex không truy cập SQL/Browser, ghi NOT RUN và dùng evidence có nguồn của Antigravity; không tắt sandbox hoặc tự ghi DB thật.
- Không sửa source. Ghi docs/reviews/teacher-v2/ROUND1_CODEX_REVIEW.md: reviewed SHA, base, verdict APPROVED / APPROVED WITH CONDITIONS / CHANGES REQUIRED; mỗi finding severity, path:line, reproducer, risk, minimal fix, acceptance test; test nào trực tiếp chạy/được cung cấp/chưa chạy.
- Commit/push chỉ báo cáo review, nếu được phép đồng bộ an toàn. Nếu có P0/P1, Antigravity sửa đúng finding và chạy test liên quan, cập nhật report; Codex chỉ re-review delta để đóng finding trong R1. Không sang A2 trước khi R1 không còn blocker.

## 4. Đợt 2 — A2: T06–T08 gộp — Bài tập, kiểm tra và chấm điểm (Codex Cloud + Antigravity QA)

Chỉ bắt đầu khi R1 đã đóng. Đọc checkpoint và report, không audit lại T00–T05 nếu chưa có regression. Xác minh HEAD sau R1. Codex Cloud làm việc trong cloud checkout của repo, không giả định có D:\TN, Windows, SQLEXPRESS hay StudyAIDb. Không truy cập production qua tunnel, không chuyển backup/PII/secret lên cloud. Antigravity và Codex Local dừng sửa source trong lúc Cloud thực hiện.

### A2.1 Codex Cloud — triển khai một chức năng thống nhất: Bài tập, kiểm tra và chấm điểm

Mục tiêu nghiệp vụ và UI: một khu vực làm việc chung để giáo viên tạo/giao bài tập hoặc bài kiểm tra, theo dõi nộp bài, chấm điểm và xem/công bố kết quả theo contract hiện có. Không triển khai ba chức năng độc lập T06/T07/T08. Có thể dùng tab/bước/chi tiết trong cùng workspace (ví dụ danh sách bài giao, bài nộp và kết quả), tận dụng component hiện tại; xác minh route/menu thực tế trước khi thiết kế. Không xóa API hoặc dữ liệu chỉ vì hợp nhất UI; giữ tương thích deep link/route cũ bằng redirect hoặc adapter phù hợp nếu cần, không làm hỏng bookmark hoặc liên kết Student.

- Đọc TeacherAssignmentsPage.tsx, TeacherGradingPage.tsx, TeacherQuestionBankPage.tsx và TeacherAssignments, TeacherQuestionBank, TeacherSubmissions, TeacherGrading, TeacherExamResults controller/service; chỉ audit ngân hàng câu hỏi trong vai trò nguồn chọn câu hỏi cho luồng chung, không redesign/audit Question Bank độc lập.
- Kiểm tra tạo/chỉnh bài, loại bài tập/bài kiểm tra được contract hỗ trợ, chọn câu hỏi đúng Toán 12, lớp/học viên nhận bài, thời hạn, giao bài, hiển thị cho learner và lưu snapshot. Không tự tạo loại bài/đề mới ngoài contract. Kiểm tra quyền câu hỏi riêng/hệ thống, published/eligible, đáp án đúng quyền, KaTeX; không tự publish 505 câu pending hoặc sửa trạng thái câu hỏi hiện có.
- Kiểm tra submission/attempt, bài nộp theo lớp/học viên, nộp trùng, deadline, chấm tự động/thủ công, range điểm, phản hồi, xác nhận/công bố và learner xem kết quả theo contract. Giữ snapshot đề/attempt và lịch sử; Teacher A không truy cập/chấm bài của Teacher B. Không tự thay đổi chính sách điểm, AI grading hoặc quyền phê duyệt.
- Hợp nhất trải nghiệm giao diện theo một navigation/workspace rõ ràng; không bắt buộc hợp nhất bảng DB, entity hoặc API nếu không cần. Dùng trạng thái và DTO thật; không mock. Kiểm tra loading/error/empty/validation, tab, dialog, table, responsive 375/768/1440 và console.
- Ghi finding chung theo ID T2-xx, không mở kế hoạch, report hoặc review riêng cho từng T06/T07/T08.

### A2.2 Codex Cloud — gate và bàn giao

Chạy FE typecheck/lint/build/test, targeted BE build/unit tests nếu môi trường có SDK và các test tương thích cloud; bổ sung regression tests cho workflow, route, permission và state. Có thể chạy Browser QA trên cloud với backend/test database cô lập nếu đủ môi trường; không dùng mock fallback để tuyên bố API/SQL end-to-end PASS. Nếu thiếu SQL Server/.NET/provider, ghi NOT RUN và lý do; không tắt guard, không thay SQL bằng provider khác rồi tuyên bố SQL PASS. Tập trung giao diện hoàn chỉnh và API contract thật, chỉ sửa BE có liên quan trực tiếp. Không áp dụng migration production; nếu cần migration, tạo code additive và ghi rõ cho Antigravity xác minh. Ghi ROUND2_CLOUD_HANDOFF.md trong docs/reviews/teacher-v2/: base/head, diff, routes, API contracts, tests thực tế, thiếu môi trường, hướng dẫn QA. Cập nhật TEACHER_V2_STATUS.md và bàn giao commit/PR theo mục 1. Dừng ghi source.

### A2.3 Antigravity Local — gate tích hợp trong phạm vi

Sau khi Cloud bàn giao và source được tích hợp an toàn vào branch đích, Antigravity kiểm tra diff, không redesign lại phần Cloud, chỉ sửa blocker thực tế; chạy một flow end-to-end trên DB cô lập: Teacher quản lý lớp/khóa hợp lệ (T02/T03) -> learner tham gia -> Teacher tạo/giao bài tập hoặc bài kiểm tra -> learner nộp -> Teacher chấm/xác nhận/công bố theo contract -> learner xem kết quả. Kiểm tra cả hai loại bài nếu đều được hỗ trợ. Kiểm tra authorization/IDOR, snapshot, deadline, rollback/concurrency nếu liên quan, không để lịch sử hoặc tài chính bị thay đổi ngoài mutation hợp lệ. Nếu approval/payment là prerequisite, sử dụng fixture cô lập theo contract, không giao dịch thật.
Chạy targeted BE unit/integration, FE lint/typecheck/build/tests theo script hiện có; Browser QA chỉ khu vực T06–T08 hợp nhất và regression interface T00–T05 bị ảnh hưởng. Không bắt buộc full audit/full regression toàn role hoặc test module ngoài phạm vi. Ghi rõ các test chưa chạy và lý do.
Tạo ROUND2_IMPLEMENTATION.md và cập nhật status. Commit/push, dừng ghi code, bàn giao R2. Không tự triển khai schema hoặc test ghi dữ liệu trên production.

## 5. Review R2 — Codex (đợt 2 + kết luận)

Codex Local fetch/read status, ROUND2_CLOUD_HANDOFF.md, ROUND2_IMPLEMENTATION.md, kết luận R1 và delta sau R1. Review một chức năng T06–T08 hợp nhất và interface bị ảnh hưởng từ T00–T05; không review lại toàn bộ đợt 1. Kiểm tra UI/route tương thích, authorization/IDOR, assignment/assessment/submission/grade state, lịch sử và snapshot, learner integration, bảo toàn tài chính và QA evidence. Không mở review riêng cho AI, analytics, support, lịch, hồ sơ hoặc T09 trở đi.
Ghi ROUND2_CODEX_REVIEW.md với format R1; mọi P0/P1 phải được Antigravity fix + targeted re-review trong R2. Ghi các P2 chưa xử lý có lý do. Không dùng SQL production, không tự sửa source.
Sau khi không còn blocking finding và evidence đầy đủ, verdict kỹ thuật APPROVED; nếu chưa đủ, CHANGES REQUIRED hoặc APPROVED WITH CONDITIONS với phạm vi chính xác. Không tuyên bố full PASS chỉ vì build thành công.

## 6. Checkpoint và tiết kiệm token

Dùng một file docs/reviews/teacher-v2/TEACHER_V2_STATUS.md xuyên suốt: round, step, baseline, current SHA, changed files, finding IDs open/closed, tests/evidence, database target, next action. Mỗi module xong cập nhật ngắn gọn. Sau compact/restart chỉ đọc master prompt phần đang làm + status + report của đợt hiện tại + file liên quan. Không lặp audit hoặc test PASS không bị ảnh hưởng; rerun test đúng dependency khi code đổi. Dừng phiên đúng checkpoint để người dùng mở agent khác.
Báo cáo từng đợt ngắn, có ma trận module/route, lỗi đã sửa, test thực tế (command, count, TRX hoặc browser artifact nếu có), dữ liệu trước/sau, commit, unresolved và quyết định. Không commit thông tin nhạy cảm hoặc ảnh chứa PII. Giữ các file local người dùng.

Final: Antigravity tạo TEACHER_V2_FINAL_ACCEPTANCE.md tổng hợp A1/R1/A2/R2, known gaps, build/test/browser evidence, commit review cuối, verdict TECHNICAL ACCEPTED (T00–T05 và T06–T08 hợp nhất) hoặc BLOCKED. Ghi rõ T09 trở đi và module ngoài phạm vi là NOT IN SCOPE, không tuyên bố toàn bộ Teacher đã nghiệm thu. Không merge main hoặc chuyển Student tự động. Nếu cần migration production, nêu riêng plan/test/backup và xin quyền triển khai theo AGENTS.md. Phạm vi đã cấp quyền là sửa và kiểm thử Teacher; không phải cho phép thay đổi dữ liệu thật tùy ý.

## 7. Lệnh khởi động từng phiên (copy vào agent)

**Antigravity A1:** Fetch origin, đọc docs/prompts/TEACHER_V2_MASTER_PROMPT.md từ origin/feature/content-manager-v3. Thực hiện duy nhất A1 — T00–T05 (mục 2) theo contract mục 0–1,6. Tự fix trong phạm vi, test, commit/push, checkpoint rồi dừng bàn giao R1.

**Codex R1:** Fetch origin, đọc master prompt, TEACHER_V2_STATUS.md và ROUND1_IMPLEMENTATION.md. Review độc lập đợt 1 theo mục 3, chỉ diff/contract/evidence liên quan. Ghi và push ROUND1_CODEX_REVIEW.md, không sửa source, không ghi SQL production. Nếu CHANGES REQUIRED, giao finding cụ thể cho Antigravity.

**Antigravity đóng R1:** Fetch origin, đọc checkpoint và ROUND1_CODEX_REVIEW.md. Nếu R1 còn blocker, chỉ sửa finding và bàn giao delta R1; khi R1 đóng thì dừng ghi source, không tự triển khai A2.

**Codex Cloud A2:** Chọn repo hthuyngan/STUDY_AI-, base feature/content-manager-v3 sau khi R1 đóng. Đọc master prompt, AGENTS.md, checkpoint và R1 verdict. Thực hiện duy nhất A2.1–A2.2: hợp nhất T06–T08, triển khai FE/API và BE tối thiểu khi cần, chạy checks khả dụng, tạo ROUND2_CLOUD_HANDOFF.md, bàn giao commit/PR base đúng branch. Không tự merge main, không truy cập DB thật hoặc làm lại A1.

**Antigravity A2-Local QA:** Sau khi Cloud ngừng ghi, đọc ROUND2_CLOUD_HANDOFF.md và tích hợp diff an toàn theo mục 1. Thực hiện A2.3 SQL/Browser QA trên DB cô lập; tự sửa lỗi thực tế trong phạm vi, không redesign lại. Commit/push ROUND2_IMPLEMENTATION.md và checkpoint, dừng bàn giao R2.

**Codex Local R2:** Fetch origin, đọc checkpoint, ROUND2_CLOUD_HANDOFF.md, ROUND2_IMPLEMENTATION.md và R1 verdict. Review đợt 2 theo mục 5; không audit lại đợt 1, chỉ interface/regression liên quan. Ghi và push ROUND2_CODEX_REVIEW.md, không sửa source. Antigravity đóng finding còn lại, Codex xác minh delta R2, Antigravity tổng hợp final theo mục 6.
