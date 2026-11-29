# AI Tutor — Content Manager Master Plan

## 0. Phạm vi và nguyên tắc

Đây là thiết kế và kế hoạch bàn giao cho module quản trị nội dung tại `/content`. Codex chỉ lập kế hoạch; Antigravity triển khai sau khi thiết kế được duyệt. Không thay đổi Backend, Database hoặc các module Admin/Authentication hiện có.

- Phạm vi dữ liệu vẫn là nội dung Toán lớp 12, nhưng không hiển thị chữ “Toán 12” trong menu, sidebar, branding, footer hoặc tiêu đề dùng chung.
- Giữ phong cách Admin đã duyệt: Sage Green `#52634B`, ivory `#F4F5F0`, Be Vietnam Pro, Lucide React và CSS thuần.
- Bề mặt phẳng, viền nhẹ, phân cấp rõ; không gradient, glassmorphism, emoji, icon ảnh, dark mode hoặc phong cách “AI”.
- API thật, DTO thật, runtime validation; không dữ liệu giả hay fallback trình bày như dữ liệu thật.
- Chỉ gọi API của trang đang active. Mọi trang phải có loading, empty, error, success và permission/configuration-dependent state.

## 1. Sitemap tổng thể

```text
/content
├── overview                         Tổng quan
├── curriculum                       Chương trình học
├── lessons                          Bài học & Học liệu
├── questions                        Ngân hàng câu hỏi
├── assessments                      Đề kiểm tra
├── import-review                    Import & Kiểm duyệt
│   ├── import                       Nhập dữ liệu
│   ├── review                       Kiểm duyệt & Xuất bản
│   └── errors                       Báo lỗi nội dung
├── knowledge-sources                Nguồn tri thức AI
└── support                          Hỗ trợ
```

Sidebar dùng nhãn trung tính ở trên, trạng thái active rõ ràng, breadcrumb cho màn hình sâu và không gắn tên môn/lớp vào thương hiệu chung.

## 2. Quy chuẩn layout dùng chung

Khung desktop gồm sidebar cố định, top bar có breadcrumb, tiêu đề trang, phạm vi dữ liệu hiện tại và hành động chính. Nội dung nằm trong vùng tối đa khoảng 1440px với grid 12 cột; mobile chuyển sidebar thành drawer và các panel thành một cột. Bảng có cột ưu tiên, scroll ngang có chủ đích và bộ lọc có thể thu gọn.

Các trạng thái chuẩn:

- Loading: skeleton đúng hình dạng vùng nội dung, không làm thay đổi layout.
- Empty: mô tả ngắn, nguyên nhân và CTA hợp lệ; không tạo bản ghi ngầm.
- Error: thông báo rõ, mã lỗi nếu có, thử lại; không che giấu lỗi quyền hoặc cấu hình.
- Success: toast ngắn và cập nhật lại vùng dữ liệu liên quan.
- Permission: ẩn hoặc disable hành động theo quyền, kèm lý do khi cần.

## 3. Thiết kế 8 trang

### 3.1 Tổng quan (`/content/overview`)

**Wireframe**

```text
[Tiêu đề Tổng quan] [Phạm vi]                         [Làm mới]
[KPI học liệu] [Bài học nháp] [Câu hỏi cần xử lý] [Lỗi nội dung]
┌──────────────────────────┐ ┌───────────────────────────────┐
│ Tiến độ theo chương      │ │ Hàng đợi cần xử lý            │
│ thanh + trạng thái        │ │ lỗi / review / import          │
└──────────────────────────┘ └───────────────────────────────┘
┌─────────────────────────────────────────────────────────────┐
│ Hoạt động gần đây: revision, publication, import, report    │
└─────────────────────────────────────────────────────────────┘
```

**Chức năng và API mapping**

- Hiển thị thống kê học liệu, trạng thái bài học/câu hỏi, hàng đợi kiểm duyệt và báo lỗi từ workspace dashboard.
- API: dashboard workspace endpoint theo `ContentAuthor`/`ContentStaff`; hoạt động gần đây dùng dữ liệu dashboard hoặc endpoint activity nếu Backend cung cấp, không tự tổng hợp giả.
- Hành động đi tới đúng trang active; chỉ gọi lại dashboard khi người dùng làm mới.

### 3.2 Chương trình học (`/content/curriculum`)

**Wireframe**

```text
[Chương trình học] [Chọn cấp/chủ đề dữ liệu] [Thêm] [Sắp xếp]
┌──────────────────────┐ ┌─────────────────────────────────────┐
│ Cây chương trình     │ │ Chi tiết node                        │
│ Khối > môn > bộ sách│ │ metadata, phiên bản, trạng thái     │
│ > chương > chủ đề   │ │ [Sửa] [Lưu trữ] [Thứ tự]             │
└──────────────────────┘ └─────────────────────────────────────┘
```

- CRUD grades, subjects, curricula, textbook series/editions; lifecycle, compatibility mapping; subject/chapter/topic CRUD và ordering.
- API catalog tương ứng với DTO thực tế; quyền quản trị catalog và ordering thuộc `ContentAdminOnly`.
- Chọn node mới tải chi tiết node; không tải toàn bộ cây và chi tiết cùng lúc nếu không cần.

### 3.3 Bài học & Học liệu (`/content/lessons`)

**Wireframe**

```text
[Bài học & Học liệu] [Chương trình] [Trạng thái] [Tìm kiếm] [Tạo bài học]
┌───────────────────────────────┐ ┌──────────────────────────────┐
│ Danh sách bài học              │ │ Inspector / học liệu            │
│ tên, chủ đề, status, updated   │ │ metadata, video, resources     │
│                                │ │ revision history                │
└───────────────────────────────┘ └──────────────────────────────┘
```

- Lessons CRUD/status, objectives, knowledge units, skills; composition GET/PUT; revisions/rollback.
- Video/resource create/update, metadata preview, verify/reject, publish/unpublish, reorder/archive.
- Workspace materials upload/download/status theo quyền `ContentAuthor`/`ContentStaff`.
- Editor mở theo route con để chỉ gọi lesson, composition và resource API cần thiết.

**Wireframe trình soạn bài**

```text
[Quay lại] [Tên bài học] [Nháp] [Lưu] [Xem trước] [Gửi duyệt]
┌───────────────┐ ┌────────────────────────────────────┐ ┌────────────┐
│ Outline block │ │ Canvas composition                  │ │ Properties │
│ kéo/thả       │ │ text / media / activity / formula │ │ block data │
│                │ │ block actions                       │ │ objectives │
└───────────────┘ └────────────────────────────────────┘ └────────────┘
[Revision history / comment / rollback]
```

Autosave chỉ dùng khi API hỗ trợ rõ ràng; nếu không, dùng Save có trạng thái dirty. Rollback luôn yêu cầu xác nhận và dùng revision API.

### 3.4 Ngân hàng câu hỏi (`/content/questions`)

**Wireframe**

```text
[Ngân hàng câu hỏi] [Tạo câu hỏi] [Import]
[Chủ đề] [Độ khó] [Trạng thái] [Quality] [Tìm kiếm]
┌─────────────────────────────────────────────────────────────┐
│ bảng: mã | preview | loại | topic | difficulty | status     │
└─────────────────────────────────────────────────────────────┘
```

- CRUD và filter theo topic, difficulty, status; đáp án, lời giải, quality checks qua `QuestionQualityService`.
- Preview công thức toán phải dùng renderer hiện có và dữ liệu thật; lỗi render hiển thị inline.

**Wireframe question editor**

```text
[Câu hỏi] [Lưu nháp] [Kiểm tra chất lượng] [Xem trước] [Gửi duyệt]
┌─────────────────────────────┐ ┌────────────────────────────┐
│ Nội dung rich text/formula  │ │ Preview người học            │
│ loại câu hỏi + đáp án       │ │ đáp án + lời giải            │
│ lời giải + metadata         │ │ cảnh báo quality              │
└─────────────────────────────┘ └────────────────────────────┘
```

### 3.5 Đề kiểm tra (`/content/assessments`)

**Wireframe**

```text
[Đề kiểm tra] [Tạo đề] [Bộ lọc trạng thái/chủ đề]
┌─────────────────────────────────────────────────────────────┐
│ tên | số câu | thời lượng | trạng thái | người cập nhật     │
└─────────────────────────────────────────────────────────────┘
```

**Wireframe tạo đề**

```text
[Tên đề] [Thời lượng] [Lưu nháp] [Xem trước] [Xuất bản]
┌──────────────────┐ ┌────────────────────────────┐ ┌────────────┐
│ Bộ lọc câu hỏi   │ │ Câu hỏi đã chọn            │ │ Cấu hình    │
│ topic/difficulty │ │ kéo thả sắp xếp, loại bỏ   │ │ quy tắc     │
└──────────────────┘ └────────────────────────────┘ └────────────┘
```

- List/detail/create/update/delete/status và question-set operations theo Assessment DTO/API.
- Chỉ cho xuất bản khi validation Backend trả về hợp lệ; không suy diễn quy tắc chấm điểm ở FE.

### 3.6 Import & Kiểm duyệt (`/content/import-review`)

Ba tab giữ cùng ngữ cảnh và không tải dữ liệu tab khác khi chưa active.

**Tab Nhập dữ liệu**

```text
[Chọn tệp / nguồn] [Mapping] [Preview]
┌─────────────────────────────────────────────────────────────┐
│ preview rows, validation warnings, conflict summary          │
└─────────────────────────────────────────────────────────────┘
[Hủy] [Xác nhận import]
```

Luồng bắt buộc: upload/chọn dữ liệu → `POST /api/v1/content/import/preview` → hiển thị preview và cảnh báo → người dùng xác nhận → `POST /api/v1/content/import/confirm`. Không confirm nếu chưa có preview hợp lệ.

**Tab Kiểm duyệt & Xuất bản**

```text
[Bộ lọc] [Hàng đợi]
┌─────────────────────────────────────────────────────────────┐
│ item | người gửi | thay đổi | cảnh báo | trạng thái          │
└─────────────────────────────────────────────────────────────┘
[Mở review] [Từ chối] [Xuất bản]
```

Quyền `ContentAdminOnly` áp dụng cho review/publication cấp cao; import controller yêu cầu `content,admin`.

**Tab Báo lỗi nội dung**

```text
[Trạng thái] [Loại lỗi] [Mức độ]
┌─────────────────────────────────────────────────────────────┐
│ lỗi | item liên quan | người báo | trạng thái | cập nhật     │
└─────────────────────────────────────────────────────────────┘
```

Dùng workspace error reports API; liên kết về lesson/question/resource tương ứng.

### 3.7 Nguồn tri thức AI (`/content/knowledge-sources`)

**Wireframe**

```text
[Nguồn tri thức AI] [Thêm nguồn] [Đồng bộ]
┌─────────────────────────────────────────────────────────────┐
│ nguồn | loại | trạng thái sync | lần đồng bộ | hành động     │
└─────────────────────────────────────────────────────────────┘
┌──────────────────────────────┐ ┌────────────────────────────┐
│ Chi tiết / metadata           │ │ Kiểm tra truy xuất          │
│ [Sync] [Xóa]                  │ │ query → kết quả thật        │
└──────────────────────────────┘ └────────────────────────────┘
```

- Workspace APIs: knowledge sources, sync, delete, retrieval test.
- Retrieval phụ thuộc AI/vector configuration. Nếu chưa cấu hình, hiển thị configuration state; tuyệt đối không mock kết quả.

### 3.8 Hỗ trợ (`/content/support`)

**Wireframe**

```text
[Hỗ trợ]
┌─────────────────────────────────────────────────────────────┐
│ SupportRequestForm.tsx                                      │
│ loại yêu cầu | mô tả | liên kết item | đính kèm | gửi       │
└─────────────────────────────────────────────────────────────┘
```

Tái sử dụng `SupportRequestForm.tsx`, gửi `POST /api/v1/support/tickets`, hiển thị success/error và không lộ dữ liệu học sinh hoặc secret.

## 4. AuthGate, RBAC và module boundary

Mở rộng AuthGate để nhận role content tại `/content`, giữ nguyên cơ chế Authentication, Admin và RBAC. Content module có route/layout, navigation, query layer và components riêng; chỉ dùng shared primitives đã được duyệt. Guard theo quyền Backend:

- `ContentAuthor`/`ContentStaff`: workspace, lesson, question, assessment, video và resource operations theo endpoint.
- `ContentAdminOnly`: catalog administration/order và thao tác review/publication cấp cao.
- Import: kiểm tra quyền `content,admin` trước khi cho mở luồng import.

Frontend không thay thế authorization Backend; trạng thái 403 phải được trình bày có hướng dẫn phù hợp.

## 5. API, DTO và runtime validation

Tất cả API mapping phải bám controller/DTO thực tế trong `CONTENT_AUDIT.md`. Mỗi query/mutation khai báo input/output schema runtime, chuẩn hóa lỗi và giữ response envelope nhất quán. Các nhóm endpoint:

| Nhóm | Phạm vi |
|---|---|
| Workspace | dashboard, materials upload/download/status, knowledge sources/sync/delete/retrieval, error reports |
| Catalog | grades, subjects, curricula, textbook series/editions, compatibility, chapter/topic CRUD và ordering |
| Lessons | lesson CRUD/status, composition, revisions/rollback, objectives, knowledge units, skills |
| Media | video/resource CRUD, verify/reject, publish/unpublish, reorder/archive, metadata preview |
| Questions | CRUD, filters, answer/solution, quality checks |
| Assessments | list/detail/create/update/delete/status, question-set operations |
| Import | `/api/v1/content/import/preview`, rồi `/confirm` |
| Support | `POST /api/v1/support/tickets` |

Không gọi API không cần cho route hiện tại; hủy request khi rời trang; invalidate đúng query sau mutation.

## 6. Component map và coding style

```text
content/
├── layout/ContentShell, ContentSidebar, ContentBreadcrumbs
├── shared/ContentPageHeader, FilterBar, DataTable, StatusBadge,
│          EmptyState, ErrorState, PermissionState, ConfirmDialog
├── curriculum/CurriculumTree, CatalogInspector, OrderingControls
├── lessons/LessonList, LessonEditor, CompositionCanvas, ResourceInspector,
│          RevisionPanel
├── questions/QuestionTable, QuestionEditor, FormulaPreview, QualityPanel
├── assessments/AssessmentTable, AssessmentBuilder, QuestionPicker
├── import-review/ImportPreview, ReviewQueue, ErrorReportTable
├── knowledge/SourceTable, SyncStatus, RetrievalTester
└── support/SupportRequestForm (reuse)
```

Giữ TypeScript strict, tên biến và component theo domain, CSS module/plain stylesheet theo quy ước hiện có, không inline style rải rác, không copy logic giữa page. Dùng Lucide cho icon có nhãn accessible; nút phải có focus/keyboard state; bảng và editor phải dùng semantic labels. Mobile ưu tiên hành động chính, sticky toolbar chỉ khi không che nội dung.

## 7. Luồng nghiệp vụ chính

1. **Soạn và xuất bản bài học:** tạo nháp → cập nhật composition/metadata → lưu → xem trước → gửi duyệt → review → publish; revision cho phép xem và rollback theo quyền.
2. **Quản lý câu hỏi:** tạo nội dung/đáp án/lời giải → quality check → sửa cảnh báo → gửi duyệt → dùng trong assessment.
3. **Tạo đề:** tạo đề → lọc/chọn câu hỏi → sắp xếp → lưu → xem trước → validation Backend → xuất bản.
4. **Import:** preview bắt buộc → xử lý warning/conflict → confirm → theo dõi trạng thái và xử lý error report.
5. **Nguồn tri thức:** tạo nguồn → sync → theo dõi trạng thái → retrieval test khi cấu hình cho phép → xóa theo quyền.
6. **Hỗ trợ:** gửi ticket gắn item liên quan → nhận success/error; không tự tạo dữ liệu nghiệp vụ ngoài API.

## 8. Kế hoạch bàn giao Antigravity

### Nhóm A — nền tảng và AuthGate

Tạo route `/content`, ContentShell/sidebar, AuthGate role content, permission states, shared tokens và responsive primitives. Xác nhận không ảnh hưởng Admin/Authentication/RBAC hiện có.

### Nhóm B — catalog và workspace

Triển khai Overview, Curriculum, shared data table/tree, dashboard/catalog/workspace API mapping và lifecycle/ordering theo quyền.

### Nhóm C — lessons và media

Triển khai Lesson list, composition editor, objectives/knowledge/skills, resources/videos, preview, revisions/rollback và trạng thái upload.

### Nhóm D — questions và assessments

Triển khai Question Bank, formula preview, quality checks, Assessment Builder, question-set operations và validation từ DTO.

### Nhóm E — import, review, knowledge và support

Triển khai ba tab Import & Review với preview → confirm, queue/error reports, knowledge sources/retrieval configuration states và SupportRequestForm.

### Nhóm F — kiểm tra bàn giao

Đối chiếu từng endpoint/DTO/quyền, kiểm tra responsive và keyboard accessibility, xác nhận loading/empty/error/success/403/configuration states. Chỉ chạy kiểm thử chức năng bị ảnh hưởng trên DB cô lập được phép; tuyệt đối không đụng `StudyAIDb`.

## 9. Tiêu chí duyệt thiết kế

- Đủ 8 trang và ba tab import/review/error.
- Wireframe editor bài học, editor câu hỏi và tạo đề đã được duyệt.
- Không có nhãn branding hard-code tên môn/lớp.
- API/DTO/quyền bám audit; không phát minh nghiệp vụ.
- Có phương án AuthGate role content, active-page fetching và mọi trạng thái UI.
- Antigravity nhận được nhóm triển khai theo thứ tự và có điểm kiểm tra bàn giao.
