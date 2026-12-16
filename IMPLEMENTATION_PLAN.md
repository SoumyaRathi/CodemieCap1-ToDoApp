# ToDoApp - Implementation Plan

## 1. Overview
This plan implements CAP-20: self-service account deletion, including cleanup of the deleted user's data (todos) and revocation of active sessions/tokens. The work adds a backend endpoint that deletes the currently authenticated user only, removes all their todos, revokes all their sessions, and updates the UI to provide a "Delete account" action with explicit confirmation and logout/redirect behavior.

## 2. Inputs & Traceability (Story key and URL)
- Story key: CAP-20
- Story title: Self-service account deletion with user data cleanup
- Story URL: https://soumyarathi57.atlassian.net/browse/CAP-20

## 3. Planned File Edits (real repo paths only)
- todoServer.js
- public/script.js
- index.html
- public/styles.css (optional: danger styling)

## 4. Work Breakdown (outcome mapped to real files)
- Add authenticated delete-account endpoint -> todoServer.js
- Delete user-owned todos -> todoServer.js
- Revoke all sessions/tokens for deleted user -> todoServer.js
- Ensure safe/idempotent behavior and unauthenticated rejection -> todoServer.js
- Add "Delete account" button and wire confirm -> index.html, public/script.js
- Clear client auth and redirect to login after deletion -> public/script.js
- Add "danger" styling for delete-account UI -> public/styles.css

## 5. Implementation Sequence
1. Backend: add a self-service route protected by requireAuth
   - Implement DELETE /account (no userId path/body param; always acts on req.userId)

2. Backend: implement deletion procedure (single handler)
   - Read users.json, todos.json, sessions.json.
   - Determine if user exists in users.json for req.userId.
   - newTodos = todos filtered to remove records where todo.userId == req.userId.
   - newUsers = users filtered to remove records where user.id == req.userId.
   - newSessions = sessions with all entries removed where sessions[token] == req.userId.
   - Transactional-ish write strategy (recommended):
     - Write newUsers/newTodos/newSessions to temp files (users.json.tmp, todos.json.tmp, sessions.json.tmp).
     - If all temp writes succeed -> rename temp files to the real files.
     - If any temp write fails -> return 500 and do not rename.
   - Response:
     - If user existed and deletion completed -> 200 { message, deletedTodosCount, revokedSessionsCount }.
     - If user did not exist -> return 200 { message: "Account already deleted" } (safe repeat).

3. UI: add Delete account control
   - index.html: add a button with id delete-account-btn (near logout).
   - public/script.js:
     - Show button only when logged in (update setAuth/hideAuthButtons).
     - Hide button when logged out (update clearAuth/showAuthButtons).
     - Add onclick handler:
       - confirm("This will permanently delete your account and todos. Continue?")
       - if confirmed -> call fetchWithAuth(`${API_BASE}/account`, { method: 'DELETE' })
       - On 200 -> clearAuth(); showAuthModal(false)
       - On 401 -> clearAuth(); showAuthModal(false)

4. CSS (optional)
   - public/styles.css: add styles for #delete-account-btn to look destructive (red gradient, hover).

## 6. QA Sequence
1. API manual checks (curl/Postman)
   - Signup -> Login -> create 2+ todos.
   - Call DELETE /account with Authorization header -> expect 200.
   - Verify sessions revoked:
     - Call GET /todos with same token -> expect 401.
   - Verify data cleanup in files:
     - users.json does not contain deleted user.
     - todos.json contains no records with deleted userId.
     - sessions.json contains no tokens mapped to deleted userId.
   - Verify deleted user cannot login again:
     - POST /login with same credentials -> expect 401.
   - Verify unauthenticated deletion rejected:
     - DELETE /account without Authorization -> expect 401.
   - Verify another user is unaffected:
     - Create second user, ensure their todos remain.

2. UI checks
   - Delete account button is hidden while logged out and visible while logged in.
   - Cancel confirmation -> nothing changes.
   - Confirm deletion -> user logged out, todo list hidden, login modal shown.
   - Refresh after deletion -> user remains logged out (localStorage token cleared).

## 7. Risks / Mitigations
- Risk: Partial deletion due to multiple JSON writes
  - Mitigation: temp-file + rename strategy to ensure we only switch to the new state if all writes succeed.
- Risk: Concurrent requests can corrupt JSON state
  - Mitigation: keep synchronous file IO; optionally add an in-process mutex around write operations (nice-to-have).
- Risk: Frontend currently overwrites window.onclick multiple times
  - Mitigation: do not add new global onclick overrides; attach handler directly to delete-account button.

## 8. Acceptance Criteria (Gherkin) mapping
- Delete account successfully removes user and owned todos
  - todoServer.js: DELETE /account filters users.json and todos.json by req.userId
- Deleted user is immediately logged out and redirected
  - public/script.js: on success -> clearAuth(); showAuthModal(false)
- Self-deletion endpoint rejects unauthenticated requests
  - todoServer.js: requireAuth on DELETE /account
- Self-deletion cannot delete another user
  - todoServer.js: no userId parameter; uses req.userId only
- All active sessions/tokens are revoked after deletion
  - todoServer.js: remove all sessions where sessions[token] == req.userId
- Deleted user cannot log in again
  - todoServer.js: /login lookup fails because user removed
- Deletion is transactional (no partial deletion)
  - todoServer.js: temp-file + rename strategy
- Repeated deletion request is handled safely
  - todoServer.js: idempotent 200 when user missing; or 401 after sessions revoked
- UI requires explicit confirmation to proceed
  - public/script.js: confirm() prior to DELETE /account
- Deleted user cannot access todo list
  - todoServer.js: revoked sessions -> requireAuth returns 401 on /todos

## 9. Handoff Summary
- Endpoint added: DELETE /account (Authorization required).
- Server deletes: authenticated user record, all todos owned by that userId, and all sessions mapped to that userId.
- UI adds: Delete account button with confirmation; clears localStorage and returns to Login.
- Primary files to review: todoServer.js, public/script.js, index.html, public/styles.css.