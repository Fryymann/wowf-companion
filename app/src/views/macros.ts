import { fillMacro, macroSize, MACRO_LIMIT, matches, type Macro, type MacroStatus, type Term } from '../../../shared/src/guides.ts';
import { h, type Child } from '../dom.ts';
import { card, section } from '../fold.ts';
import { links, MACROS, PLANS, search } from '../guides.ts';
import { changed, state } from '../store.ts';

const SAYS: Record<MacroStatus, string> = { source: 'Confirmed by source', tested: 'Tested in game', unverified: 'Unverified' };
const CLASSES = [['', 'Everything'], ['druid', 'Druid'], ['mage', 'Mage'], ['hunter', 'Hunter'], ['gear', 'Gear swaps'], ['all', 'Everyone']] as const;
let find = '';
/** What the player picked, for the character it was picked on. Another character starts at their own class. */
let picked = { id: '', group: '' };
/** Item and set names typed into the gear macros, for the character they were typed on. Macros that use the same item share them. */
let typed: { id: string; names: Record<string, string> } = { id: '', names: {} };

function copy(code: string, e: Event) {
  const button = e.currentTarget as HTMLButtonElement, text = button.parentElement!.querySelector('code')!;
  const say = (label: string) => { button.textContent = label; setTimeout(() => { button.textContent = 'Copy'; }, 1800); };
  navigator.clipboard.writeText(code).then(() => say('Copied'), () => { getSelection()?.selectAllChildren(text); say('Press Ctrl+C'); });
}
const code = (text: string, name: string) => [h('pre', null, h('code', null, text)), h('button', { 'aria-label': `Copy ${name}`, onclick: (e: Event) => copy(text, e) }, 'Copy')];
const status = (s: MacroStatus) => h('span', { class: `tag ${s}` }, SAYS[s]);
function macro(m: Macro, id: string) {
  const names = typed.id === id ? typed.names : {}, text = fillMacro(m, names), size = macroSize(text);
  const type = (blank: string, e: Event) => { typed = { id, names: { ...names, [blank]: (e.target as HTMLInputElement).value } }; changed(); };
  return [status(m.status),
    h('small', null, `${m.level > 1 ? `Level ${m.level}` : 'Any level'} · ${size} of ${MACRO_LIMIT} characters`), h('p', null, m.what), h('p', null, m.how),
    m.blanks && h('div', { class: 'fields' }, m.blanks.map((b, i) => h('label', { class: 'field', for: `${m.id}-${i}` }, b,
      h('input', { id: `${m.id}-${i}`, autocomplete: 'off', maxlength: 80, value: names[b] ?? '', oninput: (e: Event) => type(b, e) })))),
    code(text, m.name), size > MACRO_LIMIT && h('p', { role: 'alert' }, `Too long by ${size - MACRO_LIMIT}. Shorten it, or the game cuts the end off.`),
    h('small', null, 'Source: ', links(m.sources.map(s => MACROS.sources[s]!)))];
}

const help = (key: string, name: string, content: () => Child) => section(`macros.${key}`, name, content, { testid: key, during: find });
const facts = (list: { title: string; text: string }[]) => h('dl', null, list.map(x => [h('dt', { class: 'words' }, x.title), h('dd', null, x.text)]));

function terms(name: string, groups: { title: string; entries: Term[] }[], id: string) {
  const found = groups.map(g => ({ ...g, entries: g.entries.filter(t => matches(find, t.syntax, t.text)) })).filter(g => g.entries.length);
  return found.length > 0 && help(id, name, () => found.map(g => [h('h3', null, g.title),
    h('dl', null, g.entries.map(t => [h('dt', null, t.syntax), h('dd', null, t.text, t.status === 'unverified' && [' ', status(t.status)])]))]));
}

export function macrosView(id: string) {
  const own = PLANS.get(id)?.macroClass ?? state.characters.get(id)?.class.toLowerCase() ?? '';
  const group = picked.id === id ? picked.group : CLASSES.some(([c]) => c === own) ? own : '';
  const found = MACROS.macros.filter(m => (!group || m.class === group || (group !== 'gear' && (m.class === 'gear' || m.class === 'all'))) && matches(find, m.name, m.class, m.what, m.how, m.code));
  const first = MACROS.tryFirst.flatMap(x => MACROS.macros.filter(m => m.id === x && m.status !== 'tested' && (!group || m.class === group || m.class === 'gear')));
  return [
    h('header', { class: 'hero' }, h('div', null, h('h1', null, 'Macros'), h('p', null, 'Copy one that is ready, or learn how to write your own.'))),
    h('section', { class: 'card filters' }, search('macro-search', 'Search macros, commands and conditions', 'Polymorph, focus or /petattack', find, t => { find = t; changed(); }),
      h('div', { class: 'choice', role: 'group', 'aria-label': 'Show macros for' }, CLASSES.map(([c, name]) =>
        h('button', { id: `macros-${c || 'any'}`, 'aria-pressed': String(c === group), onclick: () => { picked = { id, group: c }; changed(); } }, name))),
      h('p', { class: 'empty', role: 'status' }, `${found.length} macros`)),
    h('div', { class: 'columns' },
      section('macros.ready', 'Ready to copy', () => [h('p', { class: 'note' }, 'Press a title to open it. Confirmed by source means a WoW Forever site publishes this macro, or the same pattern with the same spell.'),
        found.length ? h('div', { 'data-testid': 'macros' }, CLASSES.map(([c, name]) => {
          const list = found.filter(m => m.class === c);
          return list.length > 0 && [h('h3', null, name), h('ul', { class: 'tiles folds' }, list.map(m => card(`macro.${m.id}`, m.name, () => macro(m, id), { 'data-macro': m.id })))];
        })) : h('p', { class: 'empty' }, 'No macro matches. Try fewer words, or press Everything.')], { open: true, during: find, class: 'wide' }),
      !find && help('gear-tips', 'Swapping gear', () => [facts(MACROS.gear.tips), h('p', { class: 'note' }, `Checked ${MACROS.gear.checkedAt}.`)]),
      !find && first.length > 0 && help('try-first', 'Try these in game', () => [h('p', null, 'Press each one and say in chat what happened. It can then be marked as tested.'), h('ul', null, first.map(m => h('li', null, h('b', null, m.name), h('small', null, m.what))))]),
      !find && help('basics', 'How macros work', () => [facts(MACROS.basics)]),
      terms('Commands', MACROS.commands, 'commands'), terms('Conditions', MACROS.conditions, 'conditions'),
      !find && (!group || group === 'druid') && help('form', 'Which number is my druid form?', () => [h('p', null, MACROS.form.text, ' ', status(MACROS.form.status)), ...code(MACROS.form.code, 'the form check')]),
      !find && help('fixes', 'Fix a macro that does not work', () => [facts(MACROS.fixes), ...MACROS.notes.map(n => h('p', { class: 'note' }, n))])),
    h('p', { class: 'note' }, `Checked ${MACROS.checkedAt}. Sources: `, links(Object.values(MACROS.sources)), '.'),
  ];
}
