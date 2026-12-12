# PERF05 — Source changes

- `frontend/src/content/ContentAssessmentsPage.tsx`, `frontend/src/teacher/TeacherAssignmentsPage.tsx`: reset page khi người dùng đổi search thay vì timer mount. Regression: không tự quay trang trong 300ms đầu.
- `frontend/src/teacher/TeacherExamResultsPage.tsx`: server pagination 20 items, total, điều hướng và clamp; trước đó chỉ hiển thị 100 đề đầu.
- `frontend/tests/pagination.test.tsx`: case 101 đề, Content page 2 qua debounce và các test paging hiện có.
- `backend/src/StudyAI.Api/Features/Teacher/TeacherWorkspaceService.cs`: dùng shared `AssessmentPublicationReadiness.Evaluate` để khôi phục các quy tắc readiness; chấp nhận nguy cơ hiệu năng cần benchmark lại.
- `backend/tests/StudyAI.UnitTests/AssessmentTemplateSeparationTests.cs`: kiểm tra loại nguồn đề khi grade câu hỏi không còn hợp lệ.
- `backend/tests/StudyAI.IntegrationTests/ClassroomAssignmentIntegrationTests.cs`: cập nhật kỳ vọng theo service/commit d3a9d24 và kiểm tra trạng thái dữ liệu sau thao tác.

Chưa commit/push tại thời điểm ghi. Không thay file cấu hình Development, lockfile hoặc Downloads đã tồn tại.
