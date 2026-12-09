# G05 — Findings (baseline d07bacdc)

## G05-F01 — P1 — Testing mock có thể gửi credential thật và thoát loopback
**Evidence:** `backend/src/StudyAI.Api/Program.cs:188-195,672-686`; `Features/Ai/AiProviderManagement.cs:93,338,528,544`. Mock chỉ bật trong Testing, nhưng chỉ kiểm tra `IsLoopback`, không giới hạn HTTP/HTTPS hoặc kiểm tra credential; handler giữ headers/API key và mặc định `HttpClientHandler` cho phép redirect. Mock endpoint nhận key thực nếu cấu hình Testing dùng key đó; redirect có thể gửi request ra ngoài loopback (tùy header và redirect). Config sai hoặc không hợp lệ rơi về handler thường và có thể gọi provider thật. G04 dùng key giả, nhưng `g04_mock_services.json` chỉ lưu boolean `hasAuth`, không chứng minh mọi cấu hình Testing an toàn. Không có bằng chứng đã rò rỉ thực tế.
**Tái hiện:** Trong môi trường Testing/DB cô lập, cấu hình loopback mock trả 307/302 tới endpoint quan sát được; thử key đánh dấu giả, không dùng secret thật. Cũng thử MockBaseUrl không hợp lệ. Không thực hiện thử nghiệm mạng trong review này.
**Xử lý:** Testing fail closed khi mock cấu hình sai; chỉ HTTP/HTTPS loopback; tắt redirect; từ chối hoặc thay credential bằng giá trị test được xác thực; chặn mọi đường ra ngoài mock. Giữ routing production nguyên trạng.
**Đóng:** targeted tests chứng minh non-Testing không rewrite, các URI sai bị từ chối, redirect không được theo, key thật không thể đến mock và không có fallback ra provider.

## G05-F02 — P1 — Bằng chứng workflow có false positive
**Evidence:** `evidence/g04/g04_business_e2e.mjs:84-97,267-269,289-293`. A bỏ qua nếu nút không tồn tại và chỉ kiểm tra GET lesson thành công; không kiểm tra bookmark/progress sau reload. E biểu thức `confirmOrder.ok && buyRes.ok && ... || ...` PASS chỉ nhờ tên gói, kể cả confirm/purchase thất bại; không kiểm tra số dư/ledger. F chỉ kiểm tra số email tích lũy >=1, không gắn email với ticket hiện tại. D kiểm tra trạng thái và score qua API, không chứng minh Student thấy điểm qua UI. Những kết quả này không chứng minh lỗi nghiệp vụ thực tế, nhưng làm mất căn cứ nghiệm thu cross-role quan trọng.
**Tái hiện:** đọc điều kiện hoặc chạy trên DB cô lập với nút A vắng mặt / confirm E thất bại nhưng tên gói xuất hiện; F dùng sink có email cũ.
**Xử lý:** assert trạng thái trước/sau, bookmark/progress theo lesson và user sau reload; ngoặc điều kiện E, kiểm tra confirmation, purchase, delta balance và ledger; đối chiếu nội dung/ticket email hiện tại; mô tả D đúng là API. Chạy targeted hybrid và lưu log/JSON mới.
**Đóng:** assertion bắt buộc fail khi mỗi bước bị vô hiệu; bằng chứng mới gắn ID và giá trị trước/sau, trên DB cô lập.

## G05-F03 — P2 — Browser harness không fail khi có lỗi quan sát được
**Evidence:** `g04_browser_routes_responsive.mjs:33-59,298-299`. Mọi console 401 bị lọc; refresh 401 luôn được miễn, kể cả sau đăng nhập; exit không xét consoleErrors, failedRequests, 401/403/404. Route chỉ kiểm tra shell và text dài >20 (`:238-244`). Báo cáo 0 lỗi của lần chạy cụ thể vẫn tồn tại trong JSON, nhưng exit 0 không bảo đảm điều đó trong lần khác.
**Xử lý/đóng:** giới hạn miễn trừ theo thời điểm và endpoint, fail khi lỗi bất ngờ, kiểm tra nội dung đặc trưng mỗi route và lưu kết quả targeted.

## G05-F04 — P2 — Evidence EF và số lượng G03 không khớp báo cáo
**Evidence:** năm TRX G03 có 49+14+11+9+7 = **90**, không phải 91. `evidence/g03/g03_ef_toolchain.log` chỉ ghi ExitCode=0, không có command/output “No changes”; không thể độc lập xác minh PASS từ log đó. Không suy luận migration sai.
**Xử lý/đóng:** sửa tổng, lưu command/output/exit code EF với cấu hình an toàn và xác nhận baseline; không ghi DB production.

## G05-F05 — P2 — Seeder có thể nhắm nhầm API
**Evidence:** `evidence/g04/g04_seed.mjs:3-6,31-45,52-58`: origin qua biến môi trường, tạo user và promote role mà không xác nhận environment/DB đích. Guard ở server không chứng minh client không trỏ sang server Development đang chạy. Không có bằng chứng lần G04 đã trỏ sai; manifest nêu DB Clean.
**Xử lý/đóng:** bắt buộc xác nhận server Testing và DB Clean GUID đáng tin cậy trước bất kỳ mutation, fail closed; kiểm thử bằng môi trường cô lập và endpoint giả.
