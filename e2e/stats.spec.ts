import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { openAll, openSection } from './open.ts';

const DOCS = 'http://127.0.0.1:8180/emulator/v1/projects/demo-wowf/databases/(default)/documents';
test.beforeEach(async () => { await fetch(DOCS, { method: 'DELETE' }); execFileSync('node', ['fixtures/seed.ts']); });

test('stats start at the character’s class and level, and another class can be looked at', async ({ page }) => {
  await page.goto('/#/stats/steezi');
  await expect(page.getByRole('button', { name: 'Druid', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Level')).toHaveValue('15');
  await openAll(page);
  await expect(page.getByTestId('wants')).toContainText('Bear Form');
  await expect(page.getByTestId('stats-gear')).toContainText('Garb of Florid Feathers');
  await page.getByRole('button', { name: 'Shaman', exact: true }).click();
  await page.getByLabel('Level').fill('10');
  await expect(page.getByTestId('wants')).toContainText('Enhancement');
  await expect(page.locator('[data-stat=strength]')).toContainText('+20 melee attack power, +1.4 damage per second');
  await expect(page.locator('[data-stat=agility]')).toContainText('+1.4% critical strike');
  await expect(page.getByTestId('stats-gear')).toHaveCount(0);
  await page.getByLabel('Level').fill('99');
  await expect(page.getByText('Enter a level from 1 to 60.')).toBeVisible();
  await page.goto('/#/stats/kaleb-mart');
  await expect(page.getByRole('button', { name: 'Mage', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('an item can be read, with losses, while typing keeps its place', async ({ page }) => {
  await page.goto('/#/stats/steezi'); await openSection(page, 'Read an item');
  const result = page.getByTestId('item-result'), box = page.getByTestId('item').getByLabel('Stamina');
  await box.pressSequentially('-');
  await expect(result).toContainText('Enter a whole number for Stamina.');
  await box.pressSequentially('4');
  await expect(box).toBeFocused();
  await expect(result).toContainText('−60 health');
  await page.getByTestId('item').getByLabel('Strength').fill('6');
  await expect(result).toContainText('+12 melee attack power');
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(result).toHaveText('Nothing entered yet.');
});
