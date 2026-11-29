# Content Admin (`content`) — Backend Audit & Menu Proposal

**Phạm vi:** Audit tĩnh các controller/service/DTO trong `backend/src/StudyAI.Api/Features/Content/` tại baseline `594906d1`. Không sửa Backend/Database, không build/test.

## 1. Quyền truy cập (Authorization)
- `ContentAuthor` / `ContentStaff`: dùng cho phần lớn workspace, bài học, câu hỏi, đề kiểm tra, video, tài nguyên bài học (`content`, `admin`, một số endpoint cho `teacher`).
- `ContentAdminOnly`: dùng cho quản trị danh mục/chương trình (`grades`, `subjects`, `curricula`, `textbook-series`, `editions`, `reorder` video) và xuất bản/duyệt cấp cao.
- `Authorize(Roles = "content,admin")`: dùng cho `CurriculumImportController` (`/api/v1/content/import`).

## 2. Danh sách chức năng & API Contract thực tế

### A. Workspace & Học liệu (`ContentWorkspaceController` — `/api/v1/content/workspace`)
- **Dashboard**: `GET /dashboard` (`ContentStaff`)
- **Học liệu (Materials)**: `GET /materials`, `POST /materials`, `POST /materials/upload`, `GET /materials/{id}/download`, `PATCH /materials/{id}/status`
- **Nguồn tri thức AI (Knowledge Sources)**: `GET /knowledge-sources`, `POST /knowledge-sources`, `POST /knowledge-sources/{id}/sync`, `DELETE /knowledge-sources/{id}`, `POST /knowledge-sources/retrieve-test`
- **Báo lỗi nội dung (Error Reports)**: `GET /error-reports`, `POST /error-reports`, `PATCH /error-reports/{id}`

### B. Chương trình & Danh mục Toán 12 (`ContentCatalogController` — `/api/v1/content/catalog`, `ContentSubjectsController`, `ContentChaptersController`, `ContentTopicsController`)
- **Khối lớp / Môn học / Chương trình / Bộ sách / Phiên bản**:
  - `GET/POST/PUT/PATCH /grades`, `/subjects`, `/curricula`, `/textbook-series`, `/editions`
  - Vòng đời: `POST .../{id}/archive`, `POST .../{id}/reactivate`, `POST .../curricula/{id}/publish`, `POST .../editions/{id}/publish`
  - `GET /compatibility-mapping`
- **Cây chương trình**: Subjects, Chapters, Topics (CRUD + sắp xếp).

### C. Bài học, Thành phần bài học, Video & Tài nguyên
- **Bài học (`ContentLessonsController`)**: CRUD bài học, cập nhật trạng thái xuất bản.
- **Soạn thảo nội dung (`LessonCompositionController` — `/api/v1/content`)**:
  - `GET/PUT /lessons/{lessonId}/composition`
  - `GET /lessons/{lessonId}/revisions`, `POST /lessons/{lessonId}/revisions/{revisionId}/rollback`
  - Objectives / Knowledge Units / Skills theo `curriculumId`: `GET/POST /curricula/{curriculumId}/objectives|knowledge-units|skills` và `POST /curricula/{curriculumId}/{nodeType}/{nodeId}/publish`
- **Video (`ContentVideosController`)**: `POST /lessons/{lessonId}/videos`, `PATCH /videos/{videoId}`, `verify`, `reject`, `publish`, `unpublish`, `delete`, `reorder`, `preview-metadata`.
- **Tài nguyên (`LessonResourcesController`)**: `GET/POST /lessons/{lessonId}/resources`, `PATCH /resources/{resourceId}`, `reorder`, `archive`, `verify`, `reject`, `publish`, `unpublish`.

### D. Câu hỏi & Đề kiểm tra
- **Ngân hàng câu hỏi (`ContentQuestionsController`)**: CRUD câu hỏi, lọc theo chủ đề/độ khó/trạng thái, kiểm tra chất lượng (`QuestionQualityService`).
- **Đề kiểm tra (`ContentAssessmentsController` — `/api/v1/content/assessments`)**:
  - `GET`, `GET /{id}`, `POST`, `PUT /{id}`, `DELETE /{id}`, `PUT /{id}/status`
  - Gắn/cập nhật câu hỏi trong đề: `POST /{id}/questions`, `PUT /{id}/questions`

### E. Import, Kiểm duyệt & Xuất bản
- **Import chương trình/học liệu (`CurriculumImportController` — `/api/v1/content/import`, `ContentCurriculumImportController`)**:
  - `POST /preview` (parse + validate trước khi ghi)
  - `POST /confirm` (xác nhận ghi vào DB)
- **Kiểm duyệt & Quản trị (`ContentReviewController`, `ContentGovernanceController`)**: duyệt, từ chối, xuất bản, theo dõi trạng thái học liệu.

## 3. Giới hạn Backend & Điểm cần lưu ý
1. **Phân quyền chi tiết**: Một số thao tác danh mục (`ContentAdminOnly`) tách biệt với tác giả (`ContentAuthor`); FE cần kiểm tra quyền/ẩn nút phù hợp nếu tài khoản chỉ có `ContentAuthor`.
2. **Import 2 bước**: Bắt buộc đi qua `preview` -> `confirm`, không import trực tiếp 1 bước.
3. **Knowledge Sources (`retrieve-test`)**: Phụ thuộc cấu hình AI/Vector store hiện có; nếu chưa cấu hình hoặc dữ liệu rỗng cần hiển thị trạng thái rõ ràng, không mock kết quả.
4. **Hỗ trợ**: Tái sử dụng `SupportRequestForm.tsx` (`POST /api/v1/support/tickets`) đã chuẩn bị sẵn.

## 4. Đề xuất Menu Role Quản trị nội dung (`content`)
1. **Tổng quan** (`/content` — Dashboard workspace, báo lỗi cần xử lý)
2. **Chương trình Toán 12** (`?view=curriculum` — Danh mục, Chương, Chủ đề, Phiên bản)
3. **Bài học & Học liệu** (`?view=lessons` — Danh sách bài học, Soạn thảo composition, Video, Tài nguyên)
4. **Ngân hàng câu hỏi** (`?view=questions` — Câu hỏi, kiểm tra chất lượng)
5. **Đề kiểm tra** (`?view=assessments` — Tạo/sửa đề, gắn câu hỏi, xuất bản)
6. **Import & Kiểm duyệt** (`?view=import-review` — Import preview/confirm, hàng đợi duyệt/xuất bản, báo lỗi nội dung)
7. **Nguồn tri thức AI** (`?view=knowledge` — Knowledge sources, sync, retrieve-test)
8. **Hỗ trợ** (`?view=support` — Gửi yêu cầu hỗ trợ tới Admin qua `SupportRequestForm.tsx`)
