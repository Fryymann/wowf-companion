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

test('pressing again while a save lands counts every press, and the old level never comes back', async ({ page }) => {
  await page.goto('/#/settings/'); await page.getByRole('button', { name: 'Sign in as Ian' }).click();
  await expect(page.getByText('Signed in as Ian')).toBeVisible();
  await page.goto('/#/character/toki-ironlung');
  const up = page.getByRole('button', { name: 'Level up' }); await expect(up).toBeVisible();
  // Every level the page draws, even for a moment.
  await page.evaluate(() => {
    const seen: number[] = []; Object.assign(window, { seen });
    new MutationObserver(() => seen.push(Number(/\d+/.exec(document.querySelector('[data-testid=level]')?.textContent ?? '')?.[0] ?? 0))).observe(document.getElementById('app')!, { childList: true });
  });
  for (let level = 2; level <= 10; level += 2) {
    await up.click();
    await up.hover(); await page.mouse.down();
    await page.waitForTimeout(120); // The first press is saved while this one is held.
    await page.mouse.up();
    await expect(page.getByTestId('level')).toContainText(String(level));
    await expect(page.locator('.queue')).toHaveCount(0);
  }
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(seen).toEqual(seen.toSorted((a, b) => a - b));
});

test('each duo guide opens from either character', async ({ page }) => {
  for (const [name, ids, second, ideas, talent] of [['Toki and Philip', ['toki-ironlung', 'philip-fore'], 'Philip', 5, 'Toki, Enhancement'], ['Steezi and Kaleb', ['steezi', 'kaleb-mart'], 'Kaleb', 4, 'Steezi, Restoration']] as const) {
    for (const id of ids) {
      await page.goto(`/#/builds/${id}`);
      await page.getByRole('button', { name, exact: true }).click(); await openAll(page);
      await expect(page.getByTestId('pairs').getByText(new RegExp(`^${second}: `))).toHaveCount(ideas);
      await expect(page.getByTestId('duo-talents')).toContainText(talent);
    }
  }
});

test('a druid and a mage open on their own guides', async ({ page }) => {
  await page.goto('/#/builds/steezi');
  await expect(page.getByRole('button', { name: 'Druid', exact: true })).toHaveAttribute('aria-pressed', 'true'); await openAll(page);
  await expect(page.locator('[data-direction=both]')).toContainText('Heart of the Wild Level 10');
  await expect(page.getByTestId('points')).toHaveText('At level 15 you have 6 talent points in all.');
  await page.goto('/#/builds/kaleb-mart');
  await expect(page.getByRole('button', { name: 'Mage', exact: true })).toHaveAttribute('aria-pressed', 'true'); await openAll(page);
  await expect(page.locator('[data-direction=frost-arcane]')).toContainText('Shatter Level 25');
});
