const { test, expect } = require('@playwright/test');

const pad = (n) => String(n).padStart(2, '0');
function dayOffset(n) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

let counter = 0;

// Real UI signup followed by real UI login
async function signUpAndLogin(page) {
  const email = `e2e${Date.now()}-${++counter}-${Math.random().toString(36).slice(2, 7)}@example.com`;
  await page.goto('/');
  await expect(page.locator('#auth-modal')).toBeVisible();
  await page.click('#auth-toggle-link');
  await page.fill('#auth-name', 'E2E User');
  await page.fill('#auth-email', email);
  await page.fill('#auth-password', 'Passw0rd!');
  await page.click('#auth-submit-btn');
  await expect(page.locator('#auth-error')).toHaveText('Signup successful! Please login.');
  await page.fill('#auth-email', email);
  await page.fill('#auth-password', 'Passw0rd!');
  await page.click('#auth-submit-btn');
  await expect(page.locator('#auth-modal')).toBeHidden();
  await expect(page.locator('#add-todo-btn')).toBeVisible();
  await expect(page.locator('.output', { hasText: 'Welcome to your To-Do List!' })).toBeVisible();
}

const card = (page, title) => page.locator('.output').filter({ hasText: title });

async function addTodoViaUi(page, title, dueDate) {
  await page.click('#add-todo-btn');
  await expect(page.locator('#edit-modal')).toBeVisible();
  await page.fill('#edit-title', title);
  await page.fill('#edit-desc', 'e2e description');
  if (dueDate) await page.fill('#edit-dueDate', dueDate);
  await page.click('#save-edit-btn');
  await expect(page.locator('#edit-modal')).toBeHidden();
  await expect(card(page, title)).toBeVisible();
}

// Seed data through the real API using the token the UI stored after login
async function seedViaApi(page, todos) {
  const token = await page.evaluate(() => localStorage.getItem('token'));
  for (const t of todos) {
    const res = await page.request.post('/todos', {
      headers: { Authorization: token },
      data: { description: 'seeded', completed: false, ...t },
    });
    expect(res.status()).toBe(201);
  }
}

async function visibleTitles(page) {
  return (await page.locator('.output #title').allTextContents()).sort();
}

async function selectFilter(page, label) {
  await page.selectOption('#filter-select', { label });
}

async function openEdit(page, title) {
  await card(page, title).getByRole('button', { name: 'Edit' }).click();
  await expect(page.locator('#edit-modal')).toBeVisible();
}

test.describe('CAP-17 UI: due date field', () => {
  test('sign up and log in through the UI lists the welcome todo without a due date', async ({ page }) => {
    await signUpAndLogin(page);
    await expect(card(page, 'Welcome to your To-Do List!').locator('.todo-dueDate')).toHaveCount(0);
  });

  test('create a todo with a due date in the modal and see it on the card', async ({ page }) => {
    await signUpAndLogin(page);
    const due = dayOffset(4);
    await addTodoViaUi(page, 'E2E with due', due);
    await expect(card(page, 'E2E with due').locator('.todo-dueDate')).toContainText(due);
    await page.reload();
    await expect(card(page, 'E2E with due').locator('.todo-dueDate')).toContainText(due);
  });

  test('create a todo without a due date shows no due date line', async ({ page }) => {
    await signUpAndLogin(page);
    await addTodoViaUi(page, 'E2E no due');
    await expect(card(page, 'E2E no due').locator('.todo-dueDate')).toHaveCount(0);
  });

  test('add modal opens with an empty due date and no error', async ({ page }) => {
    await signUpAndLogin(page);
    await page.click('#add-todo-btn');
    await expect(page.locator('#edit-dueDate')).toHaveValue('');
    await expect(page.locator('#todo-form-error')).toBeHidden();
  });

  test('edit a todo to change its due date and see the new date', async ({ page }) => {
    await signUpAndLogin(page);
    const first = dayOffset(2);
    const second = dayOffset(11);
    await addTodoViaUi(page, 'E2E edit due', first);
    await openEdit(page, 'E2E edit due');
    await expect(page.locator('#edit-dueDate')).toHaveValue(first);
    await page.fill('#edit-dueDate', second);
    await page.click('#save-edit-btn');
    await expect(page.locator('#edit-modal')).toBeHidden();
    await expect(card(page, 'E2E edit due').locator('.todo-dueDate')).toContainText(second);
    await page.reload();
    await expect(card(page, 'E2E edit due').locator('.todo-dueDate')).toContainText(second);
  });

  test('add a due date to an existing todo that had none', async ({ page }) => {
    await signUpAndLogin(page);
    const due = dayOffset(3);
    await addTodoViaUi(page, 'E2E add later');
    await openEdit(page, 'E2E add later');
    await page.fill('#edit-dueDate', due);
    await page.click('#save-edit-btn');
    await expect(card(page, 'E2E add later').locator('.todo-dueDate')).toContainText(due);
  });

  test('clear the due date in the edit modal and see it removed from the card', async ({ page }) => {
    await signUpAndLogin(page);
    await addTodoViaUi(page, 'E2E clear due', dayOffset(5));
    await expect(card(page, 'E2E clear due').locator('.todo-dueDate')).toHaveCount(1);
    await openEdit(page, 'E2E clear due');
    await page.fill('#edit-dueDate', '');
    await page.click('#save-edit-btn');
    await expect(page.locator('#edit-modal')).toBeHidden();
    await expect(card(page, 'E2E clear due').locator('.todo-dueDate')).toHaveCount(0);
    await page.reload();
    await expect(card(page, 'E2E clear due')).toBeVisible();
    await expect(card(page, 'E2E clear due').locator('.todo-dueDate')).toHaveCount(0);
  });
});

test.describe('CAP-17 UI: Due soon / Overdue filters', () => {
  test('filter dropdown offers Due soon and Overdue', async ({ page }) => {
    await signUpAndLogin(page);
    const options = await page.locator('#filter-select option').evaluateAll((els) => els.map((e) => [e.value, e.textContent.trim()]));
    expect(options).toEqual(expect.arrayContaining([['dueSoon', 'Due soon'], ['overdue', 'Overdue']]));
  });

  test('Due soon shows today through today+7 and excludes overdue, beyond-window and no-due-date todos', async ({ page }) => {
    await signUpAndLogin(page);
    await seedViaApi(page, [
      { title: 'F yesterday', dueDate: dayOffset(-1) },
      { title: 'F today', dueDate: dayOffset(0) },
      { title: 'F in 7 days', dueDate: dayOffset(7) },
      { title: 'F in 8 days', dueDate: dayOffset(8) },
      { title: 'F no due' },
    ]);
    await selectFilter(page, 'Due soon');
    await expect.poll(() => visibleTitles(page)).toEqual(['F in 7 days', 'F today']);
    await expect(card(page, 'F today').locator('.todo-dueDate')).toContainText(dayOffset(0));
  });

  test('Overdue shows only todos before today and excludes today, future and no-due-date todos', async ({ page }) => {
    await signUpAndLogin(page);
    await seedViaApi(page, [
      { title: 'F yesterday', dueDate: dayOffset(-1) },
      { title: 'F last month', dueDate: dayOffset(-30) },
      { title: 'F today', dueDate: dayOffset(0) },
      { title: 'F tomorrow', dueDate: dayOffset(1) },
      { title: 'F no due' },
    ]);
    await selectFilter(page, 'Overdue');
    await expect.poll(() => visibleTitles(page)).toEqual(['F last month', 'F yesterday']);
  });

  test('Overdue with nothing overdue shows the empty state', async ({ page }) => {
    await signUpAndLogin(page);
    await seedViaApi(page, [{ title: 'F future', dueDate: dayOffset(3) }]);
    await selectFilter(page, 'Overdue');
    await expect(page.locator('.empty-state')).toHaveText('No todos found.');
  });

  test('clearing a due date removes the todo from the Overdue filter', async ({ page }) => {
    await signUpAndLogin(page);
    await seedViaApi(page, [{ title: 'F late', dueDate: dayOffset(-2) }]);
    await selectFilter(page, 'Overdue');
    await expect(card(page, 'F late')).toBeVisible();
    await openEdit(page, 'F late');
    await page.fill('#edit-dueDate', '');
    await page.click('#save-edit-btn');
    await expect(page.locator('.empty-state')).toHaveText('No todos found.');
  });

  test('switching back to All shows every todo again', async ({ page }) => {
    await signUpAndLogin(page);
    await seedViaApi(page, [{ title: 'F late', dueDate: dayOffset(-2) }, { title: 'F plain' }]);
    await selectFilter(page, 'Overdue');
    await expect.poll(() => visibleTitles(page)).toEqual(['F late']);
    await selectFilter(page, 'All');
    await expect.poll(() => visibleTitles(page)).toEqual(['F late', 'F plain', 'Welcome to your To-Do List!']);
  });

  test('completed overdue todo stays listed under Overdue, consistent with the All view', async ({ page }) => {
    await signUpAndLogin(page);
    await seedViaApi(page, [{ title: 'F done late', dueDate: dayOffset(-2) }]);
    await page.reload();
    await card(page, 'F done late').getByRole('button', { name: 'Mark Complete' }).click();
    await expect(card(page, 'F done late').getByRole('button', { name: 'Mark Active' })).toBeVisible();
    await selectFilter(page, 'Overdue');
    await expect.poll(() => visibleTitles(page)).toEqual(['F done late']);
  });
});

test.describe('CAP-17 UI: validation errors in the modal', () => {
  test('server 400 for an impossible date shows the error in #todo-form-error and keeps the modal open', async ({ page }) => {
    await signUpAndLogin(page);
    await page.click('#add-todo-btn');
    await page.fill('#edit-title', 'E2E bad date');
    await page.fill('#edit-desc', 'desc');
    // The native date picker cannot produce 2026-02-30, so force it as plain text
    await page.$eval('#edit-dueDate', (el) => { el.type = 'text'; el.value = '2026-02-30'; });
    await page.click('#save-edit-btn');
    await expect(page.locator('#todo-form-error')).toBeVisible();
    await expect(page.locator('#todo-form-error')).toHaveText('Invalid dueDate. Expected YYYY-MM-DD.');
    await expect(page.locator('#edit-modal')).toBeVisible();
    await expect(card(page, 'E2E bad date')).toHaveCount(0);
  });

  test('server 400 on edit shows the error and keeps the existing todo unchanged', async ({ page }) => {
    await signUpAndLogin(page);
    const due = dayOffset(5);
    await addTodoViaUi(page, 'E2E keep me', due);
    await openEdit(page, 'E2E keep me');
    await page.$eval('#edit-dueDate', (el) => { el.type = 'text'; el.value = '2026-13-45'; });
    await page.click('#save-edit-btn');
    await expect(page.locator('#todo-form-error')).toHaveText('Invalid dueDate. Expected YYYY-MM-DD.');
    await expect(page.locator('#edit-modal')).toBeVisible();
    await page.click('#close-modal');
    await expect(card(page, 'E2E keep me').locator('.todo-dueDate')).toContainText(due);
  });

  test('client-side format check shows an error without closing the modal', async ({ page }) => {
    await signUpAndLogin(page);
    await page.click('#add-todo-btn');
    await page.fill('#edit-title', 'E2E malformed');
    await page.fill('#edit-desc', 'desc');
    await page.$eval('#edit-dueDate', (el) => { el.type = 'text'; el.value = 'tomorrow'; });
    await page.click('#save-edit-btn');
    await expect(page.locator('#todo-form-error')).toHaveText('Invalid due date. Expected YYYY-MM-DD.');
    await expect(page.locator('#edit-modal')).toBeVisible();
  });

  test('error is hidden again after fixing the date and saving', async ({ page }) => {
    await signUpAndLogin(page);
    await page.click('#add-todo-btn');
    await page.fill('#edit-title', 'E2E recover');
    await page.fill('#edit-desc', 'desc');
    await page.$eval('#edit-dueDate', (el) => { el.type = 'text'; el.value = '2026-02-30'; });
    await page.click('#save-edit-btn');
    await expect(page.locator('#todo-form-error')).toBeVisible();
    await page.$eval('#edit-dueDate', (el) => { el.type = 'date'; el.value = ''; });
    const due = dayOffset(2);
    await page.fill('#edit-dueDate', due);
    await page.click('#save-edit-btn');
    await expect(page.locator('#edit-modal')).toBeHidden();
    await expect(card(page, 'E2E recover').locator('.todo-dueDate')).toContainText(due);
    await page.click('#add-todo-btn');
    await expect(page.locator('#todo-form-error')).toBeHidden();
  });
});

test.describe('CAP-17 UI: regression of existing filters', () => {
  test('Active and Completed filters still work when todos have due dates', async ({ page }) => {
    await signUpAndLogin(page);
    await seedViaApi(page, [{ title: 'R due a', dueDate: dayOffset(1) }, { title: 'R due b', dueDate: dayOffset(-1) }]);
    await page.reload();
    await card(page, 'R due b').getByRole('button', { name: 'Mark Complete' }).click();
    await expect(card(page, 'R due b').getByRole('button', { name: 'Mark Active' })).toBeVisible();
    await selectFilter(page, 'Completed');
    await expect.poll(() => visibleTitles(page)).toEqual(['R due b']);
    await selectFilter(page, 'Active');
    await expect.poll(() => visibleTitles(page)).toEqual(['R due a', 'Welcome to your To-Do List!']);
  });
});
