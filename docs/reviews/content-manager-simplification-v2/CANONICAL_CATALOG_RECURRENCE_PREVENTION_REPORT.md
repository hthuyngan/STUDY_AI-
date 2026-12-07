# CANONICAL CATALOG RECURRENCE PREVENTION REPORT

- **Root Cause:** Việc ẩn module quản lý Khối lớp/Môn học khỏi UI khiến các bản ghi nền (`grd_a04d096ae235479f`, `subj_a14560a4a42a47d`) bị `archived` trước đó không được kích hoạt lại, trong khi `StudentCurriculumService.IsChapterVisibleToLearner` vẫn kiểm tra `GradeLevel?.Status != "archived"` và `Subject?.Status != "archived"`.
- **Prevention:** Giữ nguyên kiểm tra `archived` ở Backend để bảo vệ dữ liệu; đảm bảo dữ liệu nền Toán 12 luôn ở trạng thái `active`.
