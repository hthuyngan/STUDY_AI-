> **Cập nhật cuối G05 — 2026-12-09:** Kết quả dưới đây thay thế trạng thái chưa hoàn tất trong phần lịch sử phía sau. Source được xác minh: `fb01b2c1d50d244f2dfa6280f9c29a06500e9953`; đây là tự xác minh sau direct fix, không phải một independent review mới. Kết luận: **APPROVED WITH CONDITIONS — READY FOR G06** cho nghiệm thu đồ án; chưa sẵn sàng production.

### Kết quả source cuối

| Kiểm tra | Kết quả | Bằng chứng |
|---|---|---|
| Backend build | exit 0, 27 warnings | [evidence/g05-final-fb01b2c1/backend-build.log](evidence/g05-final-fb01b2c1/backend-build.log) |
| Frontend typecheck, lint, build | exit 0; lint 6 warnings, build cảnh báo chunk | [evidence/g05-final-fb01b2c1/frontend-typecheck.log](evidence/g05-final-fb01b2c1/frontend-typecheck.log), [lint](evidence/g05-final-fb01b2c1/frontend-lint.log), [build](evidence/g05-final-fb01b2c1/frontend-build.log) |
| Unit | 30/30 | [unit.log](evidence/g05-final-fb01b2c1/unit.log), [TRX](evidence/g05-final-fb01b2c1/unit.trx) |
| Integration mục tiêu | 52/52 | [integration.log](evidence/g05-final-fb01b2c1/integration.log), [TRX](evidence/g05-final-fb01b2c1/integration.trx) |
| Node negative controls | 20/20 | [node.log](evidence/g05-final-fb01b2c1/node.log) |
| Hybrid E2E | 8/8, exit 0 | [business](evidence/g05-final-fb01b2c1/g05_business_e2e.json), [log](evidence/g05-final-fb01b2c1/g05_business_e2e.log) |
| Browser | 109/109, exit 0; console/page/failed/HTTP errors 0 | [routes](evidence/g05-final-fb01b2c1/g05_routes_responsive.json), [log](evidence/g05-final-fb01b2c1/g05_browser_routes_responsive.log), [runtime](evidence/g05-final-fb01b2c1/runtime.log) |
| EF pending model changes | exit 0, không có thay đổi | [ef.log](evidence/g05-final-fb01b2c1/ef.log) |

Browser ghi nhận 135 hủy GET hợp lệ (132 cleanup, 3 điều hướng), không miễn mutation. Testing runtime xác minh database `StudyAIDb_Clean_d5b7f7dea512425f8ffe84fc8a898493`; seed/E2E/browser đều exit 0. Backend DLL SHA-256 `D7C3AF1B73419433757976BAC7CB34010AEC59AC51CBD1E68C061132FEE4DF62`. EF chạy `dotnet ef migrations has-pending-model-changes --project backend/src/StudyAI.Api/StudyAI.Api.csproj --no-build` trên build cuối, cấu hình Testing với tên database GUID thiết kế; không chạy migration. Integration dùng assembly đã build trước đó với cùng backend source; thay đổi source cuối chỉ thuộc unit test và browser harness. G03 lịch sử 90 PASS từ 5 TRX, không chạy lại.

---

# G05 direct fix regression — incomplete

Source: `38cd59554783c513e72c29a24314a649b062cd02`. Raw logs and timestamps: `evidence/g05-direct-fix/`. Backend build passed, DLL SHA-256 `A0609300A92A3DD30F18C1305FC009D1652BC6437C783267836ACFEDEE86147A`; frontend typecheck, lint (six warnings) and build (chunk-size warning) passed. EF `has-pending-model-changes --no-build` passed against that build, Testing environment, with an isolated connection name; no migration was run. Unit selection: 26/26 passed using EF InMemory. Node controls: 20/20 passed. These checks are not a substitute for the missing runtime regression.

Not run on this source: DatabaseSafetyGuard targeted regression, AI routing integration, support SMTP workflow, business E2E A–G and browser harness. No live providers or production database were used. Existing results from earlier commits are historical, not proof for this commit. Seeder bootstrap and exact-source runtime provenance remain prerequisites; see `G05_DIRECT_FIX_REPORT.md`.

## Resume checkpoint — source 8c11bf1d

One guarded isolated run used `StudyAIDb_Clean_70c446ab2f15486e9e8f7457ffbb595d`; bootstrap and seed succeeded. Business E2E reported 8/8 including local support/SMTP. Route/auth/responsive checks reported 109/109 assertions but the browser process failed on 137 failed requests (`net::ERR_ABORTED`); this is not a passing browser regression. Raw run outputs are in `evidence/g05-resume-8c11bf1d/`. The AI isolation, lesson progress and database guard unit selection passed 29/29 using the previously built test binary; Node negative controls passed 20/20. Those console summaries were not captured as raw logs and are not final provenance evidence.

The API DLL used had SHA-256 `EA3F8AFE74D3F3F4F6BC585AF873187D79FC1D4E419D73D7FC0E1D89E12F5C7A`; it was built before this exact source commit, so the run does not satisfy fresh exact-source build provenance. The integration fixture recovery/cleanup can delete previously existing owned test databases and was not run under the current safety restriction. Exact-source build, EF check, full targeted integration and a passing browser run remain required. No production database or live external provider was used. EF and Node logs copied in this folder are earlier historical outputs and are not evidence for this run.
