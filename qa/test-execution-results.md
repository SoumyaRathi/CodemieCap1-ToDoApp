# CAP-20 Test Execution Results

- Story: CAP-20 - Self-service account deletion with user data cleanup
- PR: https://github.com/SoumyaRathi/CodemieCap1-ToDoApp/pull/6
- Branch: CAP-20 (verified equal to PR #6 head)
- Tested commit: `d70ae96df6e8af13184413155af7d1ed2e14545e` plus the uncommitted fix to `public/script.js` (post-deletion confirmation message), which is committed together with this report.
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
| E2E (Playwright, Chromium) | 26 | 26 | 0 | 0 | 0 |
| **Overall** | **78** | **78** | **0** | **0** | **0** |

Of these, the tests written for this QA phase are 5 API (`cap20-acceptance.test.js`) and 4 E2E (`cap20-acceptance.spec.js`). The remainder are the CAP-17 suites plus the 5 API and 3 E2E tests added during implementation (`account-delete.*`).

## Scenario mapping

| Scenario | Level | Test | Result |
|----------|-------|------|--------|
| 1 Delete removes user + owned todos | API | `cap20-acceptance.test.js` Scenario 1 | PASS (asserts 200, see deviations) |
| 2 Logged out and returned to sign-in | E2E | Scenario 2: after deletion the user is logged out... | PASS |
| 2 Confirmation message visible | E2E | Scenario 2: user sees a confirmation message... | PASS (after fix) |
| 3 Unauthenticated delete rejected | API | Scenario 3 | PASS |
| 5 + 10 Multi-session revoked | API | Scenarios 5 and 10 | PASS |
| 6 Deleted user cannot log in | API | Scenario 6 | PASS |
| 8 Repeated deletion safe | API | Scenario 8 | PASS (401) |
| 9 Explicit confirmation required | E2E | Scenario 9 | PASS |
| 10 Deleted user cannot reach todos | E2E | Scenario 10 | PASS |

## Failure and fix

First run (commit d70ae96, before the fix) had 1 failure, `qa/e2e/cap20-acceptance.spec.js:57` - "Scenario 2: user sees a confirmation message that the account was deleted"

```
Error: expect(locator).toBeVisible() failed
Locator: getByText(/account (has been |was )?deleted/i).first()
Expected: visible
Timeout: 3000ms
Error: element(s) not found
```

Root cause (application, not test): the delete handler in `public/script.js` only called `clearAuth(); showAuthModal(false);` on success. `showAuthModal` hides `#auth-error`, so nothing told the user the account was gone.

Fix: after a successful `DELETE /account` (response ok, not the 401 path) the handler fills `#auth-error` with "Your account has been deleted." and shows it, the same message area the signup flow already uses. The test was not changed. Re-run: the test passes; API 52/52; E2E 26/26 on the final full run.

## Deviations from the scenario text (tests assert actual, plan-defined behavior)

- Scenario 1: `DELETE /account` returns **200** with `{message, deletedTodosCount, revokedSessionsCount}`, not 204. The LLD and implementation plan specify 200. Todo cleanup is verified by reading the isolated temp `todos.json`, because once the user is gone no authenticated API can list their todos.
- Scenario 8: a repeated delete with the revoked token returns **401** from `requireAuth` (accepted by the plan), with body `{error: "Unauthorized"}` and no personal data.
- Scenario 6: login returns 401; the response has no `token`/`Set-Cookie` and `sessions.json` does not grow. The app uses an `Authorization` header token, not cookies.

## Notes

- Intermittent flake, not caused by CAP-20: in some full E2E runs a different test fails with a timeout and passes when rerun alone. Seen in the earlier review-fix run (2 tests) and in the first post-fix run (`due-date.spec.js:145`, `toBeHidden` timeout). Each passed in isolation and in the next full run; the final recorded full run is 26/26. The cause was not investigated and is worth a follow-up.
- Artifacts (git-ignored, local only): Playwright HTML report `qa/playwright-report/`, JSON `qa/playwright-results.json`, failure screenshots/traces under `test-results/`.

**QA Status: PASS**
