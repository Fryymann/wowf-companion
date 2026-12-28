import { h, holdWhilePressed, redraw } from './dom.ts';
import { nameQuests, nameRecipes } from './format.ts';
import { addSuggested } from './plan.ts';
import { playing } from './playing.ts';
import { changed, onChange, start, state, watchHistory } from './store.ts';
import { atlasView } from './views/atlas.ts';
import { characterView } from './views/character.ts';
import { settingsView } from './views/settings.ts';
import { queueBar, reviewing, updatesView } from './views/updates.ts';

const root = document.getElementById('app')!;
/** The character and their plan come first, then the guides. */
const TABS = [['character', 'Character'], ['plan', 'Plan'], ['atlas', 'Atlas'], ['base', 'Base'], ['builds', 'Builds'], ['stats', 'Stats'], ['zones', 'Zones'], ['professions', 'Professions'], ['cooking', 'Cooking'], ['macros', 'Macros'], ['updates', 'Updates'], ['settings', 'Settings']] as const;

/** Pages that can show both characters of a pair at once. */
const SHARED = ['atlas', 'base'];
/** Pages that show an update which is ready to save. */
const OFFERS = ['character', 'professions', 'updates'];
const GUIDES = ['plan', 'base', 'stats', 'builds', 'professions', 'cooking', 'macros', 'zones'] as const;
let guides: typeof import('./views/guides.ts') | null = null, loading = false, problem = '';
/** Once loaded, the guides work offline like the rest of the app. After a failure, a tap or a new connection tries again. */
function loadGuides() {
  if (guides || loading || problem) return;
  loading = true;
  import('./views/guides.ts').then(m => { nameRecipes(m.PROFESSIONS); nameQuests(m.guideQuests()); addSuggested(m.suggestions()); guides = m; },
    (e: Error) => { problem = `The guides could not load: ${e.message}. Check your connection and reload the page.`; })
    .finally(() => { loading = false; changed(); });
}
const waiting = () => [problem ? h('p', { class: 'message', role: 'alert' }, problem) : h('p', { class: 'loading' }, 'Loading…')];

function draw() {
  const [, page = '', wanted = ''] = location.hash.split('/'), tab = page || 'character';
  const me = playing(), pair = SHARED.includes(tab) ? [...state.pairs.values()] : [];
  const choices = [...state.characters.values(), ...pair];
  // A page opens on the character being played. The list at the top is for looking at someone else.
  const id = choices.some(c => c.id === wanted) ? wanted : (me?.id ?? '');
  if (tab !== 'updates') watchHistory('');
  const link = (t: string, who = state.characters.has(id) || SHARED.includes(t) ? id : me?.id ?? '') => `#/${t}/${t === 'settings' ? '' : who}`;

  const guide = GUIDES.find(g => g === tab);
  if (guide || state.ready) loadGuides();
  const view = !state.ready ? [h('p', { class: 'loading' }, state.error || 'Loading…')]
    : tab === 'atlas' ? atlasView(id) : guide ? guides?.[guide](id) ?? waiting() : tab === 'updates' ? updatesView(id) : tab === 'settings' ? settingsView() : characterView(id);
  const looking = id !== me?.id && !state.pairs.has(id) && tab !== 'settings' ? state.characters.get(id) : undefined;
  // The sidebar scrolls by itself, so it keeps its place when the page is drawn again.
  const scrolled = root.querySelector('.side')?.scrollTop ?? 0;
  redraw(root, [h('div', { class: 'shell' }, state.ready && guides?.sidebar(tab), h('div', { class: 'page' },
    h('nav', { 'aria-label': 'Main' }, TABS.map(([t, name]) => h('a', { href: link(t), 'aria-current': t === tab && 'page' }, name)),
      tab !== 'settings' && h('select', { id: 'who', 'aria-label': 'Character', onchange: (e: Event) => { location.hash = `#/${tab}/${(e.target as HTMLSelectElement).value}`; } },
        choices.map(c => h('option', { value: c.id, selected: c.id === id }, c.name)))),
    state.ready && state.error && h('p', { class: 'message', role: 'alert' }, state.error),
    looking && me && h('p', { class: 'message looking' }, `You are looking at ${looking.name}. `, h('a', { href: link(tab, me.id) }, `Back to ${me.name}`)),
    h('main', null, state.ready && OFFERS.includes(tab) && !(tab === 'updates' && reviewing()) && guides?.waitingUpdate(id), ...view),
    queueBar(), // Last, and kept at the bottom of the screen, so that it never moves what a player is about to tap.
  ))]);
  const side = root.querySelector('.side');
  if (side) side.scrollTop = scrolled;
}

onChange(holdWhilePressed(draw));
const tryAgain = () => { problem = ''; draw(); };
// Another page or character starts at its top. The browser would keep the old position, below anything new.
addEventListener('hashchange', () => { tryAgain(); scrollTo(0, 0); });
addEventListener('online', tryAgain);
start();
draw();
