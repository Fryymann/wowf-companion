import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';

const DOCS = 'http://127.0.0.1:8180/emulator/v1/projects/demo-wowf/databases/(default)/documents';
test.beforeEach(async () => { await fetch(DOCS, { method: 'DELETE' }); execFileSync('node', ['fixtures/seed.ts']); });
async function signIn(page: Page, who: string) {
  await page.goto('/#/settings/');
  await page.getByRole('button', { name: `Sign in as ${who}` }).click();
  await expect(page.getByText(`Signed in as ${who}`)).toBeVisible();
}

test('a base set in the Atlas opens its hub, for each character', async ({ page }) => {
  await signIn(page, 'Ian');
  await page.goto('/#/atlas/steezi-kaleb');
  const westfall = page.getByTestId('zone-westfall');
  await westfall.getByRole('button', { name: /^Westfall/ }).click();
  await westfall.getByRole('button', { name: 'Base Steezi here' }).click();
  await expect(westfall.getByRole('button', { name: 'Steezi is based here' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.homes')).toContainText('Steezi, Westfall · Kaleb, not set');
  await page.getByRole('link', { name: 'Operating out of' }).click();
  const hub = page.getByTestId('hub-westfall');
  await expect(hub.getByTestId('settle')).toContainText('Innkeeper Heather, Sentinel Hill');
  await expect(hub).toContainText('Steezi'); await expect(hub.getByTestId('class-kaleb-mart')).toHaveCount(0);
  await expect(page.getByTestId('no-base')).toContainText('Places that suit Kaleb now');
  // The same place for both makes one hub.
  await page.getByLabel(/^Kaleb, level/).selectOption('westfall');
  await expect(hub.getByTestId('class-kaleb-mart')).toBeVisible();
  await expect(page.getByTestId('no-base')).toHaveCount(0);
  await page.reload();
  await expect(hub).toContainText('Steezi and Kaleb');
  await page.goto('/#/updates/steezi');
  await expect(page.locator('.history')).toContainText('Operating out of: Unknown → Westfall');
});

test('the hub lists what later levels bring, and drops a class quest once it is ticked', async ({ page }) => {
  await signIn(page, 'Ian');
  await page.goto('/#/base/steezi');
  await page.getByLabel(/^Steezi, level/).selectOption('darkshore');
  const quests = page.getByTestId('class-steezi');
  await expect(quests).toContainText('Next one at level 16: Aquatic Form');
  await quests.getByRole('checkbox', { name: 'Steezi Beezi finished Body and Heart' }).check();
  await expect(quests).not.toContainText('Bear Form, Maul');
  await expect(page.getByTestId('levels').locator('[data-level="16"]')).toContainText('Aquatic Form');
  await expect(page.getByTestId('levels').locator('[data-level="20"]')).toContainText('Cat Form');
  // A save still on its way would land in the next test.
  await expect(page.locator('.queue')).toHaveCount(0);
  await expect(quests.locator('.pending')).toHaveCount(0);
});

test('visitors see a base and cannot change it, and the menu stays three rows high on a phone', async ({ page }, info) => {
  await page.goto('/#/base/steezi');
  await expect(page.getByRole('main').getByText('No base set')).toBeVisible();
  await expect(page.locator('main select')).toHaveCount(0);
  const offer = page.locator('.hero').getByTestId('base-sign-in');
  await expect(offer).toContainText('Sign in to choose a base');
  await expect(offer.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  if (info.project.name === 'phone') await expect.poll(async () => (await page.locator('nav').boundingBox())?.height ?? Infinity).toBeLessThan(220); // A redraw can replace the menu while it is measured.
  await page.goto('/#/atlas/steezi');
  const westfall = page.getByTestId('zone-westfall');
  await westfall.getByRole('button', { name: /^Westfall/ }).click();
  await expect(westfall.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  // Signed in, the hint gives way to the choice itself.
  await signIn(page, 'Ian');
  await page.goto('/#/base/steezi');
  await expect(page.getByLabel(/^Steezi, level/)).toBeVisible();
  await expect(page.getByTestId('base-sign-in')).toHaveCount(0);
});
