import { isDone, levelOf, readiness, zoneFit, type Quest, type Readiness } from '../../../shared/src/atlas.ts';
import { h } from '../dom.ts';
import { section } from '../fold.ts';
import { QUESTS, ZONES } from '../format.ts';
import { canEdit, isPending, sections, state, tap } from '../store.ts';

const READY: Record<Readiness, string> = { done: 'Done', unknown: 'Level unknown', unrated: 'Quest level not known', locked: 'Not open yet', 'too-hard': 'Too high yet', hard: 'Hard', good: 'Good now', easy: 'Easy', 'low-xp': 'Low XP', open: 'Open now' };
const FIT = { fits: 'Fits now', later: 'Later', outgrown: 'Outgrown', unknown: 'Level unknown' };
const RANK = { fits: 0, unknown: 1, later: 2, outgrown: 3 };

/** `id` is one character or a pair. */
export function atlasView(id: string) {
  const ids = state.pairs.get(id)?.characterIds ?? [id];
  const people = ids.flatMap(i => state.characters.get(i) ?? []);
  if (!people.length) return [h('p', { class: 'empty' }, 'Choose a character or a pair.')];
  const all = people.map(p => sections(p.id));
  const zones = ZONES.map(z => ({ z, fit: zoneFit(z, all) })).sort((a, b) => RANK[a.fit] - RANK[b.fit] || a.z.minLevel - b.z.minLevel);

  return [
    h('header', { class: 'hero' }, h('div', null, h('h1', null, 'Zone atlas'),
      h('p', null, people.map((p, i) => `${p.name}, level ${levelOf(all[i]!) ?? '?'}`).join(' · ')))),
    h('div', { class: 'columns' }, zones.map(({ z, fit }) => {
      const quests = QUESTS.filter(q => q.zone === z.id && (!q.class || people.some(p => p.class === q.class)));
      return section(`atlas.${id}.${z.id}`, [z.name, h('small', null, ` ${z.minLevel}–${z.maxLevel} `), h('span', { class: `tag ${fit}` }, FIT[fit])], () => h('ul', { class: 'quests' }, quests.map(q => questRow(q, people.map((p, i) => ({ ...p, s: all[i]! })).filter(p => !q.class || p.class === q.class)))),
        { open: fit === 'fits', class: `zone ${fit}`, testid: `zone-${z.id}` });
    })),
  ];
}

function questRow(q: Quest, people: { id: string; name: string; s: ReturnType<typeof sections> }[]) {
  return h('li', null, h('div', null, h('b', null, q.name), q.elite && h('em', null, ' elite'), q.note && h('small', null, q.note)),
    h('div', { class: 'ticks' }, people.map(p => {
      const ready = readiness(q, p.s);
      return h('label', { class: `tick ${ready}` },
        h('input', { type: 'checkbox', id: `atlas-${p.id}-${q.id}`, checked: isDone(p.s, q.id), disabled: !canEdit(p.id), 'aria-label': `${p.name} finished ${q.name}`,
          onchange: (e: Event) => void tap(p.id, { section: 'quests', key: `done.${q.id}`, value: (e.target as HTMLInputElement).checked }) }),
        h('span', null, p.name.split(' ')[0], h('small', null, isPending(p.id, 'quests', `done.${q.id}`) ? 'Waiting to save' : READY[ready])));
    })));
}
