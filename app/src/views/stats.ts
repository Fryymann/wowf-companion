import type { GearPick } from '../../../shared/src/guides.ts';
import { effects, points, statsIn, type StatId } from '../../../shared/src/stats.ts';
import { h } from '../dom.ts';
import { card, section } from '../fold.ts';
import { links, PLANS, STATS } from '../guides.ts';
import { planTick } from '../plan.ts';
import { changed, sections, state } from '../store.ts';

const EXAMPLE = 10, UNKNOWN_LEVEL = 10;
/** What the player picked, for the character it was picked on. Another character starts at their own class and level. */
let picked: { id: string; group?: string; level?: string } = { id: '' };
/** The item being read. Kept as typed, because a minus sign comes before its number. */
let item: Partial<Record<StatId, string>> = {};
const nameOf = (id: StatId) => STATS.stats.find(s => s.id === id)!.name;

export function statsView(id: string) {
  const c = state.characters.get(id);
  if (picked.id !== id) picked = { id };
  const pick = (change: { group?: string; level?: string }) => { picked = { ...picked, ...change }; changed(); };
  const own = STATS.classes.find(x => x.name === c?.class), saved = c && sections(id).sheet?.level?.value;
  const cls = STATS.classes.find(x => x.id === picked.group) ?? own ?? STATS.classes[0]!;
  const typed = Number(picked.level), valid = Number.isInteger(typed) && typed >= 1 && typed <= 60;
  const level = picked.level !== undefined && valid ? typed : typeof saved === 'number' ? saved : UNKNOWN_LEVEL;
  const does = (stat: StatId, n: number) => h('ul', { class: 'effects' }, effects(cls, level, stat, n).map(x => h('li', null, x)));

  const typedStats = STATS.stats.flatMap(s => { const n = points(item[s.id] ?? ''); return n ? [[s.id, n] as const] : []; });
  const unread = STATS.stats.filter(s => points(item[s.id] ?? '') === null);
  const gear = cls === own ? (PLANS.get(id)?.gear ?? []).flatMap(g => [g, ...(g.second ? [g.second] : [])].map(p => ({ slot: g.slot, pick: p as GearPick, stats: statsIn(p.why) }))).filter(g => g.stats.length) : [];

  return [
    h('header', { class: 'hero' }, h('div', null, h('h1', null, 'Stats'), h('p', null, 'What each number on your gear does for you.'))),
    h('section', { class: 'card filters' },
      h('div', { class: 'choice', role: 'group', 'aria-label': 'Show stats for' }, STATS.classes.map(x =>
        h('button', { id: `stats-${x.id}`, 'aria-pressed': String(x === cls), onclick: () => pick({ group: x.id }) }, x.name))),
      h('label', { class: 'field', for: 'stats-level' }, 'Level', h('input', { id: 'stats-level', inputmode: 'numeric', autocomplete: 'off', maxlength: 2, value: picked.level ?? String(level), oninput: (e: Event) => pick({ level: (e.target as HTMLInputElement).value }) })),
      h('p', { class: 'empty', role: 'status' }, picked.level !== undefined && !valid ? `Enter a level from 1 to 60. Showing level ${level}.`
        : `Showing a level ${level} ${cls.name}.${picked.level === undefined && typeof saved !== 'number' ? ' This character’s level is not recorded.' : ''} Changing this does not change your character.`)),
    h('div', { class: 'columns' },
      section('stats.wants', `What a ${cls.name} looks for`, () => [
        h('ul', { class: 'tiles folds' }, cls.builds.map(b => card(`wants.${cls.id}.${b.name}`, b.name, () => [
          h('ol', null, b.want.map(w => h('li', null, h('b', null, nameOf(w.stat)), h('small', null, w.why)))), h('p', { class: 'note' }, b.skip)]))),
        cls.notes.map(n => h('p', null, n)), h('p', { class: 'note' }, 'These are suggestions in rough order, not rules.')], { open: true, class: 'wide', testid: 'wants' }),
      section('stats.each', `What ${EXAMPLE} points do at level ${level}`, () =>
        h('ul', { class: 'tiles folds' }, STATS.stats.map(s => card(`stat.${s.id}`, s.name, () => [cls.lowValue.includes(s.id) && h('span', { class: 'tag' }, `Low value for a ${cls.name}`),
          h('p', null, s.what), does(s.id, EXAMPLE)], { 'data-stat': s.id }))), { open: true, class: 'wide', testid: 'stats' }),
      section('stats.item', 'Read an item', () => [
        h('p', null, 'Type the numbers from a tooltip. To compare two items, type the difference, with a minus for what you would lose.'),
        h('div', { class: 'fields' }, STATS.stats.map(s => h('label', { class: 'field', for: `item-${s.id}` }, s.name,
          h('input', { id: `item-${s.id}`, autocomplete: 'off', maxlength: 5, value: item[s.id] ?? '', 'aria-invalid': unread.includes(s) && 'true', oninput: (e: Event) => { item = { ...item, [s.id]: (e.target as HTMLInputElement).value }; changed(); } })))),
        h('div', { role: 'status', 'data-testid': 'item-result' }, unread.length > 0 && h('p', null, `Enter a whole number for ${unread.map(s => s.name).join(', ')}.`),
          typedStats.length ? h('dl', null, typedStats.map(([s, n]) => [h('dt', { class: 'words' }, `${n > 0 ? '+' : '−'}${Math.abs(n)} ${nameOf(s)}`), h('dd', null, does(s, n))])) : !unread.length && h('p', { class: 'empty' }, 'Nothing entered yet.')),
        Object.values(item).some(Boolean) && h('div', { class: 'actions' }, h('button', { id: 'item-clear', onclick: () => { item = {}; changed(); } }, 'Clear'))], { class: 'wide', testid: 'item' }),
      gear.length > 0 && section('stats.gear', 'Your suggested gear, in plain numbers', () => [
        h('p', null, `What each suggestion would give ${c!.name} at level ${level}. This counts everything on the item, so take away what your current item gives.`),
        h('ul', { class: 'tiles folds' }, gear.map(g => card(`gear.${g.slot}.${g.pick.name}`, g.pick.name, () => [ h('small', null, `${g.slot}${g.pick.level ? ` · level ${g.pick.level}` : ''}`), h('p', null, g.pick.why),
          h('dl', null, g.stats.map(([s, n]) => [h('dt', { class: 'words' }, `${n} ${nameOf(s)}`), h('dd', null, does(s, n))])), planTick(c!, 'gear', g.pick.name, 'stats')])))], { class: 'wide', testid: 'stats-gear' }),
      section('stats.sheet', 'Your character sheet', () => h('dl', null, STATS.sheet.map(x => [h('dt', { class: 'words' }, x.title), h('dd', null, x.text)]))),
      section('stats.buffs', 'When your numbers look too good', () => [
        h('p', null, 'City-wide buffs add the same amount at any level, so they are huge on a new character. Judge your gear after they run out.'),
        h('ul', null, STATS.buffs.map(b => h('li', null, h('b', null, b.name), h('small', null, `${b.adds}. Lasts ${b.lasts}.`))))]),
      section('stats.tips', 'Choosing gear', () => h('ul', null, STATS.tips.map(t => h('li', null, t)))),
      section('stats.unknown', 'What nobody has confirmed yet', () => h('ul', null, STATS.unknown.map(t => h('li', null, t))))),
    h('p', { class: 'note' }, `Checked ${STATS.checkedAt}. Blizzard has changed these numbers since launch, so check a tooltip if something looks off. Sources: `, links(Object.values(STATS.sources)), '.'),
  ];
}
