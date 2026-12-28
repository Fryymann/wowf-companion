import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';

const DOCS = 'http://127.0.0.1:8180/emulator/v1/projects/demo-wowf/databases/(default)/documents';
test.beforeEach(async () => { await fetch(DOCS, { method: 'DELETE' }); execFileSync('node', ['fixtures/seed.ts']); });
async function setFishing(page: Page, rank: string) {
  await page.goto('/#/settings/');
  await page.getByRole('button', { name: 'Sign in as Ian' }).click();
  await expect(page.getByText('Signed in as Ian')).toBeVisible();
  await page.goto('/#/fishing/steezi');
  await page.locator('#fishing-edit').click();
  await page.locator('#fishing-rank').fill(rank);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByTestId('fishing')).toContainText(`${rank} / 75`);
}

test('a zone shows its spots, what bites at each, and what the fish is for', async ({ page }) => {
  await page.goto('/#/fishing/steezi');
  const wetlands = page.locator('[data-fishing=wetlands]');
  await expect(wetlands).not.toContainText('Menethil Bay');
  await wetlands.getByRole('button', { name: /^Wetlands/ }).click();
  await expect(wetlands).toContainText('Menethil Bay');
  await expect(wetlands).toContainText('Oily Blackmouth about 25 in 100 casts');
  await expect(wetlands).toContainText('Blackmouth Oil (Alchemy 80)');
  await expect(wetlands).toContainText('Firefin Snapper School');
});

test('the saved skill says which zones are open, and what comes next', async ({ page }) => {
  await setFishing(page, '20');
  await expect(page.getByTestId('fishing-next')).toContainText('Use Shiny Bauble and fish at 45');
  await expect(page.locator('[data-fishing=wetlands]')).toContainText('At Fishing 30');
  await page.getByRole('button', { name: 'Open at Fishing 20' }).click();
  await expect(page.locator('[data-fishing=wetlands]')).toHaveCount(0);
  await expect(page.locator('[data-fishing=loch-modan]')).toContainText('Some get away');
  await expect(page.locator('[data-fishing=teldrassil]')).toContainText('Nothing gets away');
});

test('searching for a fish finds its zones and the fish itself', async ({ page }) => {
  await page.goto('/#/fishing/steezi');
  await page.getByLabel('Find a zone, a spot or a fish').fill('loch frenzy');
  await expect(page.locator('[data-fishing]')).toHaveCount(1);
  await expect(page.locator('[data-fishing=loch-modan]')).toBeVisible();
  await expect(page.locator('[data-fish]')).toHaveCount(1);
  await page.getByLabel('Find a zone, a spot or a fish').fill('darkclaw');
  const lobster = page.locator('[data-fish="Darkclaw Lobster"]');
  await lobster.locator('.fold').click();
  await expect(lobster).toContainText('Azshara Fishing 330');
});
