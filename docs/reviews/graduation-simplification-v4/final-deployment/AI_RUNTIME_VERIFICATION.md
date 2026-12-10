# AI Runtime Verification Report (D06)

- **Environment:** Live Development (`http://127.0.0.1:5173` → `http://127.0.0.1:8000`, `StudyAIDb`)
- **Status:** `PASS`

## 1. Admin AI Configuration Check
- **Route:** `/admin?view=ai`
- **Saved Provider:** `Google Gemini · gemini-3.5-flash-lite` (`Đã lưu · API key đã mã hóa`; no API key exposed)
- **Status API (`GET /api/v1/ai/status`):** `HTTP 200` → `{"provider":"gemini","displayName":"Đã cấu hình · Gemini","isReady":true,"model":"gemini-3.5-flash-lite"}`

## 2. Student AI Tutor & Popup V2 Verification
- **Gia sư AI (`/student/ai-tutor`):**
  - Sent 1 minimal Toán 12 question: `"Tính đạo hàm của y = x^2"`.
  - `POST /api/v1/ai/conversations` → `HTTP 201`
  - `POST /api/v1/ai/conversations/.../messages` → `HTTP 200` (`provider: "Gemini"`, `isConfigured: true`, `tokensUsed: 830`)
  - Returned real KaTeX-formatted math response (`y' = 2x`).
- **Quota Accounting (`/student/subscription`):**
  - Daily AI quota decremented accurately from `10 / 10` to `9 / 10` after the successful request.
- **Chatbot Popup V2 (`/student/learn?lessonId=les_math12_c1_b1`):**
  - Clicked `Hỏi AI` on `Bài 1: Tính đơn điệu của hàm số`; Popup V2 opened with lesson context, section chips, and quick prompts.
