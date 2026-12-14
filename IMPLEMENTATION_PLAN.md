# ToDoApp - Implementation Plan

## 1. Overview
Add an optional due date field to todos and introduce two due-based filters: "Due soon" and "Overdue". This will require updating the backend todo model and /todos filtering logic, plus updating the UI to capture, display, and filter by due dates.

## 2. Inputs & Traceability (Story key and URL)
- Story key: CAP-17
- Story title: Add todo due date field and "Due soon/Overdue" filters
- Story URL: https://soumyarathi57.atlassian.net/browse/CAP-17

## 3. Planned File Edits (real repo paths only)
- todoServer.js
- public/script.js
- index.html
- public/styles.css
- todos.json (seed/backward compatibility verification only; do not rewrite user data)
- README.md (optional: document due date and filters)

## 4. Work Breakdown (outcome mapped to real files)

### 4.1 Backend: dueDate persistence + validation
Outcome: Todos support an optional dueDate that is stored and returned via API.
- todoServer.js
  - Extend todo schema to include dueDate (optional)
  - Update validateTodoInput to allow optional dueDate and reject invalid values
  - POST /todos: accept dueDate from request body and persist it
  - PUT /todos/:id: accept dueDate updates, including clearing/removing it

### 4.2 Backend: dueSoon / overdue filters
Outcome: /todos supports filter=dueSoon and filter=overdue.
- todoServer.js
  - Extend GET /todos filter logic:
    - filter=overdue: dueDate strictly before today (excludes due today)
    - filter=dueSoon: dueDate from today through next N days inclusive
  - Ensure due-based filters exclude todos with no dueDate
  - Keep existing filter values (all/active/completed) and sort behavior working

### 4.3 Frontend: due date input + rendering
Outcome: User can set/edit/clear due date and see it on the todo card.
- index.html
  - Add due date field to Add/Edit modal (input type=date)
- public/script.js
  - openCreateModal: clear due date input
  - openEditModal: populate due date input from todo.dueDate
  - todo-form submit: include dueDate in POST/PUT payload; allow clearing
  - renderTodos: display due date (and optionally a "Due soon"/"Overdue" label for visibility)
- public/styles.css
  - Style due date field in modal and due date text/badge on cards

### 4.4 Frontend: filter UI
Outcome: User can select Due soon and Overdue filters from the existing filter dropdown.
- index.html
  - Add filter select options: Due soon (value dueSoon), Overdue (value overdue)
- public/script.js
  - Confirm currentFilter is sent as filter query param (already implemented); ensure new values pass through

### 4.5 Documentation / regression checks
Outcome: Feature and semantics are documented; old data still works.
- README.md
  - Document dueDate field and the two new filters
- todos.json
  - Verify existing todos without dueDate still render and are excluded from due-based filters

## 5. Implementation Sequence
1. Backend: define dueDate contract
   - Decide on dueDate representation:
     - UI input type=date yields YYYY-MM-DD
     - Normalize and store as an ISO date string or ISO timestamp
   - Ensure backwards compatibility: dueDate optional
2. Backend: validation updates
   - Update validateTodoInput to accept optional dueDate
   - Validation rules:
     - dueDate absent/empty/null -> ok
     - dueDate present -> must parse to a valid date (reject NaN)
3. Backend: persist dueDate
   - POST /todos: accept and store dueDate
   - PUT /todos/:id: accept and store dueDate; allow clearing
4. Backend: implement due filters
   - Introduce helper(s) to compute start-of-today boundaries
   - Implement:
     - overdue: dueDate < startOfToday
     - dueSoon: startOfToday <= dueDate <= startOfToday + N days
   - Ensure todos with no dueDate are excluded
5. Frontend: add modal field
   - Add due date input to index.html modal
   - Wire openCreateModal/openEditModal to set the input value
6. Frontend: send dueDate in requests
   - Include dueDate in JSON payload for POST and PUT
   - If input is blank: send null or omit field (but ensure PUT can clear)
7. Frontend: render due date on cards
   - Display due date consistently (e.g., "Due: YYYY-MM-DD")
8. Frontend: add filter options
   - Add Due soon and Overdue options to filter dropdown
9. Docs update (optional)

## 6. QA Sequence
1. Login and open the Add To-Do modal.
2. Create a todo with due date = today.
   - Verify it displays due date.
   - Verify it appears under filter "Due soon".
3. Create a todo with due date = yesterday.
   - Verify it appears under filter "Overdue".
   - Verify it does not appear under "Due soon".
4. Create a todo with due date within the "Due soon" window (today + k days, 0 <= k <= N).
   - Verify it appears in "Due soon".
5. Create a todo with due date beyond the window.
   - Verify it is excluded from "Due soon".
6. Create a todo with no due date.
   - Verify it appears in All/Active/Completed.
   - Verify it is excluded from Due soon and Overdue.
7. Edit an existing todo to change the due date.
   - Verify persistence after refresh.
8. Edit an existing todo to clear the due date.
   - Verify it is removed from due-based filters.
9. Negative test: submit invalid dueDate payload (via devtools) and confirm server returns 400 and UI surfaces validation feedback.
10. Regression: search, sort, toggle completion, delete continue working.

## 7. Risks / Mitigations
- Risk: Date comparisons behave unexpectedly due to timezone differences.
  - Mitigation: Compare using start-of-day boundaries (today at 00:00) in a single chosen timezone (documented).
- Risk: Existing todos.json entries without dueDate break validation.
  - Mitigation: dueDate remains optional; validateTodoInput must not require it.
- Risk: Single filter param cannot combine due filters with active/completed.
  - Mitigation: Implement dueSoon/overdue as additional values of the existing filter param. If later needed, introduce a separate query param (out of scope for CAP-17).

## 8. Acceptance Criteria (Gherkin) mapping
- Create a todo with a due date and persist/display it
  - todoServer.js (POST /todos), public/script.js (create payload + render), index.html (input)
- Edit a todo to update its due date and persist/display the change
  - todoServer.js (PUT /todos/:id), public/script.js (edit modal + update payload)
- Clear/remove an existing due date from a todo
  - todoServer.js (PUT /todos/:id supports null/empty), public/script.js (submit blank)
- "Overdue" filter shows only todos with due date before today
  - todoServer.js (GET /todos filter=overdue)
- "Overdue" filter excludes todos due today
  - todoServer.js (boundary logic: dueDate < startOfToday)
- "Due soon" filter shows todos due today through next N days (inclusive)
  - todoServer.js (GET /todos filter=dueSoon; inclusive range)
- "Due soon" filter excludes todos due after the window
  - todoServer.js
- Due-based filters exclude todos with no due date
  - todoServer.js (filter predicate checks dueDate exists)
- Invalid due date input is rejected with validation feedback
  - todoServer.js (validation + 400), public/script.js (surface error in modal)
- Completed todos inclusion in due-based filters follows existing filter behavior consistently
  - todoServer.js (document and implement consistent rule), index.html/public/script.js (align UI expectation)

## 9. Handoff Summary
- Backend: Add optional dueDate to todo objects and persist it to todos.json.
- Backend: Add new /todos filter values: dueSoon and overdue.
- Frontend: Add due date field to Add/Edit modal, include dueDate in create/update calls, and display due date on cards.
- Frontend: Add filter dropdown options for Due soon and Overdue.
- Ensure existing todos without dueDate remain functional and are excluded from due-based filters.
