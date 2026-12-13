# Teacher Course workspace API contract

Updated: 2026-12-13.

## Scope

Teacher assignment, exam, material and announcement APIs are Course scoped. For Course linked records, authorization is resolved from the current `TeacherCourse.TeacherId`; copied `CreatedByTeacherId` and resource `TeacherId` values are not authoritative. Historical Classroom records retain their previous read access rules.

## Course filters

- `GET /api/v1/assignments` accepts `courseId` for a Course filter. `classroomId` remains a compatibility alias for existing clients.
- `GET /api/v1/teacher/workspace/exams` accepts `courseId` with the same compatibility alias.
- Materials and announcements reject a mixed `courseId` + `classroomId` scope the same way.
- Supplying both returns `400` with code `single_scope_required`.
- `GET /api/v1/teacher/workspace/materials` and `/announcements` accept `courseId`.

## Writes

- Create assignments through `POST /api/v1/teacher/courses/{courseId}/assignments`.
- Submit assignments at `POST /api/v1/assignments/{id}/submissions` and grade at `POST /api/v1/assignments/{id}/submissions/{submissionId}/grade`; these are accepted only for Course assignments.
- Create exams, materials, uploads and announcements through the teacher workspace using a Course ID.
- Classroom scoped create/update/delete, submission, grading and alert/intervention writes return `410` with `code: course_scope_required`.
- Historical Classroom list/detail/download routes remain available for compatibility where the caller previously had access; those reads do not create or modify Classroom records.

## Security and data handling

- Teacher Course roster APIs expose display and enrollment fields required by the workspace; they do not expose learner email or internal account IDs.
- Learner material downloads require an active or settled enrollment in the exact Course. Revoked materials remain accessible only to the current Course owner or Admin.
- Course assignment and exam reads, writes and results use persisted Course ownership. A stale copied teacher identifier does not grant access.
