import { expect, test, type Page } from '@playwright/test';

const look = (page: Page) => page.evaluate(() => {
  const s = getComputedStyle(document.body);
  return { background: s.backgroundColor, font: s.fontFamily };
});

test('the color scheme can be changed without signing in, and is remembered in this browser', async ({ page, browser }) => {
  await page.goto('/#/settings/');
  const teal = page.getByRole('button', { name: 'Teal' });
  const charcoal = page.getByRole('button', { name: 'Charcoal' });
  await expect(teal).toHaveAttribute('aria-pressed', 'true');
  const before = await look(page);

  await charcoal.click();
  await expect(charcoal).toHaveAttribute('aria-pressed', 'true');
  await expect(charcoal).toBeFocused();
  await expect(teal).toHaveAttribute('aria-pressed', 'false');
  const after = await look(page);
  expect(after.background).not.toBe(before.background);
  expect(after.font).toContain('IBM Plex Mono');

  // Without the app's own code, only the script in the page itself can have set it.
  await page.route('**/src/main.ts*', route => route.abort());
  await page.reload();
  expect(await look(page)).toEqual(after);
  await page.unroute('**/src/main.ts*');

  const other = await (await browser.newContext()).newPage();
  await other.goto('/#/settings/');
  expect(await look(other)).toEqual(before);

  await page.reload();
  await teal.click();
  expect(await look(page)).toEqual(before);
});
