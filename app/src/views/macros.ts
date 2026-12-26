import { matches, type Macro, type MacroStatus, type Term } from '../../../shared/src/guides.ts';
import { h } from '../dom.ts';
import { links, MACROS, PLANS, search } from '../guides.ts';
import { changed, state } from '../store.ts';

const SAYS: Record<MacroStatus, string> = { source: 'Confirmed by source', tested: 'Tested in game', unverified: 'Unverified' };
const CLASSES = [['', 'Everything'], ['druid', 'Druid'], ['mage', 'Mage'], ['hunter', 'Hunter'], ['all', 'Everyone']] as const;
let find = '';
/** What the player picked, for the character it was picked on. Another character starts at their own class. */
let picked = { id: '', group: '' };

function copy(code: string, e: Event) {
  const button = e.currentTarget as HTMLButtonElement, text = button.parentElement!.querySelector('code')!;
  const say = (label: string) => { button.textContent = label; setTimeout(() => { button.textContent = 'Copy'; }, 1800); };
  navigator.clipboard.writeText(code).then(() => say('Copied'), () => { getSelection()?.selectAllChildren(text); say('Press Ctrl+C'); });
}
const code = (text: string, name: string) => [h('pre', null, h('code', null, text)), h('button', { 'aria-label': `Copy ${name}`, onclick: (e: Event) => copy(text, e) }, 'Copy')];
const status = (s: MacroStatus) => h('span', { class: `tag ${s}` }, SAYS[s]);
const card = (m: Macro) => h('li', { 'data-macro': m.id }, h('b', null, m.name), ' ', status(m.status),
  h('small', null, `${m.level > 1 ? `Level ${m.level}` : 'Any level'} · ${m.code.length} of 255 characters`), h('p', null, m.what), h('p', null, m.how), code(m.code, m.name),
  h('small', null, 'Source: ', links(m.sources.map(s => MACROS.sources[s]!))));

function terms(title: string, groups: { title: string; entries: Term[] }[], id: string) {
  const found = groups.map(g => ({ ...g, entries: g.entries.filter(t => matches(find, t.syntax, t.text)) })).filter(g => g.entries.length);
  return found.length > 0 && h('section', { class: 'card', 'data-testid': id }, h('h2', null, title), found.map(g => [h('h3', null, g.title),
    h('dl', null, g.entries.map(t => [h('dt', null, t.syntax), h('dd', null, t.text, t.status === 'unverified' && [' ', status(t.status)])]))]));
}

export function macrosView(id: string) {
  const own = PLANS.get(id)?.macroClass ?? state.characters.get(id)?.class.toLowerCase() ?? '';
  const group = picked.id === id ? picked.group : CLASSES.some(([c]) => c === own) ? own : '';
  const found = MACROS.macros.filter(m => (!group || m.class === group || m.class === 'all') && matches(find, m.name, m.class, m.what, m.how, m.code));
  const first = MACROS.tryFirst.flatMap(x => MACROS.macros.filter(m => m.id === x && m.status !== 'tested' && (!group || m.class === group)));
  return [
    h('header', { class: 'hero' }, h('div', null, h('h1', null, 'Macros'), h('p', null, 'Copy one that is ready, or learn how to write your own.'))),
    h('section', { class: 'card filters' }, search('macro-search', 'Search macros, commands and conditions', 'Polymorph, focus or /petattack', find, t => { find = t; changed(); }),
      h('div', { class: 'choice', role: 'group', 'aria-label': 'Show macros for' }, CLASSES.map(([c, name]) =>
        h('button', { id: `macros-${c || 'any'}`, 'aria-pressed': String(c === group), onclick: () => { picked = { id, group: c }; changed(); } }, name))),
      h('p', { class: 'empty', role: 'status' }, `${found.length} macros`)),
    h('div', { class: 'columns' },
      h('section', { class: 'card wide' }, h('h2', null, 'Ready to copy'), h('p', null, 'Confirmed by source means a WoW Forever site publishes this macro, or the same pattern with the same spell.'),
        found.length ? h('ul', { class: 'tiles', 'data-testid': 'macros' }, found.map(card)) : h('p', { class: 'empty' }, 'No macro matches. Try fewer words, or press Everything.')),
      !find && first.length > 0 && h('section', { class: 'card' }, h('h2', null, 'Try these in game'), h('p', null, 'Press each one and say in chat what happened. It can then be marked as tested.'), h('ul', null, first.map(m => h('li', null, h('b', null, m.name), h('small', null, m.what))))),
      !find && h('section', { class: 'card' }, h('h2', null, 'How macros work'), h('dl', null, MACROS.basics.map(b => [h('dt', { class: 'words' }, b.title), h('dd', null, b.text)]))),
      terms('Commands', MACROS.commands, 'commands'), terms('Conditions', MACROS.conditions, 'conditions'),
      !find && h('section', { class: 'card' }, h('h2', null, 'Which number is my druid form?'), h('p', null, MACROS.form.text, ' ', status(MACROS.form.status)), code(MACROS.form.code, 'the form check')),
      !find && h('section', { class: 'card' }, h('h2', null, 'Fix a macro that does not work'), h('dl', null, MACROS.fixes.map(f => [h('dt', { class: 'words' }, f.title), h('dd', null, f.text)])), MACROS.notes.map(n => h('p', { class: 'note' }, n)))),
    h('p', { class: 'note' }, `Checked ${MACROS.checkedAt}. Sources: `, links(Object.values(MACROS.sources)), '.'),
  ];
}
