# Admin AI Provider Management

The Admin page **API & Model AI** uses backend APIs and the existing `system_settings` table. It supports Google Gemini, OpenAI and OpenRouter. Provider settings are dynamic: once activated, new AI Tutor, hint, error-analysis and learning-analytics requests use that configuration without a backend restart. A request reads one immutable configuration snapshot, so switching providers cannot change a request already in progress.

## Admin setup

1. Start the backend and website with the normal Demo/QA setup and sign in as Admin.
2. Open **API & Model AI** and choose **Thêm provider**.
3. Choose Gemini, OpenAI or OpenRouter; enter a configuration name and API key.
4. Select **Tải model**. This calls the selected provider’s model-list API with the entered key without persisting it. Choose one of the returned models, then save the configuration.
5. Select **Kiểm tra & sinh thử**. This verifies the key, confirms the model is currently listed, and sends a small real generation request.
6. Select **Kích hoạt**. New AI requests now use the selected configuration. Previously saved providers can be tested and activated to restore them.

The API key field is write-only. Leave it blank when editing to keep the saved key. The backend encrypts keys with ASP.NET Core Data Protection before storing them; responses and audit history never contain the key. The persistent key ring is stored per OS user and ASP.NET environment under that user’s local application data (`STUDY_AI/<environment>/DataProtection-Keys`). Keep this directory private and persistent across backend restarts. Demo and Development use separate protection key rings. For a multi-instance deployment, set `AiProviders:DataProtectionKeysPath` to a shared secure key-ring location and use the same environment/application name on every instance. If the key ring is lost or moved to another machine, re-enter provider keys.

No API key is included in repository settings or the Demo package. An operator adds their own provider key through the authenticated Admin page. Do not paste keys in support tickets, logs, screenshots or source control.

## Supported protocols

| Provider | Model discovery | Generation |
| --- | --- | --- |
| Google Gemini | `GET https://generativelanguage.googleapis.com/v1beta/models`, `generateContent` capability only | Native `v1beta/models/{model}:generateContent`, `x-goog-api-key` header |
| OpenAI | `GET https://api.openai.com/v1/models` | `POST /v1/chat/completions` |
| OpenRouter | `GET https://openrouter.ai/api/v1/models` | `POST /api/v1/chat/completions` |

The Admin page has no custom endpoint field, preventing server side request forgery through arbitrary URLs. Model names are sourced from the provider response; generation must also succeed before activation. API authentication and actual generation are separate status checks. `isReady` means a recent real generation test passed; key presence alone is not reported as ready. The activation verification expires after 15 minutes if it has not been used to activate a configuration.

Connection and generation checks are limited to one attempt per Admin and configuration every 30 seconds. Provider errors are mapped to authentication, model compatibility, rate-limit/quota, or availability messages without returning provider response bodies or secrets.

## Gemini HTTP 502 diagnosis

The previous adapter routed Gemini through the OpenAI `/chat/completions` payload. Gemini now uses its native `v1beta` `generateContent` request, native `candidates` parsing, the `x-goog-api-key` header, and `usageMetadata` token counts. The Admin check identifies these stages separately:

- **API authentication**: the provider accepted the model-list request.
- **Model available**: the selected model appeared in the real model list (Gemini models must advertise `generateContent`).
- **Generation verified**: a live generation response contained text.

Cloud fixtures verify request formation and response parsing; they do not prove credentials, outbound access, billing/quota, or live model compatibility. Anti Local must run the live smoke test in the Demo environment with an operator supplied API key. A missing key, rejected key, incompatible model, provider quota and upstream outage are not treated as successful generation.

## Persistence and compatibility

- Provider records, encrypted API keys, activation state and redacted history are stored as a versioned `system_settings` record. No new migration or table is required.
- `Version` is used for optimistic concurrency; provider activation is a single atomic update.
- API key/model edits to the currently active configuration are saved as a separate inactive candidate. A failed candidate cannot replace the active provider.
- AI usage logs and subscription/quota tables are unchanged. Runtime AI calls continue through the same `ILlmProvider` path and usage services.
- Legacy `Llm:*` values remain an unverified startup fallback until an Admin activates a tested database configuration. They do not claim generation readiness.

## Local acceptance

Verify Admin-only authorization for all provider routes; check that key values do not occur in DB payloads, API responses, audit history, logs, or screenshots; restart the backend and confirm the encrypted key still works; test provider switching while requests are in flight; and run successful and failed live Gemini/OpenAI/OpenRouter generation checks. Also check persisted AI usage/quota/subscription behavior against an isolated SQL Server database. No automated test or migration is permitted against `StudyAIDb`.
