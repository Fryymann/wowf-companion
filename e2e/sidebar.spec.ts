import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';

const DOCS = 'http://127.0.0.1:8180/emulator/v1/projects/demo-wowf/databases/(default)/documents';
test.beforeEach(async () => { await fetch(DOCS, { method: 'DELETE' }); execFileSync('node', ['fixtures/seed.ts']); });
async function signIn(page: Page, who: string) {
  await page.goto('/#/settings/');
  await page.getByRole('button', { name: `Sign in as ${who}` }).click();
  await expect(page.getByText(`Signed in as ${who}`)).toBeVisible();
}
const side = (page: Page) => page.locator('.side');
/** On a phone the sidebar is one line until it is pressed. */
async function open(page: Page) {
  const toggle = page.locator('#side-toggle');
  await expect(side(page)).toBeVisible();
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
}

test('the character being played is remembered, and stays put while looking at someone else', async ({ page }) => {
  await signIn(page, 'Ian');
  await open(page);
  await side(page).getByRole('button', { name: 'Kaleb', exact: true }).click();
  await expect(side(page).locator('.name')).toHaveText('Kaleb Mart');
  await page.reload();
  await expect(side(page).locator('.name')).toHaveText('Kaleb Mart');
  await page.getByRole('link', { name: 'Plan', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kaleb’s plan' })).toBeVisible();
  await page.getByLabel('Character', { exact: true }).selectOption('steezi');
  await expect(page.getByRole('heading', { name: 'Steezi’s plan' })).toBeVisible();
  await expect(side(page).locator('.name')).toHaveText('Kaleb Mart');
  await page.getByRole('link', { name: 'Back to Kaleb Mart' }).click();
  await expect(page.getByRole('heading', { name: 'Kaleb’s plan' })).toBeVisible();
});

test('switching character works when the app is opened at its plain address', async ({ page }) => {
  await signIn(page, 'Ian');
  for (const address of ['/', '/#/']) {
    await page.goto('about:blank');
    await page.goto(address);
    await open(page);
    for (const [id, name] of [['kaleb-mart', 'Kaleb'], ['steezi', 'Steezi']] as const) {
      await side(page).getByRole('button', { name, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`#/character/${id}$`));
      await expect(page.getByRole('link', { name: 'Character', exact: true })).toHaveAttribute('aria-current', 'page');
    }
  }
});

test('a base fills the sidebar on every page, and the partner can join it', async ({ page }) => {
  await signIn(page, 'Ian');
  await open(page);
  await side(page).getByRole('button', { name: 'Steezi', exact: true }).click();
  await side(page).getByLabel('Where Steezi is based').selectOption('wetlands');
  const look = side(page).getByTestId('side-look');
  await expect(look).toContainText('Sharp Claw');
  await expect(side(page).getByTestId('side-gear')).toBeVisible();
  await expect(side(page).getByTestId('side-partner')).toContainText('Minor Arcane Elixir');
  await page.goto('/#/macros/steezi');
  await expect(look).toContainText('Sharp Claw');
  await side(page).getByRole('button', { name: 'Kaleb', exact: true }).click();
  await side(page).getByRole('button', { name: 'Join Steezi in Wetlands' }).click();
  await expect(side(page).getByTestId('side-base')).toContainText('Menethil Harbor');
  await expect(page.locator('.queue')).toHaveCount(0);
});

test('opening a card in a scrolled sidebar moves neither the sidebar nor the page', async ({ page, isMobile }) => {
  test.skip(isMobile, 'On a phone the sidebar scrolls with the page.');
  await page.setViewportSize({ width: 1280, height: 500 });
  await signIn(page, 'Ian');
  await side(page).getByRole('button', { name: 'Steezi', exact: true }).click();
  await side(page).getByLabel('Where Steezi is based').selectOption('wetlands');
  await expect(page.locator('.queue')).toHaveCount(0);
  await page.goto('/#/character/steezi');
  await expect(page.getByTestId('level')).toBeVisible();
  const at = () => page.evaluate(() => [scrollY, document.querySelector('.side')!.scrollTop]);
  await side(page).evaluate(el => { el.scrollTop = 300; });
  expect(await at()).toEqual([0, 300]);
  const id = await side(page).locator('li .fold[aria-expanded=false]').evaluateAll(all => all.find(b => { const { top, bottom } = b.getBoundingClientRect(); return top > 100 && bottom < 400; })!.id);
  const card = page.locator(`[id="${id}"]`);
  await card.click();
  await expect(card).toHaveAttribute('aria-expanded', 'true');
  expect(await at()).toEqual([0, 300]);
});

test('gear a character wears is not suggested, in the sidebar or on the Base page', async ({ page }) => {
  await signIn(page, 'Ian');
  const wear = async (who: string, item: string) => {
    await page.goto(`/#/character/${who}`);
    await page.getByRole('button', { name: 'Add another slot' }).click();
    await page.locator('#gear-slot').selectOption('Relic');
    await page.locator('#gear-name').fill(item);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator('#gear-Relic')).toContainText(item);
  };
  await open(page);
  for (const name of ['Kaleb', 'Steezi']) {
    await side(page).getByRole('button', { name, exact: true }).click();
    while (Number(await side(page).locator('.lvl b').textContent()) < 24) await side(page).getByRole('button', { name: /^Raise/ }).click();
    await side(page).getByLabel(`Where ${name} is based`).selectOption('wetlands');
  }
  // One planned piece and one suggestion.
  const own = side(page).getByTestId('side-gear'), theirs = side(page).getByTestId('side-partner');
  await own.getByRole('button', { name: /^Mariner Boots/ }).click();
  await own.getByRole('button', { name: 'Add to plan' }).click();
  await expect(own.getByRole('button', { name: /^Mariner Boots/ })).toContainText('Planned');
  await expect(theirs).toContainText('Fen Keeper Robe');
  const onBase = async (who: string) => {
    await page.goto(`/#/base/${who}`);
    const gear = page.getByTestId(`base-gear-${who}`), title = gear.getByRole('button', { name: /^Gear for/ });
    if (await title.getAttribute('aria-expanded') === 'false') await title.click();
    await expect(gear.locator('.piece').first()).toBeVisible();
    return gear;
  };
  await expect(await onBase('steezi')).toContainText('Mariner Boots');
  await expect(await onBase('kaleb-mart')).toContainText('Fen Keeper Robe');
  await wear('steezi', 'Mariner Boots');
  await expect(own).not.toContainText('Mariner Boots');
  await wear('kaleb-mart', 'Fen Keeper Robe');
  await expect(theirs).not.toContainText('Fen Keeper Robe');
  await expect(await onBase('steezi')).not.toContainText('Mariner Boots');
  await expect(await onBase('kaleb-mart')).not.toContainText('Fen Keeper Robe');
});

test('both color schemes use one text size everywhere, and keep the sidebar plain', async ({ page }) => {
  const size = (where: string) => page.locator(where).first().evaluate(e => getComputedStyle(e).fontSize);
  for (const theme of ['teal', 'charcoal']) {
    await page.goto('/#/character/steezi');
    await page.evaluate(t => localStorage.setItem('wowf-theme', t), theme);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(side(page)).toBeVisible();
    await expect(page.locator('main .quests b').first()).toBeVisible();
    expect(await size('main .quests b')).toBe(await size('.side'));
    expect(await size('main .quests small')).toBe(await size('.side .who small'));
    // Charcoal draws boxes around cards on the pages. The sidebar stays plain in both.
    await expect(page.locator('main .card').first()).toHaveCSS('border-left-width', theme === 'charcoal' ? '1px' : '0px');
    await expect(page.locator('.side .card').first()).toHaveCSS('border-left-width', '0px');
  }
});

test('the sidebar is one narrow column, and every section in it folds and stays folded', async ({ page, isMobile }) => {
  if (!isMobile) await page.setViewportSize({ width: 1920, height: 700 });
  await signIn(page, 'Ian');
  await open(page);
  await side(page).getByRole('button', { name: 'Steezi', exact: true }).click();
  await side(page).getByLabel('Where Steezi is based').selectOption('wetlands');
  await expect(page.locator('.queue')).toHaveCount(0);
  if (!isMobile) expect((await side(page).boundingBox())!.width).toBeLessThanOrEqual(300);
  const parts = side(page).locator('.card'), titles = side(page).locator('h2 .fold');
  const count = await titles.count();
  expect(count).toBeGreaterThanOrEqual(5);
  expect(new Set(await parts.evaluateAll(all => all.map(e => Math.round(e.getBoundingClientRect().left)))).size).toBe(1);
  // From the last one up, with the panel scrolled to it. The page beside it stays where it is.
  for (let i = count - 1; i >= 0; i--) {
    const title = titles.nth(i);
    if (await title.getAttribute('aria-expanded') === 'false') continue;
    await title.click();
    await expect(title).toHaveAttribute('aria-expanded', 'false');
    await expect(title).toBeInViewport();
    if (!isMobile) expect(await page.evaluate(() => scrollY)).toBe(0);
  }
  await expect(side(page).getByTestId('side-base')).toContainText('Wetlands');
  await page.reload();
  await open(page);
  await expect(side(page).locator('h2 .fold[aria-expanded=false]')).toHaveCount(count);
});

test('a level gained is saved from the sidebar', async ({ page }) => {
  await signIn(page, 'Ian');
  await open(page);
  await side(page).getByRole('button', { name: 'Steezi', exact: true }).click();
  const level = Number(await side(page).locator('.lvl b').textContent());
  await side(page).getByRole('button', { name: /^Raise/ }).click();
  await expect(side(page).locator('.lvl b')).toHaveText(String(level + 1));
  await side(page).getByLabel('Where Steezi is based').selectOption('westfall');
  await expect(page.locator('.queue')).toHaveCount(0);
  await page.goto('/#/character/steezi');
  await expect(page.getByTestId('level')).toContainText(String(level + 1));
});

test('a visitor sees the sidebar and cannot change anything from it', async ({ page }) => {
  await page.goto('/#/character/steezi');
  await open(page);
  await expect(side(page).getByRole('button', { name: 'Steezi', exact: true })).toBeVisible();
  await expect(side(page).getByRole('button', { name: /^Raise/ })).toHaveCount(0);
  await expect(side(page).locator('select')).toHaveCount(0);
});
