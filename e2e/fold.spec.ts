import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

const DOCS = 'http://127.0.0.1:8180/emulator/v1/projects/demo-wowf/databases/(default)/documents';
test.beforeEach(async () => { await fetch(DOCS, { method: 'DELETE' }); execFileSync('node', ['fixtures/seed.ts']); });

test('every section on every page opens and closes', async ({ page }) => {
  await page.goto('/#/settings/'); await page.getByRole('button', { name: 'Sign in as Ian' }).click();
  await expect(page.getByText('Signed in as Ian')).toBeVisible();
  for (const hash of ['character/steezi', 'stats/steezi', 'builds/toki-ironlung', 'builds/steezi', 'atlas/steezi-kaleb', 'zones/steezi', 'professions/steezi', 'cooking/steezi', 'macros/steezi', 'updates/steezi', 'settings/']) {
    await page.goto(`/#/${hash}`); await expect(page.locator('.columns .card').first()).toBeVisible();
    // Search and filter boxes sit above the sections and always stay in view.
    const stuck = await page.evaluate(async () => {
      const bad: string[] = [], ids = [...document.querySelectorAll('.columns > .card')].map(c => c.querySelector('h2 > .fold')?.id ?? `no title: ${c.textContent!.slice(0, 40)}`);
      for (const id of ids) {
        const look = () => document.getElementById(id)?.getAttribute('aria-expanded'), before = look();
        const press = async () => { document.getElementById(id)?.click(); await new Promise(r => setTimeout(r)); };
        await press(); const after = look(); await press();
        if (!before || after === before || look() !== before) bad.push(id);
      }
      return ids.length ? bad : ['no sections'];
    });
    expect(stuck, hash).toEqual([]);
  }
});

test('a section stays the way it was left, and a card starts closed again', async ({ page }) => {
  await page.goto('/#/character/steezi');
  const skills = page.getByRole('button', { name: 'Skills', exact: true });
  await expect(skills).toHaveAttribute('aria-expanded', 'true');
  await skills.click(); await expect(skills).toBeFocused();
  await page.goto('/#/professions/steezi');
  const chase = page.getByTestId('chase'), potion = chase.getByRole('button', { name: 'Lesser Mana Potion At Alchemy 120', exact: true });
  await expect(chase.getByText('Where to get the recipe')).toHaveCount(0);
  await potion.click(); await expect(chase.getByText('Where to get the recipe')).toHaveCount(1);
  await page.getByRole('button', { name: 'Trainers', exact: true }).click();
  await page.reload();
  await expect(potion).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('button', { name: 'Trainers', exact: true })).toHaveAttribute('aria-expanded', 'true');
  await page.goto('/#/character/steezi');
  await expect(skills).toHaveAttribute('aria-expanded', 'false');
});

test('a search opens the sections it searches, and they can still be closed', async ({ page }) => {
  await page.goto('/#/macros/steezi');
  const commands = page.getByTestId('commands'), title = commands.getByRole('button', { name: 'Commands', exact: true });
  await page.getByLabel(/Search macros/).fill('/petattack');
  await expect(commands.getByRole('term')).toHaveCount(1);
  await title.click(); await expect(commands.getByRole('term')).toHaveCount(0);
  await page.getByLabel(/Search macros/).fill('/petatt');
  await expect(commands.getByRole('term')).toHaveCount(1);
  // What was pressed during a search does not carry over to the page without one.
  await page.getByLabel(/Search macros/).fill('');
  await expect(title).toHaveAttribute('aria-expanded', 'false');
});

test('an update to review is shown even when its section was closed', async ({ page }) => {
  await page.goto('/#/settings/'); await page.getByRole('button', { name: 'Sign in as Ian' }).click();
  await expect(page.getByText('Signed in as Ian')).toBeVisible();
  await page.goto('/#/updates/steezi');
  await page.getByRole('button', { name: 'Review an update' }).click();
  await expect(page.getByLabel(/Paste the reply/)).toHaveCount(0);
  await page.goto('/#/professions/steezi');
  await page.getByRole('button', { name: 'Check and save' }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await expect(page.getByLabel(/Paste the reply/)).toHaveCount(0);
});
