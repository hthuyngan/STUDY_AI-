# PERF01 — Kế hoạch handoff Antigravity

**REPORT FIRST — AWAITING APPROVAL — DO NOT IMPLEMENT.** Chưa có đo đạc nên không thể sắp theo ảnh hưởng thực tế. Thứ tự dưới đây là trình tự khảo sát theo nguy cơ, phải thay bằng xếp hạng p95, workload và tác động người dùng sau baseline; không coi là phê duyệt triển khai.

## PERF-00 — Baseline và bao phủ

- Nguyên nhân/phạm vi: chưa có runtime, DB cô lập đại diện hoặc actual plans; chưa audit toàn bộ bốn role. File: không cần sửa source; nếu cần instrumentation thì lập đề xuất riêng. API: tất cả endpoint theo yêu cầu, ưu tiên danh sách trong `PERFORMANCE_BASELINE.md`.
- Phương án: xác minh `StudyAIDb_Clean_{GUID}`, guard/startup và dữ liệu đại diện; đo theo quy trình baseline; mở rộng audit bốn role; thu actual SQL, plans, IO/time, truy vết request, wait/pool và N+1. Không load DB chính.
- Contract: không đổi. Regression: phép đo nhiễu cache và ảnh hưởng môi trường; cô lập. Test: 30 mẫu sau warm-up, concurrency 1/5/10/20, đối chiếu số dòng/quyền. Mục tiêu: thu baseline đầy đủ, không tự gắn PASS. Nghiệm thu: reproducible, không secret, có p50/p95/max và phân rã hợp lệ. Rollback: dừng instance test và bỏ artifact đo theo quy trình an toàn; không đụng DB chính.

## PERF-01 — Summary danh sách assessments

- Nguyên nhân: full graph, collection và không phân trang F01. File: `Features/Content/ContentAssessmentsService.cs`, controller/DTO và `frontend/src/content/ContentAssessmentsPage.tsx`. API: GET `/api/v1/content/assessments`.
- Sửa: SQL projection đúng trường summary, count theo ưu tiên AssessmentQuestions rồi legacy non-deleted; EXISTS usage; phân trang SQL và sort ổn định. Chỉ chọn dữ liệu cần cho subject/chapter và semantics fallback. Contract: thêm pagination/response envelope có thể breaking; version/adapter và cập nhật UI, không âm thầm cắt kết quả.
- Regression: counts, IsUsed, archived/deleted, lọc, scope và quyền. Test: cả hai kiểu câu hỏi, empty, deleted, usage, search/filter, ranh giới trang và compatibility. Mục tiêu warm p95 <300ms đề xuất; so baseline/bytes/reads. Nghiệm thu: kết quả tương đương và kế hoạch đo PERF-00 đạt; rollback: revert theo commit riêng và phục hồi contract cũ.

## PERF-02 — Assignment list theo role

- Nguyên nhân: full Students/Submissions, no pagination, nguy cơ nhân dòng F02. File: `Features/Teacher/TeacherAssignmentsService.cs`, controller/DTO, `frontend/src/teacher/TeacherAssignmentsPage.tsx`, `frontend/src/student/studentApi.ts` và consumer. API: GET `/api/v1/assignments`.
- Sửa: projection tên lớp/teacher, count theo status tại SQL, chỉ lấy my submission của user tương ứng; server pagination, filter/sort SQL. Contract: paged envelope hoặc endpoint versioned; cập nhật consumer đồng thời.
- Regression: rò submission người khác, teacher/admin scope, draft, counts, linked exams và xử lý null. Test role/authorization, status, lớp có nhiều students/submissions và paging. Mục tiêu warm p95 <300ms; nghiệm thu parity quyền/DTO, SQL plan không nhân collection, đo reads/bytes và p95. Rollback revert theo commit, trả contract trước.

## PERF-03 — Question statistics và list

- Nguyên nhân: F04 materialize toàn bộ trước aggregate; content list tracking và DTO lớn. File: `Features/Content/ContentQuestionsService.cs`, `Features/Student/StudentCurriculumService.cs`, controller/DTO và consumer liên quan. API: question-bank/statistics, content questions/statistics và hai list.
- Sửa: aggregate SQL theo status/type/difficulty; giữ chính xác normalization và `ResolveSubjectName` kể cả fallback; tránh tracking cho read; đánh giá summary/detail projection theo UI và phân quyền. Kiểm tra search với actual plan trước khi chọn giải pháp/index.
- Contract: giữ response statistics; thay list fields chỉ qua version/đồng bộ consumer. Regression: deleted/status, tên môn, tính chính xác dữ liệu và lộ đáp án; test dữ liệu lẫn legacy, unicode, search, pagination và role. Mục tiêu warm p95 statistics <500ms, list <300ms; nghiệm thu parity aggregate, ít bytes/reads và baseline cải thiện. Rollback revert commit/contract.

## PERF-04 — Teacher exams và assessment sources

- Nguyên nhân: F03 không phân trang, sources full graph và readiness lọc sau tải. File: `Features/Teacher/TeacherWorkspaceService.cs`, `AssessmentPublicationReadiness.cs`, controller/DTO, `frontend/src/teacher/TeacherAssignmentsPage.tsx`. API: `/api/v1/teacher/workspace/exams`, `/assessment-sources`.
- Sửa: projection + pagination exams; tách query và thiết kế readiness có chủ đích sau khi phân tích mọi điều kiện, tránh mất đề hợp lệ hoặc xuất bản đề lỗi. Contract: pagination có thể breaking; version/adapter UI. Regression: readiness, chapter/lesson, legacy question, quyền, sort. Test từng nhánh readiness, list và publish end-to-end trên DB cô lập. Mục tiêu warm p95 list <300ms; nghiệm thu parity và so p95/reads. Rollback revert commit.

## PERF-05 — Request fan-out và SQL tuning theo bằng chứng

- Nguyên nhân: bốn request khác nhau trên trang Teacher, chưa chứng minh trùng hoặc bottleneck index. File: `frontend/src/teacher/TeacherAssignmentsPage.tsx`, `frontend/src/main.tsx`, service/controller liên quan; API bốn endpoint ở F05.
- Sửa: trước hết network trace dev và production-like, phân biệt StrictMode, retry, dependency, filter, bootstrap, cache; chỉ giảm request thực sự thừa hoặc tải theo tab nếu dữ liệu hợp lệ. Index chỉ đề xuất sau actual workload/plan và cân bằng write cost; không cache tài chính/quyền sai lệch.
- Contract: dự kiến không đổi; nếu thay phải version. Regression: stale data, cập nhật khi chuyển tab, quyền, response lỗi. Test request count theo luồng, filter/mutation và role; so sánh p95 page-ready <1s. Nghiệm thu: trace chứng minh giảm request thừa, dữ liệu chính xác; rollback revert riêng frontend/index migration theo quy trình được phê duyệt.

Mọi kiểm thử tự động/ghi/load chỉ chạy DB cô lập theo guard. Không dùng NOLOCK, tăng timeout để che nguyên nhân, đổi isolation hoặc index production trong audit. Sau khi đo lại mới quyết định thứ tự và phạm vi triển khai.
