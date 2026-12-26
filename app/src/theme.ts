// The color scheme is a choice for this browser only, so it is not saved with the characters.
export const THEMES = [['teal', 'Teal'], ['charcoal', 'Charcoal']] as const;
type Theme = (typeof THEMES)[number][0];

// index.html reads the same key before the first paint, so the page never flashes the other colors.
const KEY = 'wowf-theme';
const root = document.documentElement;

export const theme = (): Theme => THEMES.find(([id]) => id === root.dataset.theme)?.[0] ?? 'teal';

export function setTheme(id: Theme) {
  root.dataset.theme = id;
  try { localStorage.setItem(KEY, id); } catch { /* Storage is full or blocked: the choice lasts until the page is reloaded. */ }
}
