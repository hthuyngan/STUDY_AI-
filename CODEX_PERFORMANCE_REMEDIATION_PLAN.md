# PERF03 — Handoff sửa và nghiệm thu

Chưa phê duyệt triển khai. Thực hiện từng thay đổi theo single-writer; giữ DB Guard và thay đổi chưa commit.

1. **R03-01:** nối phân trang thực sự cho Teacher assignments/exams và consumer cần thiết; sửa filter/search server-side, giữ quyền và tương thích. Test >20 rows, tất cả trang/role, tạo-sửa-xóa và network trace.
2. **R03-02:** xử lý page vượt total sau xóa/mutation; test 21→20, 41→40 và concurrent delete.
3. **R03-03:** thêm tie-breaker unique cho paging assessments/assignments; test dữ liệu timestamp trùng, không lặp/mất.
4. **R03-05/R03-06:** xác nhận contract assessments với client cũ; test parity statistics SQL Server với collation/legacy/deleted/role, assessment counts và DTO projection, my submission và access isolation.
5. **R03-04:** cung cấp raw benchmark/script, response validity, workload có dữ liệu, same filters/roles/CPU/số items, P50/P95/max/bytes/query/reads; đo endpoint còn thiếu ở database cô lập. Không quy spike cho scheduling nếu chưa chứng minh.
6. **R03-07:** audit bốn role theo workload/plan, quyết định tối ưu có bằng chứng; kiểm tra split query consistency/readiness, queries và reads. Không thay điều kiện publish, không lazy loading.
7. Chạy unit từ build riêng an toàn không khóa backend; targeted + full integration DB cô lập, pending model changes, lint/typecheck/build/Vitest và browser QA bốn role. Xác minh hai lỗi integration tại baseline bằng chạy cùng điều kiện; không sửa assertion để che lỗi.

Nghiệm thu: test nghiệp vụ/quyền/parity xanh; consumer sử dụng paging, không mất dữ liệu; P95 list/detail <300ms, statistics <500ms theo protocol nhất quán, hoặc nêu rõ ngoại lệ chưa đạt; browser/network sạch và có bằng chứng. Rollback theo commit riêng, khôi phục contract khi cần; không dùng rollback database chính trong review.
