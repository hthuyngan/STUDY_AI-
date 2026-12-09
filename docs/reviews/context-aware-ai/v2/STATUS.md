# Context-aware AI popup V2 — trạng thái chưa nghiệm thu

## Phát hiện dữ liệu và quyền

Ngày 2026-12-09, truy vấn SELECT chỉ đọc trên StudyAIDb theo cấu hình Development cho thấy `les_math12_c1_b1` đã xuất bản, chương đang hoạt động và môn legacy có mã MATH12, lớp 12. Tuy nhiên curriculum edition liên kết với grade catalog `GMWWAXO4C` và subject catalog `HIST_MWWAXO4C`; cả edition và curriculum có trạng thái published. Student Curriculum hiện kiểm tra trạng thái xuất bản nhưng không kiểm tra mã grade/subject catalog; AI kiểm tra phạm vi Toán 12 nên từ chối. Đây là mâu thuẫn dữ liệu/quy tắc thực tế, không được giải quyết bằng cách bỏ kiểm tra phạm vi. Chưa thay đổi dữ liệu StudyAIDb.

Điều kiện đóng: xác minh và sửa liên kết catalog qua quy trình được chủ dự án chấp thuận, hoặc xác định và phê duyệt một nguồn thẩm quyền thống nhất có thể chứng minh an toàn khi các quan hệ mâu thuẫn; sau đó tái hiện và kiểm thử cả API đọc bài và AI trên fixture cô lập tương đương, không dùng bypass. Yêu cầu hiện tại cấm thay đổi kho học liệu nên không thể tự áp dụng sửa dữ liệu.

## Thay đổi đang thực hiện

- AI tái sử dụng điều kiện hiển thị bài học Student, vẫn kiểm tra xuất bản và phạm vi; legacy subject sử dụng mã môn thay vì giả định ID là mã môn.
- Resolver hỗ trợ introduction, published objectives, notes, summary bằng nguồn server.
- Popup không tải danh sách câu hỏi, nhóm nội dung theo mục, chọn một mục tự tham chiếu, cho phép chọn nhiều phần con; nút Giải thích nối các mục JSON đang hiển thị và câu hỏi nhanh hiện tại.
- Chưa chứng minh đủ mọi loại block/mục, chính sách assessment, chuyển bài, quota và các kích thước trình duyệt. Các thay đổi chưa nghiệm thu không được xem là hoàn thiện V2.

## Kiểm thử

- Backend build output riêng: PASS, 27 warnings; thay đổi code tiếp theo đã được biên dịch trong integration test.
- Frontend typecheck và build: PASS; lint PASS với 6 warnings hiện có (lint trước thay đổi hiệu ứng câu hỏi cuối cùng).
- Context integration tests hiện có: 5/5 PASS (`popup-v2-final.trx`), dùng database Clean GUID và mock.
- Test mới legacy ID khác mã môn, bài xuất bản và introduction: 1/1 PASS (`popup-v2-legacy-final.trx`). Không chứng minh tình trạng catalog mâu thuẫn của dữ liệu thật đã được giải quyết.
- Chưa thực hiện browser UAT, screenshot, fixture 77 câu hỏi, kiểm thử quota và assessment đầy đủ, hoặc nghiệm thu end-to-end.

Chưa commit, push, hoặc khởi động lại website vì chưa đủ điều kiện nghiệm thu. Bảy file Content Manager được giữ nguyên.
