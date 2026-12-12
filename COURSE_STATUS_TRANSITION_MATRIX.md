# Course status transition matrix — hiện tại

| Từ | Thao tác | Đến | Vai trò |
|---|---|---|---|
| draft/rejected | submit | pending | Teacher sở hữu |
| pending | approve | approved | Admin khác chủ sở hữu |
| pending | reject | rejected | Admin khác chủ sở hữu |
| approved | complete | completed | Teacher sở hữu, quyết toán học phí |
| approved | cancel | cancelled | Teacher sở hữu, hoàn học phí chưa quyết toán |

Chỉ approved được liệt kê công khai và cho đăng ký mới. Endpoint publish cũ trả conflict, không còn bỏ qua kiểm duyệt. Các khóa đã completed không tự động đổi trạng thái. Kiểm thử liên vai trò đầy đủ chưa hoàn thành.
