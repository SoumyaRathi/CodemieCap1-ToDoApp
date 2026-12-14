# ToDoApp - Implementation Plan

## 1. Overview
Implement the "Forgot password" / password reset workflow end-to-end: UI entry point from login, request-reset screen, reset-password screen, backend endpoints to generate and validate a time-limited single-use token, and email delivery of a reset link. Ensure security controls (no account enumeration) and clear UX for expired/invalid tokens.

## 2. Inputs & Traceability (Story key and URL)
- Story key: CAP-15
- Story URL: https://soumyarathi57.atlassian.net/browse/CAP-15
- Story summary: Implement forgot password (password reset) workflow

## 3. Planned File Edits (real repo paths only)
- index.html -> add "Forgot password?" link and placeholders/sections for request + reset screens (if app is single-page)
- public/script.js -> add UI routing/state, form handling, API calls for request-reset and reset-password, field validation and messages
- public/styles.css -> style forms, error/success banners, link styling
- todoServer.js -> add API endpoints, token generation/validation, email send integration, password update logic, security behavior
- users.json -> no manual edits; confirm schema handling for password changes (hashed vs plain in current app)
- sessions.json -> no direct edits; ensure password reset does not require existing session

## 4. Work Breakdown (outcome mapped to real files)
- UI: Add navigation from login -> request reset
  - index.html
  - public/script.js
  - public/styles.css

- UI: Request reset form (identifier input) + generic success message
  - public/script.js
  - public/styles.css

- UI: Reset password form (token + new password + confirm) + validation + error states
  - index.html (token extraction if via URL query/hash in SPA)
  - public/script.js
  - public/styles.css

- Backend: POST initiate reset endpoint
  - todoServer.js

- Backend: POST confirm reset endpoint (validate token, set password)
  - todoServer.js

- Backend: Token model and persistence
  - todoServer.js (in-memory or file-based, aligned with current persistence approach)

- Backend: Email delivery (real SMTP if configured, otherwise dev-mode logging)
  - todoServer.js

## 5. Implementation Sequence
1. Repo discovery: confirm existing auth endpoints, user schema, and UI flow (login implementation) in todoServer.js + public/script.js.
2. Backend: design reset token storage strategy
   - Option A: new JSON file (preferred) e.g., password_reset_tokens.json (not currently in repo) is NOT allowed in this plan unless added to tree; therefore implement minimal persistence inside todoServer.js using existing JSON patterns OR add file only in Phase 4 after review.
   - Token fields: token hash, userId/email, expiresAt, usedAt/null, createdAt, requestIp (optional).
3. Backend: implement POST /api/auth/forgot-password (exact route name to match existing conventions)
   - Accept identifier; always return 200 with generic message.
   - If user exists -> generate token, store token record, send email with reset URL.
4. Backend: implement POST /api/auth/reset-password
   - Accept token + newPassword.
   - Validate token: exists, not used, not expired, matches user.
   - Enforce password policy (length, etc.) per current app behavior; update stored password accordingly.
   - Mark token as used; return success response.
5. Frontend: add "Forgot password?" link on login view and wire navigation to request reset view.
6. Frontend: implement request reset form: validate identifier required; call forgot-password endpoint; show generic success; offer link back to login.
7. Frontend: implement reset password view
   - Read token from URL query param (e.g., ?token=...) or hash.
   - Form with new password + confirm; validate match; call reset-password endpoint.
   - Handle invalid/expired token response -> show message and link to request new reset.
   - On success -> redirect to login with success banner.
8. Styling pass for consistency.

## 6. QA Sequence
1. API manual tests (curl/Postman)
   - Forgot-password with existing user -> 200 generic; verify email/log contains reset link.
   - Forgot-password with non-existing user -> 200 generic; verify no difference in response.
   - Reset-password with valid token -> 200 success; login works with new password.
   - Reset-password reuse token -> fails with "already used" style error.
   - Reset-password expired token -> fails with expired error; can request new token.
2. UI tests
   - Login page shows link and navigation works.
   - Request reset success message is generic for both existing/non-existing.
   - Reset form validations: required fields, password match, password rule messaging.
   - Expired/invalid token UX provides re-request path.
3. Security checks
   - No user enumeration via UI messaging or status codes.
   - Token not stored in plaintext if feasible; at minimum, ensure single-use and short TTL.

## 7. Risks / Mitigations
- Risk: Current app may store passwords unhashed in users.json
  - Mitigation: Keep consistent with existing implementation for this enhancement; document follow-up to hash passwords if currently plaintext.

- Risk: Email sending not configured in dev environment
  - Mitigation: Implement a dev-mode "email" that logs reset URL to server console; keep SMTP config optional via environment variables.

- Risk: Token persistence across server restarts unclear
  - Mitigation: Align with existing persistence approach used for users/todos; if no suitable store exists, document limitation and optionally add a new JSON store in Phase 4 with review approval.

- Risk: SPA routing constraints in current UI
  - Mitigation: Implement view switching within public/script.js consistent with current DOM rendering approach (no new framework).

## 8. Acceptance Criteria (Gherkin) mapping
Note: CAP-15 description in Jira did not include explicit Gherkin blocks. The following Gherkin is derived directly from the stated functional requirements and constraints in CAP-15, and will be used to verify completion.

- AC1 - Forgot password entry point
  - Gherkin:
    - Given I am on the sign-in screen
    - When I click "Forgot password?"
    - Then I am taken to a password reset request screen
  - Files: index.html, public/script.js

- AC2 - Generic response prevents account enumeration
  - Gherkin:
    - Given I am on the password reset request screen
    - When I submit an email or username
    - Then I see a generic confirmation message regardless of whether the account exists
  - Files: public/script.js, todoServer.js

- AC3 - Reset token email and reset screen
  - Gherkin:
    - Given I requested a password reset for an existing account
    - When the system processes the request
    - Then a reset link or token is sent to my email
    - And I can open a reset screen with the token
  - Files: todoServer.js, public/script.js

- AC4 - Token validation and password rules
  - Gherkin:
    - Given I am on the reset password screen with a token
    - When I submit a new password and confirmation
    - Then the system validates the token is single-use and time-limited
    - And enforces the password policy
    - And updates my password on success
  - Files: todoServer.js, public/script.js

- AC5 - Expired/invalid token handling
  - Gherkin:
    - Given I open the reset password screen with an invalid or expired token
    - When I attempt to reset my password
    - Then I see a clear error message
    - And I am offered a way to request a new reset email
  - Files: public/script.js, todoServer.js

- AC6 - Post reset redirect
  - Gherkin:
    - Given I successfully reset my password
    - When I complete the reset flow
    - Then I am redirected to sign-in
    - And I see a success confirmation
  - Files: public/script.js

## 9. Handoff Summary
- This plan introduces password reset endpoints and minimal UI screens without expanding to profile management or other auth features.
- Key review points before implementation (Phase 4):
  - Confirm existing route naming and password storage approach in todoServer.js/users.json.
  - Confirm how the frontend currently handles navigation/view switching.
  - Decide token persistence mechanism and TTL defaults.
- Primary files to review in PR: todoServer.js, public/script.js, index.html, public/styles.css.
