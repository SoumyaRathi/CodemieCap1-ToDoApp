# ToDoApp - Implementation Plan

## 1. Overview
Implement a self-service "Delete Account" workflow.

A signed-in user can request account deletion by confirming their password. On success, the backend deletes the user record and all user-owned todos, invalidates all active sessions for that user, and the frontend logs the user out (clears token and returns to login).

## 2. Inputs & Traceability (Story key and URL)
- Story: CAP-19
- URL: https://soumyarathi57.atlassian.net/browse/CAP-19
- Summary: Implement "Delete Account" workflow for ToDoApp (self-service account closure)

## 3. Planned File Edits (real repo paths only)
- todoServer.js
- index.html
- public/script.js
- public/styles.css

## 4. Work Breakdown (outcome mapped to real files)
- Backend: Add delete-account API endpoint protected by auth and password confirmation -> todoServer.js
- Backend: Delete user-owned todos and user record; invalidate all tokens for that user -> todoServer.js
- Frontend: Add "Delete Account" affordance (button/menu) -> index.html
- Frontend: Add modal confirmation, password input, and submit handler -> public/script.js
- Frontend: Add styling for danger action and modal/error states -> public/styles.css

## 5. Implementation Sequence
1. Backend prep (todoServer.js)
   - Add helper invalidateSessionsForUser(userId)
     - Read sessions.json
     - Remove every token where sessions[token] === userId
     - Write sessions.json
   - Add helper to delete user-owned todos
     - Read todos.json
     - Filter out records with todo.userId === userId
     - Write todos.json

2. Add API endpoint (todoServer.js)
   - Endpoint: POST /account/delete
   - Auth: requireAuth middleware
   - Input: JSON body { "password": "..." }
   - Logic:
     - Reject missing password with 400
     - Load users.json and locate current user by req.userId
     - Verify password using hashPassword(password)
       - Wrong password -> 403
     - Prepare updated data sets in memory:
       - newUsers = users without req.userId
       - newTodos = todos without req.userId
       - newSessions = sessions with all tokens for req.userId removed
     - Persist changes
       - Best-effort atomic approach: write via temp files + rename, or attempt rollback on failure
     - Response:
       - 200 { message: "Account deleted" }
       - Also ensure token(s) become invalid immediately (sessions.json updated)
   - Security constraints:
     - Ignore any userId in request payload (do not accept userId param)
     - Only delete authenticated user derived from token

3. Frontend UI (index.html, public/script.js)
   - Add a "Delete Account" button shown only when logged in (danger styling)
   - Add a modal dialog containing:
     - Password input
     - Cancel button
     - Confirm delete button
     - Inline error message container
   - Wire JS:
     - Open/close modal
     - On confirm:
       - fetchWithAuth(`${API_BASE}/account/delete`, {
           method: 'POST',
           headers: { 'Content-Type': 'application/json' },
           body: JSON.stringify({ password })
         })
       - If 200: clearAuth(); showAuthModal(false)
       - If 403: show inline "Incorrect password" error
       - If 401: clearAuth(); showAuthModal(false)

## 6. QA Sequence
1. API checks (manual)
   - POST /account/delete without Authorization -> 401
   - POST /account/delete with Authorization and missing password -> 400
   - POST /account/delete with Authorization and wrong password -> 403 and no data removed
   - POST /account/delete with Authorization and correct password -> 200

2. Data checks
   - users.json: deleted user removed
   - todos.json: no todos remain with deleted userId
   - sessions.json: no tokens remain mapped to deleted userId

3. UI checks
   - Delete Account button visible only when authenticated
   - Cancel closes modal with no side effects
   - Wrong password shows inline error, user remains logged in
   - Success logs user out and returns to login modal; further /todos calls return 401

## 7. Risks / Mitigations
- Risk: Multi-file deletion is not atomic (users.json, todos.json, sessions.json)
  - Mitigation: compute updates first; write using temp file + rename pattern for best-effort atomic replace
  - Mitigation: if any write fails, return 500 and attempt rollback to original content
- Risk: Concurrency / overlapping writes
  - Mitigation: keep synchronous writes (existing pattern) and minimize read/write window
- Risk: UX for destructive action
  - Mitigation: modal + password confirmation + danger styling

## 8. Acceptance Criteria (Gherkin) mapping
- User can access Delete Account option from settings
  - index.html: add entry point
  - public/script.js: show/hide based on auth

- Deleting account requires password confirmation
  - public/script.js: password input
  - todoServer.js: verify password hash

- Successful deletion removes user account and all user-owned todos
  - todoServer.js: remove user from users.json; filter todos.json by userId

- After successful deletion, user is logged out and redirected
  - public/script.js: clearAuth() and showAuthModal(false)

- Incorrect password prevents deletion
  - todoServer.js: return 403
  - public/script.js: inline error

- Unauthenticated request cannot delete an account
  - todoServer.js: requireAuth returns 401

- User cannot delete another user's account by tampering with request payload
  - todoServer.js: only uses req.userId from token

- Deletion is atomic when dependent record deletion fails
  - todoServer.js: best-effort temp file + rename and/or rollback strategy

- Session/token is invalidated after deletion
  - todoServer.js: remove all sessions for that user

## 9. Handoff Summary
- Backend: add POST /account/delete with password confirmation.
- Backend: delete user, delete all user todos, invalidate all tokens for that user.
- Frontend: add Delete Account UI and modal; handle success/failure; logout locally on success.