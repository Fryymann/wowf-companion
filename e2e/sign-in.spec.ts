import { expect, test } from '@playwright/test';

test('a new person can sign in with Google, and is told how to get access', async ({ page }) => {
  await page.goto('/#/settings/');
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  // The emulator stands in for Google with a page of its own.
  const google = await popup;
  // Its button does nothing until its scripts have loaded.
  const details = google.getByRole('button', { name: 'Auto-generate user information' });
  await expect(async () => {
    await google.getByRole('button', { name: 'Add new account' }).click({ timeout: 1000 });
    await expect(details).toBeVisible({ timeout: 1000 });
  }).toPass();
  await details.click();
  await google.getByRole('button', { name: /Sign in with Google/ }).click();
  await expect(page.getByText(/^Signed in as/)).toBeVisible();
  await expect(page.getByText(/You are waiting for access.*Give Ian this ID: \w+/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download backup' })).toHaveCount(0);
});

test('closing the Google window is not an error', async ({ page }) => {
  await page.goto('/#/settings/');
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  const google = await popup;
  await google.getByRole('button', { name: 'Add new account' }).waitFor();
  await google.close();
  await page.waitForTimeout(10_000); // Firebase waits several seconds before it reports a closed window.
  await expect(page.getByText(/Sign-in failed/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
});

test('the page says so when the app cannot start', async ({ page }) => {
  await page.route('**/src/main.ts*', route => route.abort());
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('The app could not start');
});
