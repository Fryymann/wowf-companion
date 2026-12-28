import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

const DOCS = 'http://127.0.0.1:8180/emulator/v1/projects/demo-wowf/databases/(default)/documents';
test.beforeEach(async () => { await fetch(DOCS, { method: 'DELETE' }); execFileSync('node', ['fixtures/seed.ts']); });

test('a city shows what each of a pair can do there, and a quest can be ticked off', async ({ page }) => {
  await page.goto('/#/settings/');
  await page.getByRole('button', { name: 'Sign in as Ian' }).click();
  await expect(page.getByText('Signed in as Ian')).toBeVisible();
  await page.goto('/#/base/steezi-kaleb');
  const city = page.locator('[data-city=stormwind]');
  await expect(city).not.toContainText('Woo Ping');
  await city.getByRole('button', { name: 'Stormwind', exact: true }).click();
  await expect(city.getByRole('heading', { name: 'For Steezi' })).toBeVisible();
  await expect(city.getByRole('heading', { name: 'For Kaleb' })).toBeVisible();
  await expect(city).toContainText('Mage quest: Mirror Lake');
  await expect(city).toContainText('Innkeeper Allison, 60.4, 75.3');
  await city.getByRole('button', { name: /^Quests good now/ }).click();
  // The import saved this one under its title, and the city list knows it by its game ID.
  await expect(city.locator('li', { hasText: 'Humble Beginnings' }).last()).toContainText('in the log');
  await city.getByRole('checkbox', { name: 'Steezi Beezi finished Humble Beginnings' }).check();
  await expect(page.locator('.queue')).toHaveCount(0);
  await page.goto('/#/updates/steezi');
  await expect(page.locator('.history')).toContainText('Completed: Humble Beginnings');
});

test('a finished quest stays on the city card, where it can be unticked', async ({ page }) => {
  await page.goto('/#/settings/');
  await page.getByRole('button', { name: 'Sign in as Ian' }).click();
  await expect(page.getByText('Signed in as Ian')).toBeVisible();
  await page.goto('/#/base/steezi');
  const city = page.locator('[data-city=stormwind]'), tick = city.getByRole('checkbox', { name: 'Steezi Beezi finished Humble Beginnings' });
  await city.getByRole('button', { name: 'Stormwind', exact: true }).click();
  await city.getByRole('button', { name: /^Quests good now/ }).click();
  await tick.click();
  await expect(tick).toHaveCount(0);
  await city.getByRole('button', { name: /^Done, or little XP now/ }).click();
  await expect(tick).toBeChecked();
  await tick.click();
  await expect(tick).not.toBeChecked();
  await expect(page.locator('.queue')).toHaveCount(0);
});

test('the zone guide finds a city by a quest giver', async ({ page }) => {
  await page.goto('/#/zones/steezi');
  await expect(page.locator('[data-city]')).toHaveCount(3);
  await page.getByLabel('Find a zone, dungeon, quest or person').fill('gnoarn');
  await expect(page.locator('[data-city=ironforge]')).toBeVisible();
  await expect(page.locator('[data-city=darnassus]')).toHaveCount(0);
});
