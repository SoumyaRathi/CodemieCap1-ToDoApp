# CAP-17 QA Test Execution Results

## Environment
- Date/time (run): 2026-12-14T16:47:31.509Z
- OS: Windows_NT 10.0.26300 (win32 x64)
- Node: v24.21.0
- npm: 11.19.0
- Playwright: Version 1.66.0 (Chromium)
- Jest: 30.5.2
- Branch: CAP-17
- PR: #3 - https://github.com/SoumyaRathi/CodemieCap1-ToDoApp/pull/3
- Tested commit SHA (git rev-parse HEAD at run time): 1a49c19a6ca365c34f6e9d5f70bd4310b336b4d6
  - The test harness files and the small testability change in todoServer.js (env-driven PORT / data-file paths, listen only when run directly) were uncommitted in the working tree during the run and are committed in the QA commit that follows this SHA.

## Setup and commands executed
```
git fetch origin
git checkout CAP-17
git pull --ff-only
npm install --save-dev jest @playwright/test
npx playwright install chromium
npm install
npx jest --runInBand --verbose --json        # captured for the test list below
npm run test:api                              # jest --runInBand
npm run test:e2e                              # playwright test
```

## Data isolation
- API tests: jest setup (qa/api/setup-env.js) points TODOS_FILE / USERS_FILE / SESSIONS_FILE at a temp directory; real todos.json, users.json and sessions.json are untouched.
- E2E: Playwright starts `node todoServer.js` on port 3101 with temp data files, then stops it; temp data is deleted in global teardown.
- Every test signs up its own unique user through the real /signup and /login (API tests) or the real UI (E2E).

## Results
| Suite | Total | Passed | Failed | Skipped | Blocked |
|---|---|---|---|---|---|
| API (Jest + Supertest) | 42 | 42 | 0 | 0 | 0 |
| E2E (Playwright + Chromium) | 19 | 19 | 0 | 0 | 0 |
| **Overall** | 61 | 61 | 0 | 0 | 0 |

### API tests (total 42 / passed 42 / failed 0 / skipped 0 / blocked 0)
- [PASS] CAP-17 AC1: due date field > create todo with dueDate returns 201 and persists it
- [PASS] CAP-17 AC1: due date field > create todo without dueDate stores no due date
- [PASS] CAP-17 AC1: due date field > create todo with null or empty dueDate is treated as no due date
- [PASS] CAP-17 AC1: due date field > update dueDate via PUT changes and persists it
- [PASS] CAP-17 AC1: due date field > set dueDate on a todo that had none via PUT
- [PASS] CAP-17 AC1: due date field > clear dueDate via PUT with null removes it and persists
- [PASS] CAP-17 AC1: due date field > clear dueDate via PUT with empty string removes it
- [PASS] CAP-17 AC1: due date field > cleared dueDate todo no longer appears in due-based filters
- [PASS] CAP-17 AC1: due date field > PUT without dueDate field leaves the existing due date unchanged
- [PASS] CAP-17 AC1: dueDate validation > POST rejects invalid dueDate (malformed text) with 400 and clear message
- [PASS] CAP-17 AC1: dueDate validation > POST rejects invalid dueDate (wrong separator / order) with 400 and clear message
- [PASS] CAP-17 AC1: dueDate validation > POST rejects invalid dueDate (missing zero padding) with 400 and clear message
- [PASS] CAP-17 AC1: dueDate validation > POST rejects invalid dueDate (impossible date 2026-02-30) with 400 and clear message
- [PASS] CAP-17 AC1: dueDate validation > POST rejects invalid dueDate (non-leap Feb 29) with 400 and clear message
- [PASS] CAP-17 AC1: dueDate validation > POST rejects invalid dueDate (day 31 in 30-day month) with 400 and clear message
- [PASS] CAP-17 AC1: dueDate validation > POST rejects invalid dueDate (month 13) with 400 and clear message
- [PASS] CAP-17 AC1: dueDate validation > POST rejects invalid dueDate (month 00) with 400 and clear message
- [PASS] CAP-17 AC1: dueDate validation > POST rejects invalid dueDate (day 00) with 400 and clear message
- [PASS] CAP-17 AC1: dueDate validation > POST rejects invalid dueDate (datetime string) with 400 and clear message
- [PASS] CAP-17 AC1: dueDate validation > POST rejects invalid dueDate (number) with 400 and clear message
- [PASS] CAP-17 AC1: dueDate validation > POST rejects invalid dueDate (boolean) with 400 and clear message
- [PASS] CAP-17 AC1: dueDate validation > POST rejects invalid dueDate (object) with 400 and clear message
- [PASS] CAP-17 AC1: dueDate validation > PUT rejects invalid dueDate with 400 and leaves the todo unchanged
- [PASS] CAP-17 AC1: dueDate validation > valid edge dates are accepted (leap day, year end)
- [PASS] CAP-17 AC1: dueDate validation > missing title still returns generic 400 (existing validation unchanged)
- [PASS] CAP-17 AC2: Overdue filter > overdue returns only todos strictly before today; excludes today, tomorrow and no-due-date
- [PASS] CAP-17 AC2: Overdue filter > overdue excludes the default welcome todo that has no due date
- [PASS] CAP-17 AC2: Due soon filter (default N = 7) > due soon includes today through today+7 inclusive and excludes beyond the window
- [PASS] CAP-17 AC2: Due soon filter (default N = 7) > due soon and overdue never overlap
- [PASS] CAP-17 AC2: Due soon window uses configured N when present > DUE_SOON_DAYS=3 makes the window today..today+3 inclusive
- [PASS] CAP-17 AC2: Due soon window uses configured N when present > invalid DUE_SOON_DAYS="abc" falls back to 7
- [PASS] CAP-17 AC2: Due soon window uses configured N when present > invalid DUE_SOON_DAYS="-2" falls back to 7
- [PASS] CAP-17 AC2: Due soon window uses configured N when present > invalid DUE_SOON_DAYS="2.5" falls back to 7
- [PASS] CAP-17 AC2: Due soon window uses configured N when present > invalid DUE_SOON_DAYS="" falls back to 7
- [PASS] CAP-17 AC2: completed todos in due-based filters (consistent with existing behavior) > completed overdue todo is still listed by overdue, same as it is listed by the All view
- [PASS] CAP-17 AC2: completed todos in due-based filters (consistent with existing behavior) > completed due-soon todo is still listed by due soon
- [PASS] CAP-17: regression of existing behavior > filter=active and filter=completed still work when some todos have a dueDate
- [PASS] CAP-17: regression of existing behavior > empty filter value and filter=all return every todo
- [PASS] CAP-17: regression of existing behavior > search and sort still work together with due-based filters
- [PASS] CAP-17: regression of existing behavior > CRUD cycle: create, toggle, delete still works with dueDate present
- [PASS] CAP-17: regression of existing behavior > due-based filters only return the requesting user's todos
- [PASS] CAP-17: regression of existing behavior > due-based filters require authentication

### E2E tests (total 19 / passed 19 / failed 0 / skipped 0 / blocked 0)
- [PASS] sign up and log in through the UI lists the welcome todo without a due date
- [PASS] create a todo with a due date in the modal and see it on the card
- [PASS] create a todo without a due date shows no due date line
- [PASS] add modal opens with an empty due date and no error
- [PASS] edit a todo to change its due date and see the new date
- [PASS] add a due date to an existing todo that had none
- [PASS] clear the due date in the edit modal and see it removed from the card
- [PASS] filter dropdown offers Due soon and Overdue
- [PASS] Due soon shows today through today+7 and excludes overdue, beyond-window and no-due-date todos
- [PASS] Overdue shows only todos before today and excludes today, future and no-due-date todos
- [PASS] Overdue with nothing overdue shows the empty state
- [PASS] clearing a due date removes the todo from the Overdue filter
- [PASS] switching back to All shows every todo again
- [PASS] completed overdue todo stays listed under Overdue, consistent with the All view
- [PASS] server 400 for an impossible date shows the error in #todo-form-error and keeps the modal open
- [PASS] server 400 on edit shows the error and keeps the existing todo unchanged
- [PASS] client-side format check shows an error without closing the modal
- [PASS] error is hidden again after fixing the date and saving
- [PASS] Active and Completed filters still work when todos have due dates

## Failures
None. No failed, skipped or blocked tests in this run.

## Notes on AC coverage
- "Completed todos should not appear ... unless the current UI already includes completed items in list filters": the app's existing list filters do not exclude completed todos from the All view, and the implementation keeps completed todos in Due soon / Overdue. Tests assert this consistency (API and E2E).
- "N = existing configured default if present, otherwise 7": the repo had no configured default before CAP-17; the implementation reads the DUE_SOON_DAYS env var with a fallback of 7. Tests cover the default of 7, DUE_SOON_DAYS=3, and invalid values falling back to 7.
- Invalid dates cannot be typed into a native date input, so the E2E validation tests switch the input to a text field to submit values like 2026-02-30 to the real server.
- Jira CAP-17 Acceptance Criteria scenarios were not present in the Jira description at review time; tests are mapped to the AC text supplied in the QA request.

## Evidence (final CLI output)
### Jest
```
Test Suites: 1 passed, 1 total
Tests:       42 passed, 42 total
Snapshots:   0 total
Time:        1.322 s, estimated 2 s
Ran all test suites.
```
### Playwright
```
Running 19 tests using 1 worker
  19 passed (1.2m)
```
- Playwright HTML report (generated locally, not committed): qa/playwright-report/index.html
- Raw JSON results (generated locally, not committed): qa/playwright-results.json

QA Status: PASS
