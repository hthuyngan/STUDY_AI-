# Context-aware AI popup — checkpoint

Trạng thái: **đang thực hiện, chưa nghiệm thu**.

- Popup đã được gắn vào StudentShell, lấy danh sách nội dung từ API bài học và gửi các ID đã chọn qua API hội thoại hiện có.
- Backend đã bổ sung tra cứu nội dung theo bài học, kiểm tra trạng thái và phạm vi, dựng snapshot từ dữ liệu server; không dùng LearningContextJson do client gửi làm context tin nhắn. Các thay đổi này chưa có kiểm thử authorization riêng đầy đủ.
- Backend build thành công với output riêng `%TEMP%/study-ai-context-build`; frontend typecheck, lint (6 cảnh báo hiện có), build và 19 test đạt.
- AI unit tests được chọn: 32 đạt; `AiChatIntegrationTests`: 13 đạt trên fixture Testing tạo database Clean GUID riêng. Những test này chưa chứng minh workflow popup mới.
- Chưa xác minh server nhận đúng LaTeX qua AI mock, chuyển bài trong lúc request đang chạy, quyền truy cập và chặn assessment bằng integration tests dành riêng cho context mới.
- Chưa chạy browser QA tại 1440/768/375, chưa lưu screenshot/raw logs, chưa xác nhận hoạt động end-to-end. Chưa commit hoặc push; không xem kết quả trên là nghiệm thu AI01–AI10.

## Tiếp tục kiểm thử context

- `ContextAiIntegrationTests.PublishedFormula_IsResolvedOnServer_AndInvalidSelectionsFailClosed`: PASS (1/1) trên fixture Testing tạo database Clean GUID; mock ILlmProvider ghi nhận đúng snapshot chứa LaTeX từ server, hai khối, và từ chối ID không tồn tại, khối thuộc bài khác, bài nháp; nội dung giả mạo không vào system prompt. TRX: `context-ai-targeted.trx`.
- Popup bổ sung nhãn bài học theo snapshot từng tin nhắn, focus khi mở và trả focus khi Escape. Frontend typecheck PASS sau thay đổi.
- Chưa hoàn thành: integration ownership student khác, kiểm tra toàn màn hình/assessment đầy đủ; browser UAT thực tế, responsive, quota, timeout/retry; lint/build regression sau sửa, báo cáo nghiệm thu và commit/push. Chưa có cơ sở kết luận acceptance.
- Lần chạy test đầu mặc định gặp file apphost bị khóa bởi API đang chạy; đã dừng riêng lệnh test đó và chạy lại với `UseAppHost=false` và output riêng; không dừng API.
