import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import type { Patch } from '../shared/src/types.ts';
import { openAll } from './open.ts';

const DOCS = 'http://127.0.0.1:8180/emulator/v1/projects/demo-wowf/databases/(default)/documents';
const clear = async () => { expect((await fetch(DOCS, { method: 'DELETE' })).ok).toBe(true); };
test.beforeEach(async () => { await clear(); execFileSync('node', ['fixtures/seed.ts']); });

async function signIn(page: Page, who: string) {
  await page.goto('/#/settings/');
  await page.getByRole('button', { name: `Sign in as ${who}` }).click();
  await expect(page.getByText(`Signed in as ${who}`)).toBeVisible();
}
async function player(browser: Browser, who: string, options = {}) {
  const page = await (await browser.newContext(options)).newPage();
  await signIn(page, who);
  return page;
}
const go = (page: Page, hash: string) => page.goto(`/#/${hash}`);
const level = (page: Page) => page.getByTestId('level');
const bandanas = (page: Page, who: string) => page.getByRole('checkbox', { name: `${who} finished Red Leather Bandanas` });
/** Opens Westfall, where the quest these tests tick is listed. */
const openWestfall = async (...pages: Page[]) => { for (const p of pages) await p.getByTestId('zone-westfall').getByRole('button', { name: /^Westfall/, expanded: false }).click(); };
const patch = (value: number, more: Partial<Patch> = {}): Patch => ({ schema: 1, id: crypto.randomUUID(), characterId: 'steezi', source: 'screenshot',
  observedAt: new Date().toISOString(), preparedBy: 'Codex', changes: [{ section: 'sheet', key: 'level', value }], ...more });
async function paste(page: Page, p: Patch | string) {
  await page.getByLabel(/Paste the reply/).fill(typeof p === 'string' ? p : JSON.stringify(p));
  await page.getByRole('button', { name: 'Review', exact: true }).click();
}

test('a tick by one player reaches the other in both views without reloading', async ({ page, browser }, info) => {
  await signIn(page, 'Ian');
  const kaleb = await player(browser, 'Kaleb', info.project.use);
  const kalebSheet = await kaleb.context().newPage();
  await go(page, 'atlas/steezi-kaleb'); await go(kaleb, 'atlas/steezi-kaleb'); await go(kalebSheet, 'character/steezi');
  await openWestfall(page, kaleb);
  await expect(bandanas(kaleb, 'Steezi Beezi')).not.toBeChecked();
  await bandanas(page, 'Steezi Beezi').check();
  await expect(bandanas(kaleb, 'Steezi Beezi')).toBeChecked();
  await expect(kalebSheet.getByRole('checkbox', { name: 'Red Leather Bandanas, completed' })).toBeChecked();
  await expect(bandanas(kaleb, 'Kaleb Mart')).not.toBeChecked();
});

test('a level-up takes one tap and changes what the other player’s atlas says', async ({ page, browser }, info) => {
  await signIn(page, 'Ian');
  const kaleb = await player(browser, 'Kaleb', info.project.use);
  await go(page, 'character/steezi'); await go(kaleb, 'atlas/steezi');
  await expect(kaleb.getByTestId('zone-redridge-mountains')).toContainText('Later');
  await page.getByRole('button', { name: 'Level up' }).click();
  await expect(level(page)).toContainText('16');
  await expect(kaleb.getByTestId('zone-redridge-mountains')).toContainText('Fits now');
});

test('an agent patch built from Copy for chat can be reviewed, applied and undone', async ({ page }) => {
  await signIn(page, 'Ian'); await go(page, 'updates/steezi');
  await page.getByRole('button', { name: 'Copy for chat' }).click();
  const text = await page.getByRole('textbox', { name: 'Text for chat' }).inputValue();
  expect(text).toContain('"gear.Main hand"');
  await page.getByRole('button', { name: 'Close' }).click();
  const reply = JSON.parse(text.slice(text.lastIndexOf('Example:') + 8)) as Patch;
  reply.preparedBy = 'Codex';
  await paste(page, `Nice, 17!\n\`\`\`json\n${JSON.stringify(reply)}\n\`\`\``);
  const row = page.locator('[data-fact="sheet/level"]');
  await expect(row).toContainText('15'); await expect(row).toContainText('17'); await expect(row).toContainText('Will change');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await expect(page.getByText(/Ian, prepared by Codex · screenshot/)).toBeVisible();
  await go(page, 'character/steezi'); await expect(level(page)).toContainText('17');
  await go(page, 'updates/steezi');
  await page.getByRole('button', { name: 'Undo Level' }).first().click();
  await expect(page.getByText('Undone.')).toBeVisible();
  await go(page, 'character/steezi'); await expect(level(page)).toContainText('15');
});

test('visitors and strangers can look but not change anything', async ({ page }) => {
  await go(page, 'atlas/steezi-kaleb'); await openWestfall(page);
  await expect(bandanas(page, 'Steezi Beezi')).toBeDisabled();
  await signIn(page, 'Stranger');
  await expect(page.getByText(/waiting for access/)).toBeVisible();
  await go(page, 'character/steezi');
  await expect(level(page)).toContainText('15');
  await expect(page.getByRole('button', { name: 'Level up' })).toHaveCount(0);
  await go(page, 'updates/steezi');
  await expect(page.getByLabel(/Paste the reply/)).toHaveCount(0);
});

test('Kaleb can change only his character, and Ian can change both', async ({ page, browser }, info) => {
  const kaleb = await player(browser, 'Kaleb', info.project.use);
  await go(kaleb, 'atlas/steezi-kaleb'); await openWestfall(kaleb);
  await expect(bandanas(kaleb, 'Steezi Beezi')).toBeDisabled();
  await expect(bandanas(kaleb, 'Kaleb Mart')).toBeEnabled();
  await go(kaleb, 'updates/kaleb-mart'); await paste(kaleb, patch(17));
  await expect(kaleb.getByRole('alert')).toContainText('only change your own');
  await signIn(page, 'Ian'); await go(page, 'atlas/steezi-kaleb'); await openWestfall(page);
  await bandanas(page, 'Kaleb Mart').check();
  await go(kaleb, 'atlas/steezi-kaleb'); await expect(bandanas(kaleb, 'Kaleb Mart')).toBeChecked();
});

test('stale, repeated and unclear patches are handled as designed', async ({ page }) => {
  await signIn(page, 'Ian'); await go(page, 'updates/steezi');
  await paste(page, patch(12, { observedAt: '2026-12-01T00:00:00Z' }));
  await expect(page.getByText(/Older than what is saved/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nothing to apply' })).toBeDisabled();
  await page.getByRole('button', { name: 'Discard' }).click();

  const good = patch(16);
  await paste(page, good); await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await paste(page, good);
  await expect(page.getByText('Already saved')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nothing to apply' })).toBeDisabled();
  await page.getByRole('button', { name: 'Discard' }).click();

  await paste(page, patch(18, { observedAt: null }));
  await expect(page.getByRole('button', { name: 'Settle 1 first' })).toBeDisabled();
  await page.getByRole('button', { name: 'Keep current' }).click();
  await expect(page.getByRole('button', { name: 'Nothing to apply' })).toBeDisabled();
  await page.getByRole('button', { name: 'Use new' }).click();
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await go(page, 'character/steezi'); await expect(level(page)).toContainText('18');
});

test('an offline change stays pending, then saves after reconnecting', async ({ page, browser }, info) => {
  await signIn(page, 'Ian'); await go(page, 'character/steezi');
  const kaleb = await player(browser, 'Kaleb', info.project.use);
  await go(kaleb, 'character/steezi');
  await page.context().setOffline(true);
  await expect(page.getByText(/You are offline/)).toBeVisible();
  await page.getByRole('button', { name: 'Level up' }).click();
  await expect(level(page)).toContainText('16');
  await expect(page.locator('[data-status=pending]')).toContainText('Level');
  await expect(level(kaleb)).toContainText('15');
  await page.context().setOffline(false);
  await expect(level(kaleb)).toContainText('16', { timeout: 20_000 });
  await expect(page.locator('[data-status]')).toHaveCount(0);
});

test('a choice approved offline is asked again if the fact changed meanwhile', async ({ page, browser }, info) => {
  await signIn(page, 'Ian'); await go(page, 'updates/steezi');
  const other = await player(browser, 'Ian', info.project.use);
  await go(other, 'character/steezi');
  await paste(page, patch(18, { observedAt: null }));
  await page.getByRole('button', { name: 'Use new' }).click();
  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.locator('[data-status=pending]')).toContainText('Level');
  await other.getByRole('button', { name: 'Level up' }).click();
  await expect(level(other)).toContainText('16');
  await expect(other.locator('[data-status]')).toHaveCount(0);
  await page.context().setOffline(false);
  await expect(page.locator('[data-status=review]')).toContainText('needs your decision', { timeout: 20_000 });
  await expect(level(other)).toContainText('16');
  await page.locator('[data-status=review]').getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('[data-fact="sheet/level"]')).toContainText('16');
  await expect(page.getByRole('button', { name: 'Settle 1 first' })).toBeDisabled();
});

test('keeping a value offline is asked again if that value changed meanwhile', async ({ page, browser }, info) => {
  await signIn(page, 'Ian'); await go(page, 'updates/steezi');
  const other = await player(browser, 'Ian', info.project.use);
  await go(other, 'character/steezi');
  await paste(page, patch(18, { observedAt: null, changes: [{ section: 'sheet', key: 'level', value: 18 }, { section: 'sheet', key: 'gear.Wand', value: { name: 'Test Idol' } }] }));
  await page.getByRole('button', { name: 'Keep current' }).click();
  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.locator('[data-status=pending]')).toContainText('Wand');
  await other.getByRole('button', { name: 'Level up' }).click();
  await expect(level(other)).toContainText('16');
  await expect(other.locator('[data-status]')).toHaveCount(0);
  await page.context().setOffline(false);
  await expect(page.locator('[data-status=review]')).toContainText('needs your decision', { timeout: 20_000 });
  await expect(other.getByText('Test Idol')).toHaveCount(0);
  await page.locator('[data-status=review]').getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('[data-fact="sheet/level"]')).toContainText('16');
  await expect(page.getByRole('button', { name: 'Settle 1 first' })).toBeDisabled();
});

test('an undo that made a fact unknown can itself be undone', async ({ page }) => {
  await signIn(page, 'Ian'); await go(page, 'updates/steezi');
  await paste(page, patch(0, { changes: [{ section: 'sheet', key: 'gear.Wand', value: { name: 'Test Idol' } }] }));
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  const undo = page.getByRole('button', { name: 'Undo Wand' });
  await expect(undo).toHaveCount(1); await undo.first().click();
  await expect(undo).toHaveCount(2);
  await go(page, 'character/steezi'); await expect(level(page)).toBeVisible(); await expect(page.getByText('Test Idol')).toHaveCount(0);
  await expect(page.getByText('Wand', { exact: true })).toHaveCount(0); // Unknown, so not listed. A known-empty slot would be.
  await go(page, 'updates/steezi'); await undo.first().click();
  await expect(undo).toHaveCount(3);
  await go(page, 'character/steezi'); await expect(page.getByText('Test Idol')).toBeVisible();
});

test('an old browser save imports once, however often it is applied', async ({ page }) => {
  const out = execFileSync('node', ['tools/import-browser-save.ts', 'steezi', 'fixtures/old-browser-save.json', '2026-12-21T00:00:00Z'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  await signIn(page, 'Ian'); await go(page, 'updates/steezi');
  await paste(page, out); await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await paste(page, out);
  await expect(page.getByRole('button', { name: 'Nothing to apply' })).toBeDisabled();
  await go(page, 'character/steezi');
  await expect(page.getByText('Gardening Gloves')).toBeVisible(); await expect(level(page)).toContainText('16');
});

test('a large update saves in parts, and one part can be undone', async ({ page }) => {
  await signIn(page, 'Ian'); await go(page, 'updates/steezi');
  await paste(page, patch(0, { changes: Array.from({ length: 9 }, (_, i) => ({ section: 'goals' as const, key: `route.stage-${i + 1}`, value: true })) }));
  await expect(page.getByText('This saves in 2 parts.')).toBeVisible();
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await expect(page.getByText('part 1 of 2')).toBeVisible(); await expect(page.getByText('part 2 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Undo 7 facts' }).click();
  await expect(page.getByText('Undone.')).toBeVisible();
  await go(page, 'updates/kaleb-mart'); await go(page, 'updates/steezi');
  await expect(page.getByRole('button', { name: 'Undo 7 facts' })).toHaveCount(2);
});

test('parts that need another look stay in this browser, and only their rows are asked again', async ({ page, browser }, info) => {
  await signIn(page, 'Ian'); await go(page, 'updates/steezi');
  const other = await player(browser, 'Ian', info.project.use);
  await go(other, 'updates/steezi');
  const large = patch(0, { observedAt: new Date(Date.now() - 60_000).toISOString(), changes: [
    { section: 'sheet', key: 'gear.Wand', value: { name: 'First Wand' } }, { section: 'sheet', key: 'gear.Relic', value: { name: 'First Relic' } },
    ...Array.from({ length: 15 }, (_, i) => ({ section: 'goals' as const, key: `route.stage-${i + 1}`, value: true }))] });
  await paste(page, large);
  await expect(page.getByText('This saves in 3 parts.')).toBeVisible();
  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.locator('[data-status=pending]')).toHaveCount(3);
  // Someone else changes a fact in parts 1 and 3 while they wait.
  await paste(other, patch(0, { observedAt: null, changes: [{ section: 'sheet', key: 'gear.Wand', value: { name: 'Other Wand' } }, { section: 'goals', key: 'route.stage-15', value: false }] }));
  await other.getByRole('button', { name: 'Apply' }).click();
  await expect(other.getByText('Saved.', { exact: true })).toBeVisible();
  await page.context().setOffline(false);
  const waiting = page.locator('[data-status=review]');
  await expect(waiting).toHaveCount(2, { timeout: 20_000 });
  await waiting.first().getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('[data-fact]')).toHaveCount(7);
  // Opening the review does not use up the saved copy.
  await page.reload();
  await expect(waiting).toHaveCount(2);
  await waiting.first().getByRole('button', { name: 'Review' }).click();
  await page.getByRole('button', { name: 'Use new' }).click();
  await page.getByRole('button', { name: 'Apply' }).click();
  // The next part opens by itself, with only its own rows.
  await expect(page.locator('[data-fact]')).toHaveCount(3);
  await expect(page.locator('[data-fact="goals/route.stage-15"]')).toBeVisible();
  await expect(waiting).toHaveCount(1);
  await page.getByRole('button', { name: 'Keep current' }).click();
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await expect(waiting).toHaveCount(0);
  await go(page, 'character/steezi'); await expect(page.getByText('First Wand')).toBeVisible();
});

test('keeping every current value finishes a waiting part and opens the next', async ({ page, browser }, info) => {
  await signIn(page, 'Ian'); await go(page, 'updates/steezi');
  const other = await player(browser, 'Ian', info.project.use);
  await go(other, 'updates/steezi');
  const stages = (...n: number[]) => n.map(i => ({ section: 'goals' as const, key: `route.stage-${i}`, value: true }));
  await paste(page, patch(0, { observedAt: new Date(Date.now() - 60_000).toISOString(), changes: stages(1, 2, 3, 4, 5, 6, 7, 8) }));
  await page.context().setOffline(true);
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.locator('[data-status=pending]')).toHaveCount(2);
  await paste(other, patch(0, { observedAt: null, changes: stages(1, 8).map(c => ({ ...c, value: false })) }));
  await other.getByRole('button', { name: 'Apply' }).click();
  await expect(other.getByText('Saved.', { exact: true })).toBeVisible();
  await page.context().setOffline(false);
  const waiting = page.locator('[data-status=review]');
  await expect(waiting).toHaveCount(2, { timeout: 20_000 });
  await waiting.nth(1).getByRole('button', { name: 'Review' }).click();
  await expect(page.locator('[data-fact]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Keep current' }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(waiting).toHaveCount(1);
  await expect(page.locator('[data-fact]')).toHaveCount(7);
  await page.reload();
  await expect(waiting).toHaveCount(1);
});

test('a downloaded backup restores the same data', async ({ page }) => {
  await signIn(page, 'Ian');
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download backup' }).click();
  const file = await (await waiting).path();
  expect(readFileSync(file, 'utf8')).not.toContain('@example.com');
  await go(page, 'character/steezi'); await expect(level(page)).toContainText('15');
  await clear(); await expect(page.getByText('Choose a character.')).toBeVisible();
  execFileSync('node', ['tools/restore.ts', file]);
  await expect(level(page)).toContainText('15'); await expect(page.getByText('Gritroot Staff', { exact: true })).toBeVisible();
});

test('skills are listed by name, and quests by level', async ({ page }) => {
  await go(page, 'character/steezi');
  const card = (name: string) => page.locator('section', { has: page.getByRole('heading', { name, exact: true }) });
  await expect(card('Skills').locator('li').first()).toContainText('Alchemy');
  const skills = await card('Skills').locator('li span').allInnerTexts();
  expect(skills).toEqual([...skills].sort((a, b) => a.localeCompare(b, 'en')));
  // The level is not on the screen, so it comes from the profile the test data was made from.
  const profile = readFileSync('companion/characters/steezi/profile.js', 'utf8');
  const quests = await card('Quest log').locator('li b').allInnerTexts();
  const levels = quests.map(q => Number(new RegExp(`"name": ${JSON.stringify(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')},\\s*"level": (\\d+)`).exec(profile)?.[1]));
  expect(quests.length).toBeGreaterThan(3); expect(levels).not.toContain(NaN);
  expect(levels).toEqual([...levels].sort((a, b) => a - b));
});

test('works by keyboard, keeps focus, and fits the screen', async ({ page }, info) => {
  const problems: string[] = [];
  page.on('pageerror', e => problems.push(e.message));
  await signIn(page, 'Ian');
  for (const hash of ['character/steezi', 'stats/steezi', 'builds/toki-ironlung', 'builds/steezi', 'atlas/steezi-kaleb', 'professions/steezi', 'cooking/steezi', 'macros/steezi', 'updates/steezi', 'settings/']) {
    await go(page, hash); await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), hash).toBeLessThanOrEqual(0);
    await expect(page.locator('nav a[aria-current=page]')).toHaveAttribute('href', new RegExp(`#/${hash.split('/')[0]}/`));
    await fits();
    await page.screenshot({ path: `test-results/shots/${info.project.name}-${hash.split('/')[0]}.png`, fullPage: true });
    await openAll(page); await fits();
  }
  await go(page, 'character/steezi');
  await page.getByRole('button', { name: 'Level up' }).focus();
  await page.keyboard.press('Enter'); await expect(level(page)).toContainText('16');
  await expect(page.getByRole('button', { name: 'Level up' })).toBeFocused();
  await page.keyboard.press('Enter'); await expect(level(page)).toContainText('17');
  expect(problems).toEqual([]);
});
