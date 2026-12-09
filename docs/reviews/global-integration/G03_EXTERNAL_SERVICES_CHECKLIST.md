# G03 External Services Checklist (Owner Production Readiness)

The following external services and secrets are **NOT** included in the repository and were **NOT VERIFIED** against live external providers during G03. The project owner must configure them before production launch:

## 1. AI Provider (OpenAI / Google Gemini / OpenRouter)
- **Where to configure**: Admin UI (`/admin` -> AI Management) or `POST/PUT /api/v1/admin/ai/providers/{provider}` (encrypted at rest via ASP.NET Core DataProtection).
- **Required fields**:
  - `provider`: `openai` | `gemini` | `openrouter`
  - `model`: Validated model ID from provider
  - `apiKey`: Live API key (stored encrypted; never returned in API responses)
  - `AiProviders:DataProtectionKeysPath` (environment/config): Persistent writable directory for DataProtection keys so encrypted API keys survive container/app restarts.
- **Activation requirement**: Run `POST /api/v1/admin/ai/providers/{id}/test` with `verifyGeneration: true` and activate within 15 minutes.

## 2. VietQR & Bank Transfer Reconciliation
- **Where to configure**: Admin UI (Finance -> Bank Account) or `PUT /api/v1/payments/admin/bank-account`.
- **Required fields**:
  - `bankBin`: 6-digit NAPAS bank BIN
  - `accountNumber`: Receiving bank account number
  - `accountHolder`: Account holder name
  - `isActive`: `true`
- **Operational note**: Currently uses manual/admin bank reference confirmation (`POST /api/v1/payments/admin/orders/{id}/review`). Refund monetary execution (`POST /api/v1/admin/refunds/{id}/execute`) remains intentionally gated until owner refund policy is approved.

## 3. SMTP Email Delivery (Support Replies)
- **Where to configure**: Environment variables or production `appsettings.Production.json` (never committed to Git).
- **Required keys**:
  - `Email__SmtpHost` (e.g., `smtp.resend.com` / `smtp.gmail.com` / SES)
  - `Email__SmtpPort` (e.g., `587`)
  - `Email__EnableSsl` (`true`)
  - `Email__FromAddress` (verified sender address)
  - `Email__FromName` (e.g., `StudyAI Support`)
  - `Email__Username` & `Email__Password` (SMTP credentials)

## 4. Core Production Runtime Secrets
- `ConnectionStrings__DefaultConnection`: Production SQL Server connection string (must NOT be `StudyAIDb_Clean_*` or `StudyAIDb_Dev`).
- `Jwt__SecretKey` (or `JWT_SECRET_KEY`): Cryptographically random string `>= 32` characters (no weak/default patterns).
- `Cors__AllowedOrigins`: Exact production frontend origin(s).
