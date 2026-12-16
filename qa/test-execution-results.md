# CAP-20 Test Execution Results

- Story: CAP-20 - Self-service account deletion with user data cleanup
- PR: https://github.com/SoumyaRathi/CodemieCap1-ToDoApp/pull/6
- Branch: CAP-20 (verified equal to PR #6 head)
- Tested commit: `2200406934d8746add82af85a5bc054c06a8b96a` (application code); the new test files `qa/api/cap20-acceptance.test.js` and `qa/e2e/cap20-acceptance.spec.js` were uncommitted working-tree files at run time and are committed together with this report.
- Previous contents of this file (CAP-17 results) remain in git history.

## Environment

- Node v24.21.0, npm 11.19.0, Playwright 1.66.0 (Chromium only), Jest 30 + Supertest
- OS: Windows_NT 10.0.26300 x64

## Commands executed

```
git fetch origin && git checkout CAP-20 && git pull
npm install
npx jest --runInBand --json --outputFile=<tmp>/jest-results.json     # same suite as `npm test` / `npm run test:api`
npm run test:e2e                                                      # playwright test (single chromium project, webServer on :3101)
```

Isolation: API tests point the app at throw-away temp JSON files (`qa/api/setup-env.js`); E2E starts its own server on port 3101 with temp data files (`playwright.config.js`). Repo `users.json`, `todos.json`, `sessions.json` are never read or written. Every test creates a unique timestamp-based user.

## Results

| Suite | Total | Passed | Failed | Skipped | Blocked |
|-------|-------|--------|--------|---------|---------|
| API (Jest + Supertest) | 52 | 52 | 0 | 0 | 0 |
| E2E (Playwright, Chromium) | 26 | 25 | 1 | 0 | 0 |
| **Overall** | **78** | **77** | **1** | **0** | **0** |

Of these, the tests written for this QA phase are 5 API (`cap20-acceptance.test.js`) and 4 E2E (`cap20-acceptance.spec.js`). The remainder are the CAP-17 suites plus the 5 API and 3 E2E tests added during implementation (`account-delete.*`).

## Scenario mapping

| Scenario | Level | Test | Result |
|----------|-------|------|--------|
| 1 Delete removes user + owned todos | API | `cap20-acceptance.test.js` Scenario 1 | PASS (asserts 200, see deviations) |
| 2 Logged out and returned to sign-in | E2E | Scenario 2: after deletion the user is logged out... | PASS |
| 2 Confirmation message visible | E2E | Scenario 2: user sees a confirmation message... | **FAIL** |
| 3 Unauthenticated delete rejected | API | Scenario 3 | PASS |
| 5 + 10 Multi-session revoked | API | Scenarios 5 and 10 | PASS |
| 6 Deleted user cannot log in | API | Scenario 6 | PASS |
| 8 Repeated deletion safe | API | Scenario 8 | PASS (401) |
| 9 Explicit confirmation required | E2E | Scenario 9 | PASS |
| 10 Deleted user cannot reach todos | E2E | Scenario 10 | PASS |

## Failure

`qa/e2e/cap20-acceptance.spec.js:57` - "Scenario 2: user sees a confirmation message that the account was deleted"

```
Error: expect(locator).toBeVisible() failed
Locator: getByText(/account (has been |was )?deleted/i).first()
Expected: visible
Timeout: 3000ms
Error: element(s) not found
```

Root cause (application, not test): in `public/script.js` the delete handler only calls `clearAuth(); showAuthModal(false);` on success. `showAuthModal` hides `#auth-error`, and nothing else renders text, so no confirmation message is ever shown. The approved LLD/plan also specify only `clearAuth(); showAuthModal(false)` and do not define message text, so this is a gap between the QA scenario and the implementation. Nothing was tried to "fix" the test, since weakening the assertion would hide the gap. Application logic was not modified, per the QA constraints. Needs a product decision: add a post-deletion confirmation message, or drop it from the acceptance criteria.

## Deviations from the scenario text (tests assert actual, plan-defined behavior)

- Scenario 1: `DELETE /account` returns **200** with `{message, deletedTodosCount, revokedSessionsCount}`, not 204. The LLD and implementation plan specify 200. Todo cleanup is verified by reading the isolated temp `todos.json`, because once the user is gone no authenticated API can list their todos.
- Scenario 8: a repeated delete with the revoked token returns **401** from `requireAuth` (accepted by the plan), with body `{error: "Unauthorized"}` and no personal data.
- Scenario 6: login returns 401; the response has no `token`/`Set-Cookie` and `sessions.json` does not grow. The app uses an `Authorization` header token, not cookies.

## Notes

- During the earlier review-fix run, 2 CAP-20/CAP-17 E2E tests failed once and passed on every rerun (isolated and full-suite); they did not recur in this run (25/26 passing with only the failure above).
- Artifacts (git-ignored, local only): Playwright HTML report `qa/playwright-report/`, JSON `qa/playwright-results.json`, failure screenshot/trace under `test-results/`.

**QA Status: BLOCKED**
