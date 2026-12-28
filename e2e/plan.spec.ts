import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';

const DOCS = 'http://127.0.0.1:8180/emulator/v1/projects/demo-wowf/databases/(default)/documents';
test.beforeEach(async () => { await fetch(DOCS, { method: 'DELETE' }); execFileSync('node', ['fixtures/seed.ts']); });
async function signIn(page: Page, who: string) {
  await page.goto('/#/settings/');
  await page.getByRole('button', { name: `Sign in as ${who}` }).click();
  await expect(page.getByText(`Signed in as ${who}`)).toBeVisible();
}
const saved = (page: Page) => expect(page.locator('.queue')).toHaveCount(0);

test('a plan starts empty, and holds what was ticked in it, in the Atlas and in Builds', async ({ page }) => {
  await signIn(page, 'Ian');
  await page.goto('/#/plan/steezi');
  await expect(page.getByTestId('plan-empty')).toBeVisible();
  await expect(page.getByTestId('plan-gear')).toHaveCount(0);
  await page.locator('[data-slot=Chest]').getByRole('button', { name: /^Chest/ }).click();
  const armor = page.getByRole('checkbox', { name: 'Blackened Defias Armor in Steezi Beezi’s plan' });
  await armor.scrollIntoViewIfNeeded();
  const before = (await armor.boundingBox())!.y;
  await armor.check();
  await expect(page.getByTestId('plan-gear')).toContainText('The Deadmines');
  // The new section above does not push the list away from the finger.
  expect(Math.abs((await armor.boundingBox())!.y - before)).toBeLessThan(3);
  // The same dungeon in the Atlas now says so, and a second piece is ticked there.
  await page.goto('/#/atlas/steezi');
  const mines = page.getByTestId('zone-the-deadmines');
  await expect(mines).toContainText('1 planned');
  await mines.getByRole('button', { name: /^The Deadmines/ }).click();
  await expect(mines.locator('.piece').first()).toContainText('Blackened Defias Armor');
  await mines.getByRole('checkbox', { name: 'Smite’s Mighty Hammer in Steezi Beezi’s plan' }).check();
  await expect(mines).toContainText('2 planned');
  await expect(page.getByTestId('goals-steezi')).toContainText('Smite’s Mighty Hammer');
  await page.goto('/#/builds/steezi');
  await page.locator('[data-direction=both] .fold').click();
  await page.locator('[data-direction=both]').getByRole('checkbox').check();
  await expect(page.locator('[data-direction=both] .fold')).toContainText('In the plan');
  await page.getByRole('button', { name: 'Every talent, in plain words' }).click();
  await page.getByRole('button', { name: 'Restoration', exact: true }).click();
  await page.getByRole('button', { name: 'Heart of the Wild', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Heart of the Wild in Steezi Beezi’s plan' }).check();
  await saved(page);
  await page.goto('/#/plan/steezi'); await page.reload();
  await expect(page.getByTestId('plan-gear').locator('.piece')).toHaveCount(2);
  await expect(page.getByTestId('plan-build')).toContainText('Gear to look for');
  await expect(page.getByTestId('plan-talents')).toContainText('Heart of the Wild');
  await page.goto('/#/updates/steezi');
  await expect(page.locator('.history')).toContainText('Gear plan: Smite’s Mighty Hammer: Unknown → In the plan');
  // Kaleb's plan is a separate one.
  await page.goto('/#/plan/kaleb-mart');
  await expect(page.getByTestId('plan-empty')).toBeVisible();
});

test('a piece can be marked as got, brought back and removed, and the Base page puts it first', async ({ page }) => {
  await signIn(page, 'Kaleb');
  await page.goto('/#/plan/kaleb-mart');
  await page.locator('[data-slot=Weapon]').getByRole('button', { name: /^Weapon/ }).click();
  await page.getByRole('checkbox', { name: 'Emberstone Staff in Kaleb Mart’s plan' }).check();
  await saved(page);
  await page.goto('/#/base/kaleb-mart');
  await page.getByLabel(/^Kaleb, level/).selectOption('westfall');
  await expect(page.getByTestId('base-gear-kaleb-mart')).toContainText('1 planned');
  await expect(page.getByTestId('base-gear-kaleb-mart').locator('.piece').first()).toContainText('Emberstone Staff');
  await page.goto('/#/plan/kaleb-mart');
  await page.getByRole('button', { name: 'Got it: Emberstone Staff' }).click();
  await expect(page.getByTestId('plan-gear')).toHaveCount(0);
  await page.getByTestId('plan-got').getByRole('button', { name: /^Got it/ }).click();
  await page.getByRole('button', { name: 'Still need it: Emberstone Staff' }).click();
  await page.getByRole('button', { name: 'Remove: Emberstone Staff' }).click();
  await expect(page.getByTestId('plan-empty')).toBeVisible();
  await saved(page);
});

test('only a character’s own player can change the plan, and the menu stays three rows high on a phone', async ({ page }, info) => {
  await page.goto('/#/plan/steezi');
  await expect(page.locator('.hero')).toContainText('Sign in to change Steezi’s plan');
  await expect(page.locator('main input')).toHaveCount(0);
  if (info.project.name === 'phone') await expect.poll(async () => (await page.locator('nav').boundingBox())?.height).toBeLessThan(220);
  // The pair has the longest name in the list, so the menu is at its widest here.
  for (const at of ['plan/steezi', 'atlas/steezi-kaleb']) { await page.goto(`/#/${at}`); await expect(page.locator('h1')).toBeVisible(); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), at).toBeLessThanOrEqual(0); }
  await signIn(page, 'Kaleb');
  await page.goto('/#/plan/steezi');
  await expect(page.getByTestId('plan-empty')).toBeVisible();
  await expect(page.locator('main input')).toHaveCount(0);
  await page.goto('/#/plan/philip-fore');
  await expect(page.getByTestId('plan-pick')).toContainText('No gear is listed for a Hunter yet.');
});
