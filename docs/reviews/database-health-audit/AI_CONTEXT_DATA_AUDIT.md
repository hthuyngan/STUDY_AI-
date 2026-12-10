# AI context và phân quyền

DB checks: không có conversation ownership orphan; JSON context hợp lệ; knowledge chunks trong phạm vi kiểm tra có source hợp lệ. Không gọi provider AI, không đọc secret/config, không đánh giá câu trả lời model.

Code review giới hạn: `StudentCurriculumService.IsLessonVisibleToLearner` kiểm tra lesson/chapter/edition/curriculum published và archive status. `AiTutorService` còn kiểm tra supported grade/subject khi learner gửi lesson context. Đây là predicate khác nhau, có thể gây lệch quyền trên dữ liệu ngoài product scope; chưa kết luận là bug tái hiện được. Có curriculum Toán 12 hợp lệ trong DB, nhưng chưa chạy tích hợp/HTTP request vì không dùng test trên DB này. Cần kiểm tra trên DB cô lập. Không sửa source.
