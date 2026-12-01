# Teacher Backend Gaps (`NEED_BACKEND`)

Tài liệu ghi nhận các khoảng trống Backend phát hiện khi đối chiếu `TEACHER_MASTER_PLAN.md` với các Controller/Service thực tế tại baseline `ac90d6fe`. Không tự ý sửa Backend/Database khi chưa được duyệt.

## 1. CRUD Lịch giảng dạy (`TeacherWorkspaceController`)
- **Hiện trạng**: Chỉ có `GET /api/v1/teacher/workspace/schedule`.
- **Thiếu**:
  - `POST /api/v1/teacher/workspace/schedule` (tạo buổi học, kiểm tra xung đột giờ dạy)
  - `PUT /api/v1/teacher/workspace/schedule/{id}` (cập nhật lịch)
  - `DELETE /api/v1/teacher/workspace/schedule/{id}` (huỷ lịch)
  - Đồng bộ sự kiện sang role Học sinh.

## 2. Đăng ký lớp có thu phí & Giới hạn 1 lớp mỗi học sinh
- **Hiện trạng**: `TeacherStudentsController` có `POST /api/v1/classrooms/{id}/students` và `POST /api/v1/classrooms/{id}/transfer-student` nhưng chưa gắn luồng thanh toán học phí lớp độc lập với subscription hệ thống, và chưa có ràng buộc 1 học sinh chỉ tham gia 1 lớp tại 1 thời điểm.
- **Đề xuất**:
  - Bổ sung bảng/cột học phí lớp (`ClassroomTuitionFee`) và trạng thái thanh toán (`ClassroomEnrollmentPayment`).
  - Ràng buộc domain/DB: học sinh chỉ được `active` trong tối đa 1 lớp tại 1 thời điểm; FE đã ẩn nút thêm thủ công và chuyển lớp theo đúng Master Plan.
