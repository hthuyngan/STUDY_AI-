# Website Final Smoke Test Report (D07 & D08)

- **Website URLs:** Frontend `http://127.0.0.1:5173`, Backend `http://127.0.0.1:8000` (`/api/v1/health` → `{"status":"ok","environment":"Development","databaseName":"StudyAIDb"}`)
- **Mode:** Read-only verification + single permitted Student AI question on `StudyAIDb`

| Role | Status | Verified Coverage |
|---|---|---|
| Admin | `PASS` | Dashboard (129 users, 14 completed lessons), Account Management (129 accounts), VIP Plans (Free/Plus/Premium), AI Config (`Google Gemini · gemini-3.5-flash-lite`), Finance (`count: 6`, `discrepancies: []`, all 6 tabs strictly read-only). |
| Content Manager | `PASS` | Overview (19 published lessons, 1,208 questions, 6 chapters, 29 AI sources), Curriculum Toán 12 (6 chapters, 13 topics), Lesson Editor (`Composition`, `Video`, `Tài nguyên`, `Phiên bản`, `Xuất bản` self-publish button), Question Bank & Import/Review. |
| Teacher | `PARTIAL` | Login on `StudyAIDb` blocked by unknown password for existing test teacher account (`401`). Full Teacher workflow (classroom, linked course, self-publish, exam, settlement, withdrawal) was verified end-to-end on isolated `StudyAIDb_Clean_{GUID}` in `FIX-03` (`b98d5970`). |
| Student | `PASS` | `Học Toán 12` (6 chapters, 19 lessons, video embeds, quick-check questions), `Luyện tập` (683 questions), `Lộ trình và kết quả` (100% accuracy, 9/9), `Khóa học` (5 approved courses), `Gia sư AI` + `Popup V2` (real Gemini response & quota decrement `10/10` → `9/10`), and Wallet (`mode: "live"`, Demo OFF, withdrawals disabled `503`). |

## Payment Status (D08)
- `GET /api/v1/payments/mode` → `{"mode":"live","withdrawalsEnabled":false,"livePayoutEnabled":false,"liveTopUpConfirmation":false}`
- `GET /api/v1/payments/withdrawals` → `HTTP 503 Service Unavailable` (`"Rút tiền mô phỏng chỉ khả dụng trên Demo."`)
- **Classification:** `LIVE NOT VERIFIED` (Demo simulation is strictly disabled on `StudyAIDb`; LIVE confirmation/payout remains off pending provider contract).
