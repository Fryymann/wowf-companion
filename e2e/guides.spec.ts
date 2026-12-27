import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import macros from '../data/game/macros.json' with { type: 'json' };

const DOCS = 'http://127.0.0.1:8180/emulator/v1/projects/demo-wowf/databases/(default)/documents';
test.beforeEach(async () => { await fetch(DOCS, { method: 'DELETE' }); execFileSync('node', ['fixtures/seed.ts']); });
const signIn = async (page: Page) => {
  await page.goto('/#/settings/'); await page.getByRole('button', { name: 'Sign in as Ian' }).click();
  await expect(page.getByText('Signed in as Ian')).toBeVisible();
};

test('the next cooking step follows the saved skill', async ({ page }) => {
  await signIn(page); await page.goto('/#/cooking/steezi');
  const next = page.getByTestId('cooking-next');
  await page.getByRole('button', { name: 'Update', exact: true }).click();
  await page.getByLabel('Skill now').fill('200');
  await page.getByLabel('Highest you can reach').selectOption('150');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Enter a whole number from 1 to 150.')).toBeVisible();
  await page.getByLabel('Skill now').fill('104');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByTestId('cooking')).toContainText('104 / 150');
  await expect(next).toContainText('At 104, cook Redridge Goulash or Seasoned Wolf Kabob');
  await page.reload();
  await expect(next).toContainText('At 104');
});

const openAll = async (page: Page) => {
  const closed = page.getByTestId('macros').locator('[aria-expanded=false]');
  while (await closed.count()) await closed.first().evaluate(b => (b as HTMLButtonElement).click());
};

test('recipes and macros can be searched, and typing keeps its place', async ({ page }) => {
  await page.goto('/#/cooking/steezi');
  await page.getByLabel(/Find a recipe/).pressSequentially('boar ribs');
  await expect(page.getByLabel(/Find a recipe/)).toBeFocused();
  await expect(page.getByTestId('recipes').getByRole('listitem')).toHaveCount(2);
  await page.goto('/#/macros/steezi');
  await expect(page.getByRole('button', { name: 'Druid', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-macro^="mage-"]')).toHaveCount(0);
  await page.getByLabel(/Search macros/).fill('/petattack');
  await expect(page.getByTestId('commands').getByRole('term')).toHaveCount(1);
  await page.getByRole('button', { name: 'Everything' }).click();
  await expect(page.locator('[data-macro="hunter-mark-attack"]')).toBeVisible();
});

test('every macro copies exactly the text it shows', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/#/macros/steezi'); await page.getByRole('button', { name: 'Everything' }).click();
  await expect(page.locator('[data-macro]')).toHaveCount(macros.macros.length); await openAll(page);
  const wrong = await page.evaluate(async list => {
    const bad: string[] = [];
    for (const { id, code } of list) {
      const card = document.querySelector(`[data-macro="${id}"]`)!;
      card.querySelector<HTMLButtonElement>('button[aria-label^="Copy"]')!.click();
      await new Promise(done => setTimeout(done, 20));
      const copied = (await navigator.clipboard.readText()).replaceAll('\r\n', '\n');
      if (copied !== code || card.querySelector('code')!.textContent !== code) bad.push(id);
    }
    return bad;
  }, macros.macros);
  expect(wrong).toEqual([]);
});

test('gear macros take your own item names, and copy with them filled in', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/#/macros/steezi');
  await page.getByRole('button', { name: 'Gear swaps' }).click();
  await expect(page.locator('[data-macro]:not([data-macro^="gear-"])')).toHaveCount(0);
  const swap = page.locator('[data-macro="gear-two-hander-shield"]'), toggle = page.locator('[data-macro="gear-shield-toggle"]');
  await openAll(page);
  await swap.getByLabel('Your Shield').pressSequentially('Worn Large Shield');
  await expect(swap.getByLabel('Your Shield')).toBeFocused();
  await expect(toggle.locator('code')).toContainText('17 Worn Large Shield');
  await swap.getByRole('button', { name: /^Copy/ }).click();
  await expect(swap.getByRole('button', { name: /^Copy/ })).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('17 Worn Large Shield');
  await swap.getByLabel('Your Two-Hander').fill('x'.repeat(80)); await swap.getByLabel('Your One-Hander').fill('y'.repeat(80));
  await expect(swap.getByRole('alert')).toContainText('Too long by');
  await page.goto('/#/macros/kaleb-mart');
  await page.getByRole('button', { name: 'Gear swaps' }).click();
  await expect(swap.getByLabel('Your Shield')).toHaveValue('');
});

test('a macro shows only its title until it is pressed, by mouse or keyboard', async ({ page }) => {
  await page.goto('/#/macros/steezi');
  const card = page.locator('[data-macro="druid-growl"]'), title = card.getByRole('button', { name: 'Mouseover Growl', exact: true });
  await expect(card).toHaveText('Mouseover Growl'); await expect(page.getByTestId('macros').locator('code')).toHaveCount(0);
  await title.click(); await expect(card.locator('code')).toContainText('Growl');
  await expect(title).toBeFocused(); await expect(title).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Enter'); await expect(card).toHaveText('Mouseover Growl');
  await expect(page.getByTestId('commands').getByRole('term')).toHaveCount(0);
  await page.getByRole('button', { name: 'Commands', exact: true }).click();
  await expect(page.getByTestId('commands').getByRole('term').first()).toBeVisible();
});

test('the guides load in the background, and then work offline', async ({ page }) => {
  const asked = page.waitForRequest('**/src/views/guides.ts*');
  await page.goto('/#/character/steezi');
  await expect(page.getByTestId('level')).toBeVisible();
  await asked;
  // The page asked for them itself. This only waits until the same modules have finished.
  await page.evaluate("import('/src/views/guides.ts')");
  await page.context().setOffline(true);
  await page.getByRole('link', { name: 'Professions' }).click();
  await expect(page.getByRole('heading', { name: 'Alchemy', level: 1 })).toBeVisible();
});

test('the page says so when the guides cannot load, and the rest still works', async ({ page }) => {
  await page.route('**/src/views/guides.ts*', route => route.abort());
  await page.goto('/#/cooking/steezi');
  await expect(page.getByRole('alert')).toContainText('The guides could not load');
  await page.getByRole('link', { name: 'Character' }).click();
  await expect(page.getByTestId('level')).toBeVisible();
  await page.unroute('**/src/views/guides.ts*');
  await page.reload();
  await page.getByRole('link', { name: 'Cooking' }).click();
  await expect(page.getByTestId('cooking-next')).toBeVisible();
});
