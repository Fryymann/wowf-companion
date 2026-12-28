import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

const DOCS = 'http://127.0.0.1:8180/emulator/v1/projects/demo-wowf/databases/(default)/documents';
test.beforeEach(async () => { await fetch(DOCS, { method: 'DELETE' }); execFileSync('node', ['fixtures/seed.ts']); });

test('a zone shows its levels while closed, and its quest starters when opened', async ({ page }) => {
  await page.goto('/#/zones/steezi');
  const glades = page.locator('[data-zone=riverglades]');
  await expect(glades).toContainText('36–44 · New in Forever');
  await expect(glades).not.toContainText('Demar Brant');
  await glades.getByRole('button', { name: /^Riverglades/ }).click();
  await expect(glades).toContainText('Demar Brant, at 66.7, 81');
  await expect(glades.getByRole('link', { name: 'Saving Sunnyglade' })).toHaveAttribute('href', /^https:\/\/outof\.games\//);
});

test('zones can be searched and narrowed to the character’s level', async ({ page }) => {
  await page.goto('/#/zones/steezi');
  await page.getByRole('button', { name: 'Good at level 15' }).click();
  await expect(page.locator('[data-zone=westfall]')).toBeVisible();
  await expect(page.locator('[data-zone=tanaris]')).toHaveCount(0);
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page.getByLabel('Find a zone, dungeon, quest or person').fill('chromie');
  await expect(page.locator('[data-zone]')).toHaveCount(1);
  await expect(page.locator('[data-zone=western-plaguelands]')).toBeVisible();
});
