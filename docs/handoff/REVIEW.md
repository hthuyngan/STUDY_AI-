# Admin Frontend — Final Code Review

**Phạm vi:** diff `e23022b0fd3cf28541fc702cfa2a6309ae9c18cd..e7d29a1838b7fd4bd41b6ce09ea1fa5dd10c9219`, đối chiếu `CODING_STYLE.md`, `docs/handoff/ROLE_MASTER_PLAN.md` và contract/backend trực tiếp liên quan. Review tĩnh; không build/test/Playwright, không xác minh runtime. Không phát hiện bằng chứng P0.

## Findings đã xác nhận

### P1 — Role distribution đọc sai contract và nhãn luôn sai

- **Vị trí:** `frontend/src/api.ts:19`; `frontend/src/StatisticsManagement.tsx:198–205`.
- **Nguyên nhân:** FE định kiểu item là `{ role, count }` rồi render `r.role`. `backend/src/StudyAI.Api/Features/Admin/AdminDTOs.cs:154–166` định nghĩa `UserDistributionItemDto` gồm `Name`, `Key`, `Count`, `Percentage`, `Color`; JSON camelCase tương ứng `name/key/count/percentage/color`.
- **Ảnh hưởng:** `role` không có trong response nên nhãn và React key hiển thị `undefined`; metadata tỷ lệ/màu của contract bị bỏ qua. Đây là sai dữ liệu đang có thể suy ra từ mã, không phải rủi ro giả định.
- **Sửa:** khai báo đúng DTO FE (`name`, `key`, `count`, `percentage`, `color`), dùng `key` làm React key và `name` làm nhãn; xác thực runtime phần tử/giá trị trước khi render.

### P1 — Support chưa có phân công ticket và lọc theo assignee

- **Vị trí:** `frontend/src/SupportManagement.tsx:45–50, 66–79, 108–116, 144, 171–194`.
- **Nguyên nhân:** danh sách/filter state không có `assignedTo`; `handleSaveMeta` chỉ gửi `status/priority/category`, dù `frontend/src/api.ts:172–173` hỗ trợ `assignedToUserId`. Controller `backend/src/StudyAI.Api/Features/Support/AdminSupportController.cs:28–33` nhận bộ lọc `assignedTo`; DTO hỗ trợ thông tin assignee. Master Plan Support cũng yêu cầu thao tác/lọc theo người phụ trách.
- **Ảnh hưởng:** Admin không thể gán/đổi người phụ trách, cũng không thể lọc danh sách theo assignee từ màn hình này.
- **Sửa:** thêm selector assignee ở bộ lọc và chi tiết ticket; gửi `assignedToUserId` khi lưu, cho phép clear assignment theo contract; truyền `assignedTo` vào list query; reset trang và bao gồm trạng thái filter mới trong nút reset.

### P2 — Biểu đồ hoạt động biến số 0 thành số người dùng hoạt động

- **Vị trí:** `frontend/src/StatisticsManagement.tsx:59–65`.
- **Nguyên nhân:** tổng lesson/practice/assessment dùng `|| activeUsers`, nên tổng hoạt động hợp lệ bằng 0 bị thay bằng một chỉ số khác đơn vị.
- **Ảnh hưởng:** biểu đồ báo có hoạt động học tập khi các hoạt động đó đều bằng 0; sai ý nghĩa và làm sai lệch số liệu.
- **Sửa:** giữ nguyên tổng bằng 0; không dùng `activeUsers` làm fallback. Nếu cần hiển thị active users thì dùng chuỗi/biểu đồ và nhãn riêng.

### P2 — Retry trả lời support tạo idempotency key mới

- **Vị trí:** `frontend/src/SupportManagement.tsx:124–140`.
- **Nguyên nhân:** `clientMessageId` được tạo mới trong mỗi lần gọi submit. `backend/src/StudyAI.Api/Features/Support/SupportService.cs:384–393,437` xử lý khóa client message cho phản hồi admin; retry sau timeout/mất response vì thế không nhận diện cùng một thao tác.
- **Ảnh hưởng:** phản hồi có thể được lưu hai lần nếu server đã nhận lần đầu nhưng client không nhận được kết quả và người dùng gửi lại. Đây là khả năng theo luồng retry, không khẳng định đã xảy ra trong production.
- **Sửa:** giữ cùng ID cho cùng một nội dung/ticket qua retry; xóa ID sau xác nhận thành công hoặc khi nội dung thay đổi/ticket đổi. Không tạo ID mới chỉ vì request trước trả lỗi mạng.

### P2 — Hầu hết API mới không kiểm tra response lúc runtime

- **Vị trí:** `frontend/src/api.ts:149–182` (reports, AI, support, audit, settings, health; thêm mutation liên quan).
- **Nguyên nhân:** response được ép kiểu bằng `as`/`as Promise` thay vì kiểm tra cấu trúc. `getDashboard` và `getAnalytics` ở `:134–147` có kiểm tra một phần, nhưng các endpoint nêu trên không có kiểm tra tương đương. Riêng analytics chưa xác nhận `roleDistribution` item theo contract.
- **Ảnh hưởng:** payload sai/thiếu trường có thể lọt vào component dưới dạng hợp lệ về TypeScript rồi gây nhãn trống, số liệu sai hoặc runtime exception. Không có bằng chứng payload sai đã được server phát ra; finding là thiếu hàng rào validation.
- **Sửa:** thêm validator runtime tập trung theo response DTO cho các endpoint này, xác thực trường bắt buộc và kiểu/giới hạn số; báo `ApiError(502, ...)` với lỗi schema thay vì trả payload không hợp lệ. Kiểm tra cả response mutation trước khi UI báo thành công.

## Prompt tổng hợp cho Antigravity

```text
Sửa một lượt các lỗi Admin Frontend P1/P2 đã xác nhận trong docs/handoff/REVIEW.md, trên đúng phạm vi frontend và theo CODING_STYLE.md, ROLE_MASTER_PLAN.md cùng Design System hiện có. Bắt đầu bằng đọc các finding và symbol liên quan, không quét toàn repo. Sửa roleDistribution theo DTO name/key/count/percentage/color và thêm runtime validation; hoàn thiện Support gán/đổi/clear assignee và lọc assignedTo; bỏ fallback activeUsers khi tổng hoạt động bằng 0; giữ clientMessageId ổn định qua retry cho cùng ticket/nội dung; bổ sung runtime response validation cho API mới, đặc biệt response mutation trước khi báo thành công. Không sửa Backend/Database, không triển khai Subscription/Billing, không refactor ngoài phạm vi. Bảo toàn thay đổi người dùng. Không chạy build/test/Playwright theo giới hạn review ban đầu. Khi xong, báo file đã đổi và giới hạn xác minh; không tự mở thêm vòng review.
```
