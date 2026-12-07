# ADMIN V3 QA FINDINGS

## V3-F01 — Route contract chưa đăng ký `GET api/v1/admin/wallets`
- **Severity:** P1
- **Test Name:** `StudyAI.UnitTests.ControllerRouteDiscoveryTests.BaselineRouteContract_All236EndpointsMustBePresentAndMatchExactly`
- **File:** `backend/tests/StudyAI.UnitTests/ControllerRouteDiscoveryTests.cs:426`
- **Nguyên nhân:** RM04 bổ sung `GET /api/v1/admin/wallets` nhưng chưa thêm vào danh sách route trong `ControllerRouteDiscoveryTests.cs`.
- **Tái hiện:** `dotnet test backend/tests/StudyAI.UnitTests/StudyAI.UnitTests.csproj`
- **Đề xuất sửa (Codex Local):** Thêm `"GET api/v1/admin/wallets"` vào `approvedExtensions` trong `ControllerRouteDiscoveryTests.cs`.
