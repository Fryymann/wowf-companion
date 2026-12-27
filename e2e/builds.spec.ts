import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { openAll } from './open.ts';

const DOCS = 'http://127.0.0.1:8180/emulator/v1/projects/demo-wowf/databases/(default)/documents';
test.beforeEach(async () => { await fetch(DOCS, { method: 'DELETE' }); execFileSync('node', ['fixtures/seed.ts']); });

test('builds open on the character’s own class, and every tree can be read', async ({ page }) => {
  await page.goto('/#/builds/toki-ironlung'); await openAll(page);
  await expect(page.getByRole('button', { name: 'Shaman', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('directions').locator('[data-direction]')).toHaveCount(4);
  await expect(page.locator('[data-direction=melee]')).toContainText('Stormstrike Level 25');
  await expect(page.getByTestId('points')).toHaveCount(0); // This character's level is not recorded.
  await page.getByRole('button', { name: 'Restoration', exact: true }).click(); await openAll(page);
  await expect(page.getByTestId('talents')).toContainText('Riptide');
  await expect(page.getByTestId('talents')).not.toContainText('Maelstrom Weapon');
  await page.goto('/#/builds/philip-fore');
  await expect(page.getByRole('button', { name: 'Hunter', exact: true })).toHaveAttribute('aria-pressed', 'true'); await openAll(page);
  await expect(page.getByTestId('talents')).toContainText('Bestial Wrath');
});

test('talents follow the saved level', async ({ page }) => {
  await page.goto('/#/settings/'); await page.getByRole('button', { name: 'Sign in as Ian' }).click();
  await expect(page.getByText('Signed in as Ian')).toBeVisible();
  await page.goto('/#/character/toki-ironlung');
  for (let i = 0; i < 10; i++) { await page.getByRole('button', { name: 'Level up' }).click(); await expect(page.getByTestId('level')).toContainText(String(i + 1)); }
  await page.getByRole('link', { name: 'Builds' }).click();
  await expect(page.getByRole('heading', { name: 'Builds', level: 1 })).toBeVisible(); await openAll(page);
  await expect(page.getByTestId('points')).toHaveText('At level 10 you have 1 talent point in all.');
  await expect(page.getByTestId('keep-open').locator('.tag.fits')).toHaveCount(3);
  await expect(page.locator('[data-direction=melee] .tag.fits')).toHaveCount(0);
  await page.getByRole('button', { name: 'Hunter', exact: true }).click();
  await expect(page.getByTestId('points')).toHaveCount(0); // Toki's level says nothing about a hunter.
});

test('the duo guide opens from either dwarf, and another class is told there is no guide yet', async ({ page }) => {
  for (const id of ['toki-ironlung', 'philip-fore']) {
    await page.goto(`/#/builds/${id}`);
    await page.getByRole('button', { name: 'Toki and Philip' }).click(); await openAll(page);
    await expect(page.getByTestId('pairs').getByText(/^Philip: /)).toHaveCount(5);
    await expect(page.getByTestId('duo-talents')).toContainText('Toki, Enhancement');
  }
  await page.goto('/#/builds/steezi');
  await expect(page.getByText('There is no guide for a Druid yet.')).toBeVisible();
});
