import { h, type Child } from './dom.ts';
import { changed } from './store.ts';

// Every section and card in the app opens and closes through this file, so they all look and work the same.
type Choices = Map<string, boolean>;
const KEY = 'wowf-sections';
/** What the player opened or closed, only where it differs from how it starts. Sections are remembered in this browser. */
const sections: Choices = new Map(read());
/** Cards, and sections during a search, start over when the page is reloaded. */
const brief: Choices = new Map();

function read(): [string, boolean][] {
  try { return Object.entries(JSON.parse(localStorage.getItem(KEY) ?? '{}') as object).filter((e): e is [string, boolean] => typeof e[1] === 'boolean'); } catch { return []; }
}
function flip(choices: Choices, key: string, start: boolean) {
  const now = !(choices.get(key) ?? start);
  if (now === start) choices.delete(key); else choices.set(key, now);
  if (choices === sections) try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(sections))); } catch { /* Storage is full or blocked: the choice lasts until the page is reloaded. */ }
  changed();
}
const title = (id: string, name: Child, open: boolean, onclick: () => void) =>
  h('button', { id: `open-${id.replaceAll(' ', '-')}`, class: 'fold', 'aria-expanded': String(open), onclick }, h('span', null, name));

interface Options {
  /** Open until the player closes it. */
  open?: boolean;
  /** A search, or an update to review. Each one opens the section, and closing it then lasts only for that one. */
  during?: string;
  class?: string;
  testid?: string;
  /** Shown even while the section is closed. */
  always?: Child;
}
/** A section with a title that opens and closes it. `content` runs only while it is open. */
export function section(key: string, name: Child, content: () => Child, o: Options = {}) {
  const during = o.during?.trim(), choices = during ? brief : sections, start = !!during || !!o.open, id = during ? `${key} ${during}` : key;
  const open = choices.get(id) ?? start;
  return h('section', { class: `card ${o.class ?? ''}`.trim(), 'data-testid': o.testid }, h('h2', null, title(key, name, open, () => flip(choices, id, start))), o.always, open && content());
}
/** A card in a list with the class `folds`. It shows only its title until it is pressed. */
export function card(key: string, name: Child, content: () => Child, props: Record<string, string> = {}) {
  const open = brief.get(key) ?? false;
  return h('li', props, title(key, name, open, () => flip(brief, key, false)), open && content());
}
