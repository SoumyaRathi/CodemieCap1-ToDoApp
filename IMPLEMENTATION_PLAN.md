# ToDoApp - Implementation Plan

## 1. Overview
This plan implements CAP-16: add an optional due date to todo items across the API, persistence layer (todos.json), and UI (create/edit + display). The change is backward compatible: existing todos without a due date remain valid and continue to render and behave normally.

Scope is limited to planning and documentation for the implementation. No production code is delivered in this phase.

## 2. Inputs & Traceability (Story key and URL)
- Story: CAP-16 - Add due date to todos (UI + API)
- URL: https://soumyarathi57.atlassian.net/browse/CAP-16

## 3. Planned File Edits (real repo paths only)
- todoServer.js
- public/script.js
- index.html
- public/styles.css
- (optional docs) README.md

## 4. Work Breakdown (outcome mapped to real files)
### 4.1 Add dueDate field to todo model (optional)
- File: todoServer.js
- Outcome:
  - Accept dueDate on POST /todos and PUT /todos/:id
  - Persist dueDate to todos.json
  - Return dueDate in GET responses (list and single)
  - Allow clearing dueDate by sending null/empty string

### 4.2 Server-side validation for dueDate
- File: todoServer.js
- Outcome:
  - Reject invalid dueDate format with HTTP 400 and a clear validation error message
  - Keep title/description/completed validation unchanged

### 4.3 UI: capture and display due date
- Files: index.html, public/script.js, public/styles.css
- Outcome:
  - Create/Edit modal includes a Due date input (type=date) for logged-in users
  - Todo cards display due date when present; hide when not present
  - UI prevents submit when the due date input is invalid (and shows a message in the modal)

### 4.4 Optional: sorting enhancement (only if desired within CAP-16 scope)
- Files: todoServer.js, index.html, public/script.js
- Outcome:
  - (If required) add sort=dueDate for GET /todos and UI dropdown option
  - If not required by CAP-16 acceptance criteria, defer

## 5. Implementation Sequence
1. Backend: define dueDate representation and validation rules in todoServer.js
   - Representation: store as ISO date string (YYYY-MM-DD) or full ISO datetime. Prefer YYYY-MM-DD for UI date input compatibility.
   - Validation: accept undefined (missing) and null/"" (clear). When provided as a string, validate either:
     - Strict YYYY-MM-DD format, and Date.parse(date + "T00:00:00Z") is valid, or
     - Strict ISO 8601 datetime string, if current API uses timestamps (createdAt/updatedAt are ISO).
2. Backend: extend validateTodoInput to also validate dueDate (optional field)
   - Keep existing required checks for title/description/completed.
3. Backend: update POST /todos to read dueDate from req.body and persist it.
4. Backend: update PUT /todos/:id to update/clear dueDate
   - Clearing rule: if req.body.dueDate is null or "" then set stored dueDate to undefined/null (choose one and be consistent).
5. Frontend: update index.html modal to include a due date form control
   - Add a labeled field near title/description.
6. Frontend: update public/script.js
   - When opening create/edit modal, initialize due date field (blank for create; existing value for edit).
   - On submit, include dueDate in request body (omit if blank for create; send null/"" to clear in edit based on UX decision).
   - Render due date in cards: add a small row like "Due: 2026-12-31" and style it.
   - Add basic UI validation feedback in the modal (avoid alert).
7. CSS: add minimal styling for due date display and modal input alignment.
8. Docs (optional): update README.md feature list to mention due dates.

## 6. QA Sequence
### 6.1 API verification (manual / Postman / curl)
1. Login, capture token.
2. Create todo with dueDate
   - POST /todos with {title, description, completed:false, dueDate:"2026-12-31"}
   - Expect 201 and response includes dueDate.
3. Create todo without dueDate
   - POST /todos with no dueDate
   - Expect 201 and response omits dueDate or returns null (as designed).
4. Update todo set/change dueDate
   - PUT /todos/:id with dueDate changed
   - Expect 200 and dueDate updated.
5. Clear dueDate
   - PUT /todos/:id with dueDate:null (or "")
   - Expect 200 and dueDate absent/null.
6. Invalid dueDate rejected
   - POST /todos with dueDate:"31-12-2026"
   - Expect 400 and error message indicating invalid due date format.
7. Regression: GET /todos returns existing todos without dueDate without error.

### 6.2 UI verification (manual)
1. Login and open Add To-Do modal.
2. Set due date and create todo -> ensure due date appears on card.
3. Edit a todo -> ensure due date field is prefilled when present.
4. Clear due date in edit -> ensure due date disappears from card after save.
5. Try invalid date entry (where possible) -> ensure UI shows an inline error and does not submit.

## 7. Risks / Mitigations
- Risk: Date parsing differences (timezone, Date.parse quirks)
  - Mitigation: validate with strict regex for YYYY-MM-DD and store exactly that string (date-only) to avoid timezone shifts.
- Risk: Backward compatibility with todos.json entries without dueDate
  - Mitigation: treat dueDate as optional everywhere; avoid assumptions in render and validation.
- Risk: UI and API disagree on clear semantics (null vs empty vs missing)
  - Mitigation: define and document one rule: missing means "no change" (for PUT) or "no due date" (for POST); null/"" means clear.
- Risk: Sorting/filtering may be requested later
  - Mitigation: keep implementation extensible; consider adding sort=dueDate only if explicitly required.

## 8. Acceptance Criteria (Gherkin) mapping
- AC: Create todo with valid due date persists and is returned
  - Backend: POST /todos stores dueDate in todoServer.js
  - UI: submit includes dueDate in public/script.js
- AC: Create todo without due date remains supported (backward compatible)
  - Backend: dueDate optional in validateTodoInput in todoServer.js
  - UI: due date field optional in index.html/public/script.js
- AC: Update existing todo to add/change due date persists and is returned
  - Backend: PUT /todos/:id updates dueDate in todoServer.js
  - UI: edit modal prefill + submit in public/script.js
- AC: Clear due date on an existing todo (set to null/empty) removes it from responses/UI
  - Backend: PUT /todos/:id handles null/"" -> clears dueDate
  - UI: allow blanking the field and ensure rendering hides due date
- AC: API rejects invalid due date format with a validation error
  - Backend: dueDate validation in validateTodoInput (todoServer.js) and 400 response
- AC: UI allows user to select/set a due date and displays it in todo list/item view
  - UI: date input in index.html; render in public/script.js; style in public/styles.css
- AC: UI validation prevents submitting an invalid due date and shows an error message
  - UI: input validity check and inline error element in public/script.js + index.html
- AC: Retrieving existing todos without due dates still works and does not error
  - Backend: GET endpoints unchanged except to pass through dueDate if present
  - UI: conditional rendering of due date

## 9. Handoff Summary
- Add optional dueDate field to todo model, persisted in todos.json and returned via API.
- UI adds a due date selector in the create/edit modal and displays due date on todo cards when present.
- Validation implemented on both API (format checks) and UI (prevent invalid submission).
- No breaking changes: existing todos without dueDate remain valid.
