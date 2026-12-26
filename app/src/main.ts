import { h, redraw } from './dom.ts';
import { onChange, start, state, watchHistory } from './store.ts';
import { atlasView } from './views/atlas.ts';
import { characterView } from './views/character.ts';
import { cookingView } from './views/cooking.ts';
import { macrosView } from './views/macros.ts';
import { professionsView } from './views/professions.ts';
import { settingsView } from './views/settings.ts';
import { statsView } from './views/stats.ts';
import { queueBar, updatesView } from './views/updates.ts';

const root = document.getElementById('app')!;
const TABS = [['character', 'Character'], ['stats', 'Stats'], ['atlas', 'Atlas'], ['professions', 'Professions'], ['cooking', 'Cooking'], ['macros', 'Macros'], ['updates', 'Updates'], ['settings', 'Settings']] as const;

function draw() {
  const [, tab = 'character', wanted = ''] = location.hash.split('/');
  const own = [...state.characters.values()].find(c => c.ownerUid === state.user?.uid) ?? [...state.characters.values()][0];
  const pair = tab === 'atlas' ? [...state.pairs.values()] : [];
  const choices = [...pair, ...state.characters.values()];
  const id = choices.some(c => c.id === wanted) ? wanted : (pair[0]?.id ?? own?.id ?? '');
  if (tab !== 'updates') watchHistory('');
  const link = (t: string) => `#/${t}/${t === 'settings' ? '' : state.characters.has(id) ? id : ''}`;

  const view = !state.ready ? [h('p', { class: 'loading' }, state.error || 'Loading…')]
    : tab === 'atlas' ? atlasView(id) : tab === 'stats' ? statsView(id) : tab === 'professions' ? professionsView(id) : tab === 'cooking' ? cookingView(id) : tab === 'macros' ? macrosView(id) : tab === 'updates' ? updatesView(id) : tab === 'settings' ? settingsView() : characterView(id);
  redraw(root, [
    h('nav', { 'aria-label': 'Main' }, TABS.map(([t, name]) => h('a', { href: link(t), 'aria-current': t === tab && 'page' }, name)),
      tab !== 'settings' && h('select', { id: 'who', 'aria-label': 'Character', onchange: (e: Event) => { location.hash = `#/${tab}/${(e.target as HTMLSelectElement).value}`; } },
        choices.map(c => h('option', { value: c.id, selected: c.id === id }, c.name)))),
    queueBar(),
    state.ready && state.error && h('p', { class: 'message', role: 'alert' }, state.error),
    h('main', null, ...view),
  ]);
}

onChange(draw);
addEventListener('hashchange', draw);
start();
draw();
