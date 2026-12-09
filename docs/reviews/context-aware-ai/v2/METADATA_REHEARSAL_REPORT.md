# Metadata Toán 12 và diễn tập Popup V2 — 2026-12-09

## Kết quả và phạm vi

Chưa phê duyệt áp dụng vào StudyAIDb; chưa ghi metadata vào StudyAIDb. Chưa nghiệm thu Popup V2 hoặc browser QA. Truy vấn dữ liệu chính chỉ đọc; BACKUP COPY_ONLY được người dùng cho phép. Bản backup và bản sao chứa dữ liệu thật, phải được bảo vệ như StudyAIDb và không đưa vào Git.

## Nguyên nhân và provenance

Catalog lớp `grd_12`/`12` và môn `sub_math12`/`MATH12` đã published, nhưng không có curriculum hay edition liên kết chúng. Bản ghi lớp `GMWWAXO4C` và môn `HIST_MWWAXO4C` được tạo 2026-11-25, tiếp theo curriculum `CMWWAXO4C` có tên `CT Sử MWWAXO4C E2E` và edition `EMWWAXO4C`; audit xác nhận các hành động tạo và publish. Tên cho thấy fixture E2E Lịch sử; chưa xác minh chính xác script tạo ra mã ngẫu nhiên. Không suy diễn chúng là Toán.

Tài liệu `CANONICAL_EDITION_PRODUCTION_REPAIR_REPORT.md` và `CANONICAL_EDITION_DATA_REPAIR_PLAN.md` ghi nhận lần sửa trước đã gắn 6 chương Toán, trước đó không có edition, vào chính edition Lịch sử `ced_5ca599bdf62544ad`. Student đọc theo trạng thái published, còn AI kiểm tra catalog Toán 12 nên từ chối. Đây là lỗi liên kết metadata; giữ nguyên kiểm tra phạm vi AI.

| Nhóm | Trước | Sau dự kiến | Số lượng |
|---|---|---|---:|
| GradeLevel | `grd_12`, 12 | giữ nguyên | 1 |
| CatalogSubject | `sub_math12`, MATH12 | giữ nguyên | 1 |
| Curriculum / edition Toán 12 | chưa có | thêm metadata curriculum GDPT 2018 và edition không gán bộ sách khi chưa rõ nguồn | 1 + 1 |
| Chapter `chp_math12_c1`…`c6` | edition Lịch sử `ced_5ca599bdf62544ad` | edition Toán mới | 6 |
| Legacy Subject, Topic, Lesson, Question, Assessment | ID và nội dung hiện tại | giữ nguyên | 1 subject, 13 topic, 19 lesson, 3746 question, 34 assessment |
| Grade/subject/curriculum/edition Lịch sử E2E | đang tồn tại | giữ nguyên; không xóa hoặc đổi nghĩa | 4 |

Sáu chương có tiêu đề Toán 12, thuộc legacy subject Toán 12; tổng 19 bài published, 1.202 câu hỏi gắn bài và 34 assessment gắn bài. Tổng câu hỏi toàn hệ thống 3.746 gồm 683 published và 3.063 draft; 2.544 câu nháp không gắn bài, không tính vào 1.202 và không chuyển đổi dựa riêng trên mã. Nguồn sách/bản quyền trong `SourceName` và `SourceLicense` của 19 lesson đều NULL, vì vậy không tự khẳng định bộ sách hoặc provenance chi tiết. Cần rà soát provenance nội dung và danh tính/thuộc tính metadata chuẩn trước khi có SQL production cuối cùng. Mười teacher exam có SourceAssessmentId; 31 lesson progress, 8 bookmark, 65 assessment attempt, 21 response hiện hữu. Các liên kết khác có thể đi qua bảng trung gian; số trên không chứng minh toàn bộ workflow hoạt động.

## Diễn tập cô lập

- `BACKUP DATABASE ... WITH COPY_ONLY, CHECKSUM` thành công, `RESTORE VERIFYONLY ... WITH CHECKSUM` thành công, restore thành công sang `StudyAIDb_Clean_352a4acb9d7244aba7bb986e13dd72b0`.
- Backup: `C:\Program Files\Microsoft SQL Server\MSSQL17.SQLEXPRESS\MSSQL\Backup\StudyAIDb_context_ai_copyonly_20261209.bak` (ngoài Git).
- Trên bản sao: thêm `cur_math12_rehearsal` và `ced_math12_rehearsal` ở trạng thái published, edition không có textbook series; cập nhật sáu Chapter từ edition cũ sang edition diễn tập trong transaction, xác minh chính xác 6 dòng. Đây là dữ liệu thử nghiệm, tên/ID/trạng thái không phải quyết định production.
- `DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS` không in vi phạm. Count và `CHECKSUM_AGG(BINARY_CHECKSUM(*))` của lesson, question, assessment, lesson_progress, bookmark, assessment_attempt, response, teacher_exam trùng bản chính khi đối chiếu sau diễn tập. Checksum không phải bằng chứng mật mã hoặc bao phủ mọi bảng; dữ liệu chính có thể thay đổi sau thời điểm đối chiếu.
- Chưa xác minh Student, Teacher, Content Manager, chatbot và UI trên bản sao; không tuyên bố diễn tập end-to-end PASS.

## SQL/importer dự kiến và rollback

Phương án cần được cụ thể hóa thành script có transaction, `XACT_ABORT`, `QUOTED_IDENTIFIER`, điều kiện chặn database đích, xác minh catalog/edition chính thức chưa tồn tại, kiểm tra chính xác ID và old FK của từng chương, đối chiếu rowversion, kiểm tra 6 dòng cập nhật, rồi commit. Thêm curriculum và edition là thay đổi metadata mới cần phê duyệt rõ; không tái sử dụng hoặc sửa nghĩa curriculum Lịch sử. Không cập nhật Lesson/Question/Assessment hay lịch sử migration.

Rollback logic là kiểm tra rowversion và phụ thuộc phát sinh kể từ sửa, rồi trong transaction đổi đúng 6 FK từ edition mới về giá trị cũ. Giá trị cũ tái lập lỗi quyền nên chỉ dùng khi thật cần; không xóa catalog mới hay dữ liệu cũ. Khôi phục toàn DB từ backup chỉ là phương án disaster recovery có rủi ro mất giao dịch phát sinh, cần quyết định riêng. Chưa có script production sẵn sàng chạy.

## Popup V2 và kiểm thử

Các thay đổi source chưa commit đang triển khai nhóm nội dung, lựa chọn tự động khi chỉ có một nội dung, câu hỏi hiện tại và giữ kiểm tra phía server. Chưa có screenshot hay bằng chứng browser workflow, responsive và quota trên bản sao; chưa chứng minh đủ mọi mục hoặc assessment. Không coi popup đã nghiệm thu. Xem `STATUS.md` để biết bằng chứng trước đó và giới hạn.

Kiểm thử hiện tại: Frontend `typecheck`, `lint` (0 lỗi, 6 cảnh báo), `build` PASS; integration `ContextAiIntegrationTests` 6/6 PASS trên fixture Clean GUID, không phải bằng chứng workflow trên bản sao sản xuất. Backend được biên dịch khi chạy test. Chưa chạy browser QA hoặc regression quota/assessment mới trên bản sao chuẩn hóa.

## Diễn tập metadata chính thức — 2026-12-09

Theo yêu cầu mới, đã khôi phục backup COPY_ONLY nói trên vào `StudyAIDb_Clean_b54069a240924583a6ba6301fcc3257f`, tách biệt bản sao diễn tập trước. Đã chạy `math12_metadata_rehearsal.sql` trên bản sao: tạo `cur_math12_gdpt2018` / `ced_math12_gdpt2018` ở trạng thái published và chuyển đúng sáu chương. Chạy lại báo `Already normalized; no changes`; `DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS` không trả vi phạm. Trong transaction, count và checksum của 17 bảng bảo vệ trước/sau không thay đổi, bao gồm 19 bài, 3.746 câu hỏi, 34 assessment, tiến độ, bookmark, attempt, response, lớp, bài giao, người dùng và ví. Checksum không phải bằng chứng mật mã và danh sách này chưa bao phủ mọi bảng.

Script cố ý từ chối mọi database ngoài `StudyAIDb_Clean_<GUID>`; **không phải script apply production**. Chưa có bằng chứng thực hiện audit publication theo hợp đồng ứng dụng, kiểm tra đầy đủ thay đổi đồng thời và negative controls, cũng chưa nghiệm thu các workflow trên bản sao. Vì vậy điều kiện TASK 01–04 chưa PASS; không áp dụng StudyAIDb. Backup hiện có là backup trước diễn tập, không phải backup COPY_ONLY mới bắt buộc ngay trước apply. Thông tin “chưa phê duyệt” ở phần lịch sử phía trên được thay thế bằng phê duyệt có điều kiện của yêu cầu mới; phê duyệt đó chỉ có hiệu lực sau khi các điều kiện đã nêu đạt.

## Regression chạy lại

- `ContextAiIntegrationTests`: 6/6 PASS, fixture Clean GUID, TRX `backend/tests/StudyAI.IntegrationTests/TestResults/context-v2-current.trx`.
- `AiChatIntegrationTests`: 13/13 PASS, fixture Clean GUID, TRX `backend/tests/StudyAI.IntegrationTests/TestResults/context-v2-ai-regression.trx`.
- Frontend `typecheck`, `lint`, `build`: PASS; lint có 6 cảnh báo và build có cảnh báo kích thước chunk.
- Những test này dùng fixture riêng, không chứng minh workflow Student/Teacher/Content Manager trên bản sao đã chuẩn hóa. Chưa có browser QA V2 mới hay ảnh 1440/768/375.

## Tiếp tục nghiệm thu — trở ngại môi trường

Bản sao `StudyAIDb_Clean_b54069a240924583a6ba6301fcc3257f` ONLINE và có đúng sáu chương liên kết edition chính thức. Backend build output riêng thành công, 0 lỗi và 0 cảnh báo. AI mock cục bộ khởi chạy trên cổng riêng, sau đó đã dừng tiến trình do tác vụ này tạo.

Hệ thống kiểm duyệt tự động từ chối lệnh khởi chạy API Testing trên bản sao và lệnh khởi chạy frontend riêng với thông báo `blocked by policy`, không cung cấp lý do chi tiết. Hai lệnh bị chặn trước khi thực thi. Vì vậy browser QA Student, Content Manager và Teacher chưa được thực hiện; chưa đủ điều kiện TASK 01 để apply StudyAIDb. Không chạy backup mới, apply metadata, restart website hoặc commit/push dưới dạng đã nghiệm thu.
