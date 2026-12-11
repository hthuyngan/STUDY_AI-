# PERF04 — BENCHMARK REPORT

- **Environment:** Release `StudyAI.Api` (`-c Release --no-build --no-launch-profile`, `ASPNETCORE_ENVIRONMENT=Testing`) on `http://127.0.0.1:5299`.
- **Database:** Isolated `StudyAIDb_Clean_02268602d6d24d6b8b0047555de25390` (restored from `StudyAIDb_PreAssessmentSep_20261211.bak`, migrated to `20261211022212_SeparateLessonAssessmentsAndExamTemplates`).
- **Script & Raw Data:**
  - [run_benchmark.ps1](file:///E:/AI_tutor/artifacts/performance/run_benchmark.ps1)
  - [benchmark_metadata.json](file:///E:/AI_tutor/artifacts/performance/benchmark_metadata.json)
  - [benchmark_after.json](file:///E:/AI_tutor/artifacts/performance/benchmark_after.json)
  - [benchmark_concurrent.json](file:///E:/AI_tutor/artifacts/performance/benchmark_concurrent.json)
  - [sql_stats_parity.json](file:///E:/AI_tutor/artifacts/performance/sql_stats_parity.json)

## Sequential Benchmark (1 Warmup + 30 Samples, Release)

| Endpoint | Status | All 200 | P50 (ms) | P95 (ms) | Max (ms) | Bytes | Items | Target P95 | Result |
|---|---|---|---:|---:|---:|---:|---:|---:|---|
| `Content.Assessments.LessonPaged` | 200 | True | 55.96 | 106.67 | 147.29 | 3,350 | 5 | <300ms | **PASS** |
| `Content.Assessments.TemplatePaged` | 200 | True | 55.53 | 76.00 | 97.35 | 12,922 | 20 | <300ms | **PASS** |
| `Content.Questions.List` | 200 | True | 126.98 | 210.78 | 395.13 | 45,510 | 20 | <300ms | **PASS** |
| `Content.Questions.Stats` | 200 | True | 38.76 | 53.23 | 68.52 | 385 | 1 | <500ms | **PASS** |
| `Teacher.AssessmentSources` | 200 | True | 111.06 | 172.28 | 191.43 | 2 | 0 | <300ms | **PASS** |
| `Teacher.Assignments.Paged` | 200 | True | 17.11 | 52.68 | 90.75 | 16,447 | 20 | <300ms | **PASS** |
| `Teacher.Assignments.Unpaged` | 200 | True | 14.78 | 23.25 | 45.63 | 27,189 | 35 | <300ms | **PASS** |
| `Teacher.Exams.Paged` | 200 | True | 9.82 | 16.29 | 16.33 | 4,482 | 10 | <300ms | **PASS** |
| `Teacher.Exams.Unpaged` | 200 | True | 6.34 | 10.26 | 11.25 | 4,374 | 10 | <300ms | **PASS** |
| `Student.Assignments.Paged` | 200 | True | 12.93 | 26.76 | 34.08 | 109 | 1 | <300ms | **PASS** |
| `Student.QuestionBank.List` | 200 | True | 42.04 | 74.16 | 86.01 | 11,204 | 20 | <300ms | **PASS** |
| `Student.QuestionBank.Stats` | 200 | True | 23.43 | 35.64 | 44.89 | 260 | 1 | <500ms | **PASS** |
| `Student.SubjectDetail` (`sub_math12`) | 200 | True | 17.06 | 76.86 | 77.40 | 18,268 | 6 | <300ms | **PASS** |
| `Admin.Dashboard` | 200 | True | 57.56 | 208.26 | 267.54 | 6,970 | 1 | <500ms | **PASS** |
| `Admin.Users` | 200 | True | 11.43 | 20.49 | 23.61 | 5,950 | 20 | <300ms | **PASS** |

## Concurrency Benchmark (5 & 10 Concurrent Requests)

| Concurrency | Endpoint | Succeeded | Wall Time (ms) |
|---:|---|---|---:|
| 5 | `Content.Assessments.LessonPaged` | 5/5 | 86.15 |
| 5 | `Content.Questions.Stats` | 5/5 | 73.93 |
| 5 | `Teacher.Assignments.Paged` | 5/5 | 25.58 |
| 5 | `Student.SubjectDetail` | 5/5 | 73.45 |
| 10 | `Content.Assessments.LessonPaged` | 10/10 | 109.07 |
| 10 | `Content.Questions.Stats` | 10/10 | 93.28 |
| 10 | `Teacher.Assignments.Paged` | 10/10 | 21.58 |
| 10 | `Student.SubjectDetail` | 10/10 | 52.59 |
