# Course enrollment — điều tra ban đầu

Trạng thái: chưa kết luận toàn bộ nguyên nhân; chỉ truy vấn đọc StudyAIDb trên .\SQLEXPRESS01.

- Năm khóa GV01–GV05 là các bản ghi SQL trạng thái approved, giá 0; báo cáo UAT và kế hoạch nhập dữ liệu demo trong docs/reviews/user-acceptance xác nhận nguồn dữ liệu UAT. Không có bằng chứng chúng là frontend fallback.
- Năm khóa trong ảnh của giáo viên có trạng thái completed, không có ReviewedAt/ReviewedBy, không có enrollment; PublishedAt và UpdatedAt cách nhau từ dưới một đến vài giây. Student API chỉ trả approved, vì vậy chúng không hiện trong danh sách. Điều này không chứng minh ai đã gọi hoàn thành hay trạng thái cần khôi phục.
- Ôn tập đạo hàm có ClassroomId NULL; T12-DH01 tồn tại và active nhưng không liên kết. Bốn khóa còn lại có ClassroomId khác NULL.
- Tổng 15 gồm approved 5, completed 5, draft 2, pending 2, rejected 1. Ba chỉ số duyệt không bao gồm các trạng thái còn lại.
- Source cho phép giáo viên tự publish thành approved mà không có reviewer; CompleteCourseAsync chuyển approved sang completed. Không tìm thấy bằng chứng Admin approve chuyển trực tiếp sang completed. Cần kiểm tra lịch sử và tái hiện trước khi quyết định xử lý dữ liệu chính.
- Không sửa dữ liệu StudyAIDb. Không đề xuất cập nhật hàng loạt hoặc script sửa dữ liệu khi chưa xác định được ý định và lịch sử.
