# Teacher (`teacher`) — Backend Audit & Menu Proposal

**Phạm vi:** Audit tĩnh các controller/service/DTO trong `backend/src/StudyAI.Api/Features/Teacher/` tại baseline `844865a3`. Không sửa Backend/Database, không build/test.

## 1. Quyền truy cập (Authorization)
- Phần lớn endpoint dành cho giáo viên sử dụng `[Authorize(Roles = "teacher,admin")]`.
- Một số endpoint đọc chung (`GET /api/v1/classrooms`, `GET /api/v1/assignments`, `GET /api/v1/classrooms/{id}/students`) chỉ yêu cầu `[Authorize]`, nhưng các thao tác ghi (`POST`/`PUT`/`PATCH`/`DELETE`) đều siết `[Authorize(Roles = "teacher,admin")]`.
- Riêng `GET /api/v1/teacher/workspace/materials/{materialId}/download` cho phép `teacher,admin,learner`.
- Hỗ trợ: `POST /api/v1/support/tickets` (`SupportTicketsController`, tái sử dụng `SupportRequestForm.tsx`).

## 2. Danh sách chức năng & API Contract thực tế

### A. Dashboard & Phân tích lớp học (`TeacherAnalyticsController` — `/api/v1/teacher`)
- **Danh sách lớp của giáo viên**: `GET /api/v1/teacher/classrooms`
- **Phân tích lớp học**: `GET /api/v1/teacher/classrooms/{classroomId}/analytics`
- **Khuyến nghị sư phạm**: `GET /api/v1/teacher/classrooms/{classroomId}/recommendations`
- **Can thiệp (Interventions)**: `GET /api/v1/teacher/classrooms/{classroomId}/interventions`, `POST /api/v1/teacher/interventions`
- **Cảnh báo học tập (Alerts)**: `GET /api/v1/teacher/alerts`, `PUT /api/v1/teacher/alerts/{alertId}`, `POST /api/v1/teacher/alerts/resolve-all`
- **Chi tiết học lực học sinh**: `GET /api/v1/teacher/students/{studentId}/academic-detail`

### B. Quản lý lớp học & Học sinh (`TeacherClassroomsController`, `TeacherStudentsController`)
- **Lớp học (`/api/v1/classrooms`)**:
  - `GET /api/v1/classrooms`, `GET /api/v1/classrooms/{id}`
  - `POST /api/v1/classrooms`, `PUT /api/v1/classrooms/{id}`, `DELETE /api/v1/classrooms/{id}`
  - Hoạt động lớp: `GET /api/v1/classrooms/{id}/activities`, `POST /api/v1/classrooms/{id}/activities`
- **Học sinh trong lớp (`/api/v1/classrooms/{id}`)**:
  - `GET /api/v1/classrooms/{id}/students`
  - `POST /api/v1/classrooms/{id}/students`
  - `DELETE /api/v1/classrooms/{id}/students/{studentId}`
  - `POST /api/v1/classrooms/{id}/transfer-student`

### C. Bài tập, Đề kiểm tra & Chấm điểm (`TeacherAssignmentsController`, `TeacherSubmissionsController`, `TeacherGradingController`, `TeacherWorkspaceController`)
- **Bài tập**:
  - `GET /api/v1/assignments`, `GET /api/v1/assignments/{id}`, `PUT /api/v1/assignments/{id}`, `DELETE /api/v1/assignments/{id}`
  - Theo lớp: `GET /api/v1/classrooms/{id}/assignments`, `POST /api/v1/classrooms/{id}/assignments`
- **Bài nộp & Chấm điểm**:
  - `GET /api/v1/assignments/{id}/submissions`, `GET /api/v1/teacher/submissions`
  - `POST /api/v1/assignments/{id}/submissions/{submissionId}/grade`
  - `GET /api/v1/teacher/grades`
- **Đề kiểm tra & Học liệu lớp (`TeacherWorkspaceController` — `/api/v1/teacher/workspace`)**:
  - Đề kiểm tra: `GET /exams`, `POST /exams`, `PATCH /exams/{examId}/status`
  - Học liệu: `GET /materials`, `POST /materials`, `POST /materials/upload` (`multipart/form-data`), `GET /materials/{materialId}/download`, `DELETE /materials/{materialId}`
  - Thông báo & Lịch dạy: `GET/POST /announcements`, `GET /schedule`

### D. Trợ lý AI cho giáo viên (`TeacherWorkspaceController`)
- `POST /api/v1/teacher/workspace/ai-assistant` (`[Authorize(Roles = "teacher,admin")]`)

### E. Hỗ trợ (`SupportTicketsController`)
- `POST /api/v1/support/tickets` — tái sử dụng `SupportRequestForm.tsx`.

## 3. Giới hạn Backend & Lưu ý triển khai FE
1. **Không có endpoint `/api/v1/teacher/dashboard` riêng**: Trang Tổng quan giáo viên cần tổng hợp từ `GET /api/v1/teacher/classrooms`, `GET /api/v1/teacher/alerts`, `GET /api/v1/teacher/submissions` (hoặc `/api/v1/teacher/workspace/schedule`). Không tự bịa số liệu khi dữ liệu rỗng.
2. **Tái sử dụng component dùng chung**:
   - Dùng `MathEditor` và `MathRenderer` cho nội dung bài tập, đề kiểm tra, nhận xét chấm điểm có công thức toán.
   - Dùng `SupportRequestForm.tsx` cho trang Hỗ trợ.
3. **Upload học liệu**: `POST /api/v1/teacher/workspace/materials/upload` dùng `multipart/form-data` (`IFormFile`).
4. **AI Assistant**: Phụ thuộc cấu hình AI Provider hiện tại ở Backend; cần hiển thị trạng thái lỗi rõ ràng nếu AI chưa cấu hình, không mock kết quả.

## 4. Đề xuất Menu Role Giáo viên (`/teacher`)
1. **Tổng quan** (`/teacher/overview` — Lớp phụ trách, cảnh báo học tập, lịch dạy, bài nộp chờ chấm)
2. **Lớp học** (`/teacher/classrooms` — Danh sách lớp, tạo/sửa lớp, hoạt động lớp, thông báo)
3. **Học sinh** (`/teacher/students` — Danh sách học sinh theo lớp, thêm/xoá/chuyển lớp, chi tiết học lực)
4. **Bài tập & Đề kiểm tra** (`/teacher/assignments` — Giao bài tập, tạo đề kiểm tra, gắn câu hỏi/công thức)
5. **Chấm điểm & Kết quả** (`/teacher/grading` — Bài nộp, chấm điểm & nhận xét, bảng điểm)
6. **Phân tích & Can thiệp** (`/teacher/analytics` — Tiến độ lớp, khuyến nghị, cảnh báo, can thiệp)
7. **Trợ lý AI** (`/teacher/ai-assistant` — Hỗ trợ soạn bài/gợi ý giảng dạy qua `ai-assistant`)
8. **Hỗ trợ** (`/teacher/support` — Gửi yêu cầu hỗ trợ tới Admin qua `SupportRequestForm.tsx`)
