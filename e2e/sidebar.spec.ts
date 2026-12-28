import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';

const DOCS = 'http://127.0.0.1:8180/emulator/v1/projects/demo-wowf/databases/(default)/documents';
test.beforeEach(async () => { await fetch(DOCS, { method: 'DELETE' }); execFileSync('node', ['fixtures/seed.ts']); });
async function signIn(page: Page, who: string) {
  await page.goto('/#/settings/');
  await page.getByRole('button', { name: `Sign in as ${who}` }).click();
  await expect(page.getByText(`Signed in as ${who}`)).toBeVisible();
}
const side = (page: Page) => page.locator('.side');
/** On a phone the sidebar is one line until it is pressed. */
async function open(page: Page) {
  const toggle = page.locator('#side-toggle');
  await expect(side(page)).toBeVisible();
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
}

test('the character being played is remembered, and stays put while looking at someone else', async ({ page }) => {
  await signIn(page, 'Ian');
  await open(page);
  await side(page).getByRole('button', { name: 'Kaleb', exact: true }).click();
  await expect(side(page).locator('.name')).toHaveText('Kaleb Mart');
  await page.reload();
  await expect(side(page).locator('.name')).toHaveText('Kaleb Mart');
  await page.getByRole('link', { name: 'Plan', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kaleb’s plan' })).toBeVisible();
  await page.getByLabel('Character', { exact: true }).selectOption('steezi');
  await expect(page.getByRole('heading', { name: 'Steezi’s plan' })).toBeVisible();
  await expect(side(page).locator('.name')).toHaveText('Kaleb Mart');
  await page.getByRole('link', { name: 'Back to Kaleb Mart' }).click();
  await expect(page.getByRole('heading', { name: 'Kaleb’s plan' })).toBeVisible();
});

test('switching character works when the app is opened at its plain address', async ({ page }) => {
  await signIn(page, 'Ian');
  for (const address of ['/', '/#/']) {
    await page.goto('about:blank');
    await page.goto(address);
    await open(page);
    for (const [id, name] of [['kaleb-mart', 'Kaleb'], ['steezi', 'Steezi']] as const) {
      await side(page).getByRole('button', { name, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`#/character/${id}$`));
      await expect(page.getByRole('link', { name: 'Character', exact: true })).toHaveAttribute('aria-current', 'page');
    }
  }
});

test('a base fills the sidebar on every page, and the partner can join it', async ({ page }) => {
  await signIn(page, 'Ian');
  await open(page);
  await side(page).getByRole('button', { name: 'Steezi', exact: true }).click();
  await side(page).getByLabel('Where Steezi is based').selectOption('wetlands');
  const look = side(page).getByTestId('side-look');
  await expect(look).toContainText('Sharp Claw');
  await expect(side(page).getByTestId('side-gear')).toBeVisible();
  await expect(side(page).getByTestId('side-partner')).toContainText('Minor Arcane Elixir');
  await page.goto('/#/macros/steezi');
  await expect(look).toContainText('Sharp Claw');
  await side(page).getByRole('button', { name: 'Kaleb', exact: true }).click();
  await side(page).getByRole('button', { name: 'Join Steezi in Wetlands' }).click();
  await expect(side(page).getByTestId('side-base')).toContainText('Menethil Harbor');
  await expect(page.locator('.queue')).toHaveCount(0);
});

test('a level gained is saved from the sidebar', async ({ page }) => {
  await signIn(page, 'Ian');
  await open(page);
  await side(page).getByRole('button', { name: 'Steezi', exact: true }).click();
  const level = Number(await side(page).locator('.lvl b').textContent());
  await side(page).getByRole('button', { name: /^Raise/ }).click();
  await expect(side(page).locator('.lvl b')).toHaveText(String(level + 1));
  await side(page).getByLabel('Where Steezi is based').selectOption('westfall');
  await expect(page.locator('.queue')).toHaveCount(0);
  await page.goto('/#/character/steezi');
  await expect(page.getByTestId('level')).toContainText(String(level + 1));
});

test('a visitor sees the sidebar and cannot change anything from it', async ({ page }) => {
  await page.goto('/#/character/steezi');
  await open(page);
  await expect(side(page).getByRole('button', { name: 'Steezi', exact: true })).toBeVisible();
  await expect(side(page).getByRole('button', { name: /^Raise/ })).toHaveCount(0);
  await expect(side(page).locator('select')).toHaveCount(0);
});
