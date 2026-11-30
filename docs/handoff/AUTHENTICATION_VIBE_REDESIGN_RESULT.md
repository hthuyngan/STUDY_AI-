# Authentication Vibe Redesign

## Delivered

- Added a responsive Vietnamese learner registration screen at `/register`, paired with the `/login` screen. Both use the existing ivory and sage palette, Be Vietnam Pro, Lucide icons, and centered form layout.
- Registration collects name, email, password and confirmation, validates locally, shows/hides passwords, prevents duplicate submits, and reports API validation and duplicate-email responses. Success uses the existing registration API session and routes the user as a learner.
- Login retains the existing refresh lifecycle and role routing for Admin, Content, Teacher and Student. It now links to registration and explains how to request password recovery without claiming an email was sent.
- Added editable display name in Student Profile and current-password-confirmed password change in Settings.

## API and backend

- Reused `POST /api/v1/auth/register`, `login`, `refresh`, and `logout`, plus `GET /api/v1/auth/me`.
- Added authenticated `PUT /api/v1/auth/me` for display-name updates and authenticated `POST /api/v1/auth/change-password` for password changes.
- Registration DTO validation now checks email format, input lengths, and the existing password length policy. The service continues to assign `Role = "learner"` directly; registration accepts no role field. Duplicate email returns the existing conflict response.
- Password change verifies the submitted current password, applies the existing 8–128 character policy, hashes with the existing password hasher, and revokes other refresh sessions while preserving the current browser session. Already-issued access JWTs on other devices remain valid until their configured expiration; immediate access-token revocation would require an additional server-side revocation/version mechanism.
- Profile updates are limited to the authenticated user's display name. Email and role changes remain administrator-managed.

## Design and security decisions

- The existing shared auth visual language was retained: flat, restrained surfaces, sage primary action, compact validation, and responsive spacing. No role workspace was redesigned.
- Public self-registration can only create learner accounts. Staff role grants remain under Admin and backend authorization policies.
- Password reset was not implemented: there is no auth reset-token flow. A shared SMTP service exists for support replies, but `Email:SmtpHost` and `Email:FromAddress` are absent from tracked appsettings and the current Cloud environment; SMTP credentials are also not present there. The login page directs users to an administrator instead of showing a false success state. Configure an approved SMTP sender and add expiring one-time reset-token storage/protection before enabling this flow.
- No schema changes, migrations, seeds, database resets or data edits were made.

## Validation

- `git diff --check`: passed.
- Frontend production build (`npm run build`): passed TypeScript and Vite; Vite emitted the existing large-chunk advisory.
- Focused security source checks: passed for learner-only role assignment, absence of role input in the registration DTO, authenticated profile/password routes, current-password verification, other-session revocation, and non-simulated password recovery messaging.
- Backend build could not run because this environment has no .NET SDK. `dotnet --version` returned `/bin/bash: line 1: dotnet: command not found`. No full test suite or SQL Server operation was run.

## Remaining limitations and Local acceptance

- Password reset and email verification require an approved email delivery service and secure expiring one-time tokens.
- Verify on Local Windows: direct `/register` and `/login` navigation; valid registration; duplicate email; password policy and confirmation; learner-only role from a crafted registration request; login and refresh for all four roles; logout; profile name update; wrong/current/new password flows; and that another browser's refresh session is rejected after password change.
- Backend compilation and API behavior need Local validation because .NET tooling is unavailable in this Cloud environment.
