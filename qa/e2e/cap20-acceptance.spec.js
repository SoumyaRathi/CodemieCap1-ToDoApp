const { test, expect } = require('@playwright/test');

let counter = 0;
const PASSWORD = 'Passw0rd!';

async function signUpAndLogin(page) {
  const email = `cap20e2e${Date.now()}-${++counter}-${Math.random().toString(36).slice(2, 7)}@example.com`;
  await page.goto('/');
  await expect(page.locator('#auth-modal')).toBeVisible();
  await page.click('#auth-toggle-link');
  await page.fill('#auth-name', 'CAP20 E2E');
  await page.fill('#auth-email', email);
  await page.fill('#auth-password', PASSWORD);
  await page.click('#auth-submit-btn');
  await expect(page.locator('#auth-error')).toHaveText('Signup successful! Please login.');
  await page.fill('#auth-email', email);
  await page.fill('#auth-password', PASSWORD);
  await page.click('#auth-submit-btn');
  await expect(page.locator('#auth-modal')).toBeHidden();
  await expect(page.locator('.output', { hasText: 'Welcome to your To-Do List!' })).toBeVisible();
  return email;
}

async function addTodo(page, title) {
  await page.click('#add-todo-btn');
  await page.fill('#edit-title', title);
  await page.fill('#edit-desc', 'cap20 description');
  await page.click('#save-edit-btn');
  await expect(page.locator('#edit-modal')).toBeHidden();
  await expect(page.locator('.output', { hasText: title })).toBeVisible();
}

async function deleteAccountConfirming(page) {
  page.once('dialog', (d) => d.accept());
  await page.click('#delete-account-btn');
}

test.describe('CAP-20 E2E', () => {
  test('Scenario 2: after deletion the user is logged out and sent back to sign-in', async ({ page }) => {
    await signUpAndLogin(page);
    await addTodo(page, 'cap20 todo to be deleted');

    await deleteAccountConfirming(page);

    await expect(page.locator('#auth-modal')).toBeVisible();
    await expect(page.locator('#auth-modal-title')).toHaveText('Login');
    await expect(page.locator('#logout-btn')).toBeHidden();
    await expect(page.locator('#delete-account-btn')).toBeHidden();
    await expect(page.locator('#add-todo-btn')).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();

    await page.reload();
    await expect(page.locator('#auth-modal')).toBeVisible();
    await expect(page.locator('.output')).toHaveCount(0);
  });

  test('Scenario 2: user sees a confirmation message that the account was deleted', async ({ page }) => {
    await signUpAndLogin(page);
    await deleteAccountConfirming(page);
    await expect(page.locator('#auth-modal')).toBeVisible();
    await expect(page.getByText(/account (has been |was )?deleted/i).first()).toBeVisible({ timeout: 3000 });
  });

  test('Scenario 9: dismissing the confirmation keeps the account and session', async ({ page }) => {
    await signUpAndLogin(page);
    await addTodo(page, 'cap20 survivor');

    let dialogMessage = '';
    page.once('dialog', (d) => { dialogMessage = d.message(); d.dismiss(); });
    await page.click('#delete-account-btn');
    expect(dialogMessage).toMatch(/delete your account/i);

    await expect(page.locator('#auth-modal')).toBeHidden();
    await expect(page.locator('#delete-account-btn')).toBeVisible();
    await expect(page.locator('.output', { hasText: 'cap20 survivor' })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeTruthy();

    await addTodo(page, 'cap20 still works');
    await page.reload();
    await expect(page.locator('#auth-modal')).toBeHidden();
    await expect(page.locator('.output', { hasText: 'cap20 survivor' })).toBeVisible();
  });

  test('Scenario 10: deleted user cannot reach the todo list, even with the old token', async ({ page }) => {
    const email = await signUpAndLogin(page);
    await addTodo(page, 'cap20 private todo');
    const oldToken = await page.evaluate(() => localStorage.getItem('token'));

    await deleteAccountConfirming(page);
    await expect(page.locator('#auth-modal')).toBeVisible();

    // Restore the revoked token as a stale client would still hold it
    await page.evaluate((t) => localStorage.setItem('token', t), oldToken);
    await page.reload();
    await expect(page.locator('#auth-modal')).toBeVisible();
    await expect(page.locator('.output', { hasText: 'cap20 private todo' })).toHaveCount(0);
    await expect(page.locator('.output', { hasText: 'Welcome to your To-Do List!' })).toHaveCount(0);
    const status = await page.evaluate(async (t) => (await fetch('/todos', { headers: { Authorization: t } })).status, oldToken);
    expect(status).toBe(401);

    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.fill('#auth-email', email);
    await page.fill('#auth-password', PASSWORD);
    await page.click('#auth-submit-btn');
    await expect(page.locator('#auth-error')).toHaveText('Invalid credentials.');
  });
});
