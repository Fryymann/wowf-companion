import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';

const DOCS = 'http://127.0.0.1:8180/emulator/v1/projects/demo-wowf/databases/(default)/documents';
test.beforeEach(async () => { await fetch(DOCS, { method: 'DELETE' }); execFileSync('node', ['fixtures/seed.ts']); });
const zone = (page: Page, id: string) => page.getByTestId(`zone-${id}`);

test('looking ahead shows what opens later, saves nothing, and goes back', async ({ page }) => {
  await page.goto('/#/atlas/steezi');
  await expect(page.getByTestId('look')).toContainText('15now');
  await expect(zone(page, 'wetlands')).toContainText('Later');
  const higher = page.getByRole('button', { name: 'Look one level higher' });
  for (let i = 0; i < 7; i++) await higher.click();
  await expect(higher).toBeFocused();
  await expect(page.getByTestId('look')).toContainText('22in 7');
  await expect(zone(page, 'wetlands')).toContainText('Fits now');
  await expect(zone(page, 'wetlands')).toContainText('quests at your level');
  await expect(page.getByText('Steezi Beezi, level 15')).toBeVisible();
  for (let i = 0; i < 13; i++) await higher.click();
  await expect(higher).toBeDisabled(); await expect(page.getByTestId('look')).toContainText('35');
  await page.getByRole('button', { name: 'Back to now' }).click();
  await expect(zone(page, 'wetlands')).toContainText('Later');
});

test('gear is listed for each class, in the zone and on its own', async ({ page }) => {
  await page.goto('/#/atlas/steezi-kaleb');
  for (let i = 0; i < 11; i++) await page.getByRole('button', { name: 'Look one level higher' }).click();
  await page.getByTestId('gear-steezi').getByRole('button', { name: /^Gear for Steezi/ }).click();
  await expect(page.getByTestId('gear-steezi')).toContainText('Smite’s Mighty Hammer');
  await expect(page.getByTestId('gear-steezi')).not.toContainText('Emberstone Staff');
  const mines = zone(page, 'the-deadmines');
  await expect(mines).toContainText('gear for Steezi and Kaleb');
  await mines.getByRole('button', { name: /^The Deadmines/ }).click();
  await expect(mines).toContainText('Kaleb: Go for it now');
  await page.getByTestId('chart').getByRole('button', { name: /^Wetlands, levels/ }).click();
  await expect(zone(page, 'wetlands').getByRole('button', { name: /^Wetlands/ })).toBeFocused();
  await expect(zone(page, 'wetlands')).toBeInViewport();
});
