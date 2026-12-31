import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { openAll, openSection } from './open.ts';

const DOCS = 'http://127.0.0.1:8180/emulator/v1/projects/demo-wowf/databases/(default)/documents';
test.beforeEach(async () => { await fetch(DOCS, { method: 'DELETE' }); execFileSync('node', ['fixtures/seed.ts']); });
const signIn = async (page: Page) => {
  await page.goto('/#/settings/'); await page.getByRole('button', { name: 'Sign in as Ian' }).click();
  await expect(page.getByText('Signed in as Ian')).toBeVisible();
};

test('facts from a screenshot are checked, saved once, and then drive the next step', async ({ page }) => {
  await signIn(page); await page.goto('/#/professions/steezi');
  await expect(page.getByTestId('profession')).toContainText('87 / 150');
  await page.getByRole('button', { name: 'Check and save' }).click();
  await expect(page.getByText('Alchemy: Elixir of Wisdom')).toBeVisible();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await page.goto('/#/professions/steezi');
  await expect(page.getByTestId('profession')).toContainText('192 / 225');
  await expect(page.getByTestId('snapshot')).toHaveCount(0);
  const next = page.getByTestId('profession-next');
  await expect(next).toContainText('Make Elixir of Agility until 205');
  await expect(next).toContainText('13 Goldthorn');
  await expect(next).toContainText('Herbalism 170, and you have 166');
  await page.reload();
  await expect(next).toContainText('Make Elixir of Agility until 205');
  // Undoing one part offers just those facts again, and they can be saved again.
  await page.goto('/#/updates/steezi');
  await page.getByRole('button', { name: /^Undo/ }).first().click();
  await expect(page.getByText('Undone.')).toBeVisible();
  await page.goto('/#/professions/steezi');
  await page.getByRole('button', { name: 'Check and save' }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await page.goto('/#/professions/steezi');
  await expect(page.getByTestId('profession')).toContainText('192 / 225');
  await expect(page.getByTestId('snapshot')).toHaveCount(0);
});

test('Steezi’s newest screenshot updates the level and gear', async ({ page }) => {
  await signIn(page); await page.goto('/#/professions/steezi');
  await page.getByRole('button', { name: 'Check and save' }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await page.goto('/#/character/steezi');
  await expect(page.getByTestId('level')).toContainText('27');
  await expect(page.locator('#gear-Wrists')).toContainText('Scouting Bracers');
  await expect(page.getByTestId('talents')).toContainText('Heart of the Wild5');
  await expect(page.getByTestId('talents')).not.toContainText('Improved Wrath');
  await expect(page.locator('#gear-Main-hand')).toContainText('Knight’s Lance');
  await expect(page.locator('#gear-Head')).toContainText('Azure Silk Hood');
  await expect(page.locator('#gear-Ring-1')).toContainText('Ring of the Moon');
  await expect(page.locator('#gear-Waist')).toContainText('Aquarius Belt');
  await expect(page.locator('#gear-Back')).toContainText('Resilient Poncho');
  await expect(page.locator('#gear-Relic')).toContainText('Idol of Shifting Tides');
  await page.goto('/#/cooking/steezi'); await openSection(page, 'Recipes');
  const recipes = page.getByTestId('recipes');
  await expect(recipes.getByRole('button', { name: 'Spider Sausage You know it', exact: true })).toBeVisible();
  await expect(recipes.getByRole('button', { name: 'Roast Raptor', exact: true })).toBeVisible();
});

test('keeping a current value over a screenshot does not bring the offer back', async ({ page }) => {
  await signIn(page); await page.goto('/#/updates/steezi');
  // No time is known for this value, so the screenshot cannot replace it on its own.
  const undated = { schema: 1, id: crypto.randomUUID(), characterId: 'steezi', source: 'import', observedAt: null, changes: [{ section: 'goals', key: 'recipe.3171', value: 'wanted' }] };
  await page.getByLabel(/Paste the reply/).fill(JSON.stringify(undated));
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await page.goto('/#/professions/steezi');
  await page.getByRole('button', { name: 'Check and save' }).click();
  await page.getByRole('button', { name: 'Keep current' }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await page.goto('/#/professions/steezi');
  await expect(page.getByTestId('profession')).toContainText('192 / 225');
  await expect(page.getByTestId('snapshot')).toHaveCount(0);
});

test('a wanted recipe joins the chase list, and a learned one leaves it', async ({ page }) => {
  await signIn(page); await page.goto('/#/professions/steezi');
  const chase = page.getByTestId('chase'), all = page.getByTestId('recipes');
  await expect(chase.getByText('Elixir of Lesser Fortitude', { exact: true })).toHaveCount(0);
  await openSection(page, 'All recipes in this guide');
  await page.getByLabel(/Find a recipe/).pressSequentially('lesser fortitude');
  await expect(page.getByLabel(/Find a recipe/)).toBeFocused(); await openAll(all);
  await all.getByRole('button', { name: 'Want it: Elixir of Lesser Fortitude' }).click();
  await expect(chase.getByText('Elixir of Lesser Fortitude', { exact: true })).toBeVisible();
  await all.getByRole('button', { name: 'I know it: Elixir of Lesser Fortitude' }).click();
  await expect(chase.getByText('Elixir of Lesser Fortitude', { exact: true })).toHaveCount(0);
  await expect(all.getByRole('button', { name: 'Elixir of Lesser Fortitude You know it', exact: true })).toBeVisible();
  await page.reload();
  await expect(chase).toContainText('Mana Potion');
  await expect(chase.getByText('Elixir of Lesser Fortitude', { exact: true })).toHaveCount(0);
});

test('an unknown Tailoring skill stays unknown until it is entered', async ({ page }) => {
  await signIn(page); await page.goto('/#/professions/kaleb-mart');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tailoring');
  await expect(page.getByTestId('profession')).toContainText('Unknown');
  await expect(page.getByTestId('profession-next')).toContainText('not recorded');
  await page.getByRole('button', { name: 'Update', exact: true }).click();
  await page.getByLabel('Skill now').fill('60');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByTestId('profession-next')).toContainText('Learn Journeyman Tailoring');
  await expect(page.getByTestId('profession-next')).toContainText('Make Bolt of Woolen Cloth until 70');
  await page.getByRole('button', { name: 'Alchemy', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Alchemy');
});

test('Kaleb trades Herbalism for Enchanting', async ({ page }) => {
  await signIn(page); await page.goto('/#/character/kaleb-mart');
  const herbalism = page.getByRole('listitem').filter({ hasText: /^Herbalism/ });
  await expect(herbalism).toContainText('23 / 75');
  await page.getByRole('button', { name: 'Check and save' }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await page.goto('/#/character/kaleb-mart');
  await expect(page.getByTestId('level')).toContainText('27');
  await expect(page.locator('#gear-Legs')).toContainText('Darkweave Breeches');
  await expect(page.getByTestId('talents')).toContainText('Missile Barrage2');
  await expect(herbalism).toContainText('Given up');
  await page.goto('/#/professions/kaleb-mart');
  await page.getByRole('button', { name: 'Enchanting', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Enchanting');
  await expect(page.getByTestId('profession')).toContainText('29 / 75');
  await expect(page.getByTestId('chase')).toContainText('Glimmering Staff');
});

test('a new character starts from screenshots, and the guide follows them', async ({ page }) => {
  await signIn(page); await page.goto('/#/professions/toki-ironlung');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Leatherworking');
  await expect(page.getByTestId('profession')).toContainText('Unknown');
  await page.getByRole('button', { name: 'Check and save' }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await page.goto('/#/professions/toki-ironlung');
  await expect(page.getByTestId('snapshot')).toHaveCount(0);
  const next = page.getByTestId('profession-next');
  await expect(next).toContainText('Make Embossed Leather Gloves until 70');
  await expect(next).toContainText('66 Light Leather');
  await expect(next).toContainText('Skinning is at its limit of 75');
  await page.goto('/#/character/toki-ironlung');
  await expect(page.getByTestId('level')).toContainText('14');
  await expect(page.getByText('Severing Axe')).toBeVisible();
  await expect(page.getByText('Swaps with Rodentia Flint Axe and Infantry Shield')).toBeVisible();
});

test('an update waiting to be saved is offered wherever a player looks for it', async ({ page }) => {
  const offer = page.getByTestId('snapshot'), save = offer.getByRole('button', { name: 'Check and save' }), signInHere = offer.getByRole('button', { name: 'Sign in with Google' });
  for (const tab of ['character', 'updates', 'professions']) {
    await page.goto(`/#/${tab}/toki-ironlung`);
    await expect(offer).toContainText('39 facts from screenshots are ready for Toki Ironlung'); await expect(offer).toContainText('You are not signed in');
    await expect(signInHere).toBeVisible(); await expect(save).toHaveCount(0);
  }
  const popup = page.waitForEvent('popup'); await signInHere.click(); await (await popup).close();
  await signIn(page); await expect(offer).toHaveCount(0);
  for (const tab of ['character', 'updates', 'professions']) {
    await page.goto(`/#/${tab}/toki-ironlung`);
    await expect(save).toBeVisible(); await expect(signInHere).toHaveCount(0);
  }
  // It opens at the top of the page, even after scrolling down on another one.
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Updates' }).click(); await expect(save).toBeInViewport({ ratio: 1 });
  // Leaving the preview without saving keeps the offer.
  await save.click(); await expect(page.getByRole('button', { name: 'Apply', exact: true })).toBeVisible(); await expect(offer).toHaveCount(0);
  await page.getByRole('link', { name: 'Character', exact: true }).click(); await save.click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible(); await expect(offer).toHaveCount(0);
});

test('a player is not offered another player’s update', async ({ page }) => {
  await page.goto('/#/settings/'); await page.getByRole('button', { name: 'Sign in as Kaleb' }).click();
  await expect(page.getByText('Signed in as Kaleb')).toBeVisible();
  await page.goto('/#/updates/philip-fore'); await expect(page.getByRole('button', { name: 'Check and save' })).toBeVisible();
  await page.goto('/#/updates/toki-ironlung'); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Updates');
  await expect(page.locator('main .hero')).toContainText('Toki Ironlung'); await expect(page.getByTestId('snapshot')).toHaveCount(0);
});

test('an admin can save another player’s screenshots, and empty slots show as empty', async ({ page }) => {
  await signIn(page); await page.goto('/#/professions/philip-fore');
  await page.getByRole('button', { name: 'Check and save' }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true }).first()).toBeVisible();
  await page.goto('/#/professions/philip-fore');
  await expect(page.getByTestId('snapshot')).toHaveCount(0);
  await expect(page.getByTestId('profession')).toContainText('50 / 75');
  await expect(page.getByTestId('profession-next')).toContainText('Learn Journeyman Engineering');
  await page.goto('/#/character/philip-fore');
  await expect(page.getByTestId('level')).toContainText('13');
  await expect(page.locator('#gear-Waist')).toContainText('Empty');
  await expect(page.locator('#gear-Ranged')).toHaveCount(0); // The gun has no name in the screenshots.
});

test('Engineering says which tools and how much Mining each step takes', async ({ page }) => {
  await signIn(page); await page.goto('/#/professions/philip-fore');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Engineering');
  await page.getByRole('button', { name: 'Update', exact: true }).click();
  await page.getByLabel('Skill now').fill('32');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const next = page.getByTestId('profession-next');
  await expect(next).toContainText('Make Handful of Copper Bolts until 45');
  await expect(next).toContainText('You need: Blacksmith Hammer, Anvil');
  await expect(next).toContainText('13 Copper Bar');
  await expect(next).toContainText('Mining 1.');
});

test('a visitor can read the guide but not change it', async ({ page }) => {
  await page.goto('/#/professions/steezi');
  await expect(page.getByTestId('chase')).toContainText('Mana Potion'); await openAll(page);
  for (const name of ['Check and save', 'Update', /^Want it/, /^I know it/]) await expect(page.getByRole('button', { name })).toHaveCount(0);
});
