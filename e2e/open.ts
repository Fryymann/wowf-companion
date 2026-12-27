import type { Locator, Page } from '@playwright/test';

/** Opens every closed section and card inside `where`, including the ones that appear while opening. */
export async function openAll(where: Page | Locator) {
  await where.locator('[aria-expanded]').first().waitFor();
  const closed = where.locator('[aria-expanded=false]');
  while (await closed.count()) await closed.first().evaluate(b => (b as HTMLButtonElement).click());
}
/** Opens one section by its title. */
export const openSection = (page: Page, name: string) => page.locator('h2').getByRole('button', { name, exact: true, expanded: false }).click();
