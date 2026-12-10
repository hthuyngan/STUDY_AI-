# Schema audit

Read-only catalog review: bảng/cột, PK/FK/check constraints, indexes, migration history và kích thước file. Evidence: `sql_readonly_evidence.txt`. DB có 33 migration-history records khớp 33 migration source. FK/check constraints trả về đều enabled và trusted; không có vi phạm từ `DBCC CHECKCONSTRAINTS`.

Không xác nhận schema drift toàn diện so với model snapshot, không đánh giá index workload/usage, không chạy `DBCC CHECKDB`. Row counts trong catalog là ước lượng. `readonly_audit.sql` có thể chạy lại trên DB được chỉ định; nó dùng SELECT và `DBCC CHECKCONSTRAINTS` בלבד.
