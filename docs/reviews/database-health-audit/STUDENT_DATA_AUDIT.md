# Student data audit

Chỉ dùng tổng hợp theo role/trạng thái; không xuất tên, email, ID hay thông tin học tập cá nhân. Không có duplicate normalized email trong phạm vi query. Teacher profile table rỗng; kiểm tra mismatch role/profile trả 0. Classroom teacher role mismatch, duplicate memberships, assignment teacher mismatch, và submission score ngoài miền đều 0.

21 finalized assessment attempts có `ScoreRaw > ScoreMax`; đây là điểm cần xử lý ở cấp nghiệp vụ, không sửa lịch sử tự động. 9 completed attempts thiếu `CompletedAt` cần xác minh quy tắc ghi nhận trước khi xác định lỗi. Student vs AI access divergence chưa tái hiện được: hai luồng source dùng predicate khác nhau (xem AI_CONTEXT_DATA_AUDIT).
