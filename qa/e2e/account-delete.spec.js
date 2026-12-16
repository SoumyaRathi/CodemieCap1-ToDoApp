const { test, expect } = require('@playwright/test');

let counter = 0;

async function signUpAndLogin(page) {
  const email = `e2edel${Date.now()}-${++counter}-${Math.random().toString(36).slice(2, 7)}@example.com`;
  await page.goto('/');
  await expect(page.locator('#auth-modal')).toBeVisible();
  await expect(page.locator('#delete-account-btn')).toBeHidden();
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
  return email;
}

test.describe('CAP-20 UI: delete account', () => {
  test('button is hidden when logged out and visible when logged in', async ({ page }) => {
    await signUpAndLogin(page);
    await expect(page.locator('#delete-account-btn')).toBeVisible();
    await page.click('#logout-btn');
    await expect(page.locator('#auth-modal')).toBeVisible();
    await expect(page.locator('#delete-account-btn')).toBeHidden();
  });

  test('cancelling the confirmation keeps the session and todos', async ({ page }) => {
    await signUpAndLogin(page);
    let message = '';
    page.once('dialog', (d) => { message = d.message(); d.dismiss(); });
    await page.click('#delete-account-btn');
    expect(message).toMatch(/permanently/i);
    await expect(page.locator('#auth-modal')).toBeHidden();
    await expect(page.locator('.output', { hasText: 'Welcome to your To-Do List!' })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeTruthy();
  });

  test('confirming deletes the account, clears auth, shows login, and login then fails', async ({ page }) => {
    const email = await signUpAndLogin(page);
    page.once('dialog', (d) => d.accept());
    await page.click('#delete-account-btn');
    await expect(page.locator('#auth-modal')).toBeVisible();
    await expect(page.locator('#delete-account-btn')).toBeHidden();
    expect(await page.evaluate(() => [localStorage.getItem('token'), localStorage.getItem('name'), localStorage.getItem('email')])).toEqual([null, null, null]);

    await page.reload();
    await expect(page.locator('#auth-modal')).toBeVisible();

    await page.fill('#auth-email', email);
    await page.fill('#auth-password', 'Passw0rd!');
    await page.click('#auth-submit-btn');
    await expect(page.locator('#auth-error')).toHaveText('Invalid credentials.');
  });
});
