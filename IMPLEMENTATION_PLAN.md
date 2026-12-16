# ToDoApp - Implementation Plan

## 1. Overview
Implement a “Delete account” flow that lets an authenticated user permanently delete their account and all associated data (todos). The flow must include a confirmation step, backend validation and authorization, cascading deletion of user-owned resources, and a safe UX that logs the user out and redirects them appropriately.

## 2. Inputs & Traceability (Story key and URL)
- Story key: CAP-18
- Story title: Delete account flow
- Story URL: https://soumyarathi57.atlassian.net/browse/CAP-18

## 3. Planned File Edits (real repo paths only)
- server.js (or auth server file handling users/session; confirm actual filename)
- todoServer.js (if todos are served from separate server/module; confirm actual filename)
- public/script.js
- index.html
- public/styles.css
- users.json (or user storage file; ensure backward compatibility; do not rewrite user data)
- todos.json (ensure user-owned todos are removed upon account deletion; do not rewrite unrelated user data)
- README.md (optional: document delete account behavior)

## 4. Work Breakdown (outcome mapped to real files)

### 4.1 Backend: Delete account endpoint + authorization
Outcome: Provide a protected endpoint that deletes the currently logged-in user.
- server.js (or auth server file)
  - Add `DELETE /account` endpoint (or `DELETE /users/me`)
  - Authenticate request via existing session/cookie/JWT middleware
  - Ensure the endpoint deletes only the authenticated user (no userId in body/query)
  - Return a clear response:
    - 204 No Content on success (preferred) or 200 with JSON message
    - 401 if not authenticated
  - Invalidate the user session after deletion:
    - Clear cookie / destroy session store entry

### 4.2 Backend: Cascade delete user-owned todos
Outcome: All todos belonging to the user are deleted along with the account.
- todoServer.js (or wherever todos are persisted)
  - Ensure todo objects have a user ownership field (e.g., `userId`, `username`, or similar). If missing, align with existing auth model.
  - Implement a reusable function to delete all todos for a given user identifier
  - `DELETE /account` should:
    - Delete user record from users store
    - Delete all related todos from todos store
    - Persist both stores safely
  - Ensure this is atomic-ish for file-based storage:
    - Write updated JSON deterministically
    - Prefer writing users + todos sequentially and handle failures gracefully

### 4.3 Backend: Validation, safety, and idempotency
Outcome: The endpoint behaves safely with clear errors and no partial states.
- server.js / todoServer.js
  - If user is not found (e.g., already deleted), return 404 or treat as success only if already logged out (decide and document)
  - If file write fails, return 500 and do not clear session unless deletion succeeded
  - Reject attempts without authentication (401)
  - Log server-side errors with enough context (but avoid logging secrets)

### 4.4 Frontend: Delete account UI entry point
Outcome: User can initiate delete account from the UI.
- index.html
  - Add a “Delete account” button/link in an appropriate authenticated-only area (e.g., profile/menu/settings section)
  - Add a confirmation modal (separate from todo modal) with:
    - Warning copy: irreversible, deletes todos
    - Confirmation input (optional but recommended): type `DELETE` or the username
    - Confirm and Cancel buttons
- public/styles.css
  - Style the delete account button as destructive
  - Style modal warning state (e.g., red header/border)
  - Ensure accessibility (focus states, readable contrast)

### 4.5 Frontend: Delete account request + logout/redirect
Outcome: Deleting account calls API, handles errors, and resets UI state.
- public/script.js
  - Wire “Delete account” button to open the delete modal
  - Validate the confirmation input client-side (if implemented)
  - On confirm:
    - Call `fetch('/account', { method: 'DELETE' })` (or the chosen route)
    - Handle responses:
      - Success: clear local UI state (todos list, user info), close modal
      - Redirect to login/home screen; or reload the page to ensure clean state
      - If there is an explicit logout endpoint, either call it or rely on server session invalidation
    - Error handling:
      - 401: redirect to login
      - 500: display error message in modal
  - Ensure pending state:
    - Disable confirm button while request is in flight
    - Prevent double-submissions

### 4.6 Regression & compatibility checks
Outcome: Existing functionality remains intact.
- Ensure:
  - Creating/editing/toggling/deleting todos still works for non-deleted accounts
  - Logging in/out still works
  - After account deletion:
    - User cannot access protected endpoints
    - Todos are not returned for deleted user
  - Existing JSON files remain readable; no schema-breaking changes

## 5. Implementation Sequence
1. Confirm current auth/session model and where user identity is stored (server.js vs todoServer.js).
2. Define the delete-account API route and response contract.
3. Implement backend deletion:
   - Delete user record
   - Delete all user-owned todos
   - Persist changes
   - Destroy session / clear auth cookie
4. Add frontend UI:
   - Delete account button entry point
   - Confirmation modal with irreversible warning
5. Wire frontend logic to call the endpoint, handle success/errors, and reset/redirect.
6. Add/update docs (optional).

## 6. QA Sequence
1. Login as a user with multiple todos.
2. Open Delete account modal and cancel.
   - Verify no changes.
3. Confirm deletion with correct confirmation input (if required).
   - Verify account is deleted.
   - Verify todos are deleted.
   - Verify user is logged out and redirected to login/home.
4. Refresh the page.
   - Verify the user is not logged in.
5. Attempt to login with deleted credentials.
   - Verify login fails (expected behavior per existing auth rules).
6. Verify API access:
   - `GET /todos` returns 401/empty appropriately when not authenticated.
7. Negative tests:
   - Attempt `DELETE /account` without being logged in => 401.
   - Simulate server failure (file permission / write error) => UI shows error; session not cleared if deletion failed.
8. Regression:
   - Another user’s account and todos remain unaffected.

## 7. Risks / Mitigations
- Risk: Partial deletion (user deleted but todos remain, or vice versa) due to file write errors.
  - Mitigation: Perform operations in a controlled order, only clear session on full success, and handle errors robustly.
- Risk: Missing ownership field on todos prevents correct cascade deletion.
  - Mitigation: Align with existing auth model; if ownership is implicit, formalize it minimally and maintain backward compatibility.
- Risk: UI state inconsistencies after deletion (stale todos displayed).
  - Mitigation: Clear in-memory state and force reload/redirect on success.
- Risk: Users accidentally delete accounts.
  - Mitigation: Strong confirmation modal, destructive styling, optional typed confirmation.

## 8. Acceptance Criteria (Gherkin) mapping
- Delete account removes the user and all their todos
  - server.js (DELETE /account), todoServer.js (cascade delete), persistence to JSON
- Delete account requires authentication
  - server.js middleware/route protection
- Delete account logs the user out
  - server.js session invalidation + frontend redirect
- UI provides clear confirmation and warning
  - index.html modal + public/styles.css styling
- Errors are surfaced to the user
  - public/script.js error handling and messaging

## 9. Handoff Summary
- Backend: Add protected `DELETE /account` (or `DELETE /users/me`) to delete the authenticated user, invalidate session, and cascade delete all user-owned todos.
- Frontend: Add a destructive “Delete account” entry point with a confirmation modal, call the delete endpoint, and on success clear UI state and redirect/log out.
- Data integrity: Ensure user deletion does not affect other users and that todos are removed only for the deleted account, preserving backward compatibility for existing JSON data.