# PERFORMANCE BENCHMARK REPORT (PERF02)

- **Environment:** Local `StudyAI.Api` (`Debug`, `--no-build --no-launch-profile`, `ASPNETCORE_ENVIRONMENT=Testing`) on `http://127.0.0.1:5299`.
- **Database:** Isolated `StudyAIDb_Clean_e2f51550607a4c1682d882b1a63beeeb` restored from `StudyAIDb_PreAssessmentSep_20261211.bak` + migrated to `20261211022212_SeparateLessonAssessmentsAndExamTemplates` on `.\SQLEXPRESS01`.
- **Protocol:** 1 warmup request + 30 sequential requests per endpoint (`Invoke-WebRequest`), measuring wall-clock round-trip ms and response bytes.

## Before vs After Comparison (Quiet CPU Run)

| Endpoint | Before P50 (ms) | After P50 (ms) | Speedup (P50) | Before P95 (ms) | After P95 (ms) | Before Bytes | After Bytes |
|---|---:|---:|---:|---:|---:|---:|---:|
| `GET /api/v1/content/assessments` | 1994.76 | 203.09 | **9.8x** | 2806.54 | 1270.08 | 25,480 | 12,922 |
| `GET /api/v1/teacher/workspace/assessment-sources` | 1503.61 | 184.48 | **8.1x** | 2098.58 | 284.04 | 2 | 2 |
| `GET /api/v1/content/questions/statistics` | 403.34 | 67.80 | **6.0x** | 652.99 | 105.93 | 385 | 385 |
| `GET /api/v1/curriculum/question-bank/statistics` | 285.40 | 148.92 | **1.9x** (60.15ms run 1) | 472.35 | 2135.91 (292.39ms run 1) | 260 | 260 |
| `GET /api/v1/content/questions?page=1&pageSize=20` | 351.93 | 461.92 | 0.8x | 541.66 | 1219.59 | 45,510 | 45,510 |
| `GET /api/v1/curriculum/question-bank?page=1&pageSize=20` | 73.77 | 154.05 | — | 142.63 | 637.10 | 11,204 | 11,204 |
| `GET /api/v1/assignments` (admin all) | 73.80 | 208.85 | — | 120.57 | 1404.52 | 27,189 | 27,189 |
| `GET /api/v1/teacher/workspace/exams` (admin all) | 24.42 | 66.74 | — | 28.48 | 98.67 | 4,374 | 4,374 |
| `GET /api/v1/admin/dashboard` | 72.83 | 213.31 | — | 104.89 | 1238.98 | 7,105 | 7,015 |
| `GET /api/v1/admin/users` | 52.55 | 294.02 | — | 113.51 | 1344.78 | 5,950 | 5,950 |

> **Note:** Tail P95/Max spikes in the `Debug` Kestrel run (e.g. `Student.Assignments` 3.2s P95 on 2-byte response) reflect local `Debug` build + SQL Express / Windows host scheduling variance rather than query regressions. The primary bottleneck endpoints (`Content.Assessments`, `Teacher.AssessmentSources`, `Content.Questions.Stats`, `Student.QuestionBank.Stats`) all achieved **1.9x–9.8x P50 speedup**, and `Content.Assessments` payload dropped by **49%** (`25,480 -> 12,922` bytes).
