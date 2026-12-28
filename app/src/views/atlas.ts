import { atLeast, gearReadiness, levelOf, questsLeft, readiness, savedId, zoneFit, type Left, type Quest, type Readiness, type Zone } from '../../../shared/src/atlas.ts';
import { slug, targets } from '../../../shared/src/plan.ts';
import type { Sections } from '../../../shared/src/types.ts';
import { base, baseButtons, basedHere } from '../base.ts';
import { h, type Child } from '../dom.ts';
import { section } from '../fold.ts';
import { ANYWHERE, QUESTS, ZONES, zoneName } from '../format.ts';
import { links } from '../links.ts';
import { piecesFor, plannedHere, planTick, targetsByPlace, type Ready } from '../plan.ts';
import { canEdit, changed, isPending, sections, state, tap } from '../store.ts';

const READY: Record<Readiness, string> = { done: 'Done', unknown: 'Level unknown', unrated: 'Quest level not known', locked: 'Not open yet', 'too-hard': 'Too high yet', hard: 'Hard', good: 'Good now', easy: 'Easy', 'low-xp': 'Low XP', open: 'Open now' };
export const FIT = { fits: 'Fits now', later: 'Later', outgrown: 'Outgrown', unknown: 'Level unknown' };
export const GEAR = { now: 'Go for it now', hard: 'Hard for now', later: 'Later', unknown: 'Check the tooltip' };
export const GEAR_RANK = { now: 0, hard: 1, unknown: 2, later: 3 };
/** The atlas covers places that open by this level. */
const TOP = 30;
/** Where the level chart starts and ends. */
const FROM = 10, TO = 40;

export interface Person { id: string; name: string; class: string; s: Sections }
/** The level to look at, for the character or pair it was chosen on. */
let ahead: { id: string; level: number } = { id: '', level: 0 };
let scrolled: { view: string; left: number | null } = { view: '', left: null };
const first = (p: { name: string }) => p.name.split(' ')[0]!;

/** `id` is one character or a pair. */
export function atlasView(id: string) {
  const ids = state.pairs.get(id)?.characterIds ?? [id];
  const own: Person[] = ids.flatMap(i => state.characters.get(i) ?? []).map(p => ({ ...p, s: sections(p.id) }));
  if (!own.length) return [h('p', { class: 'empty' }, 'Choose a character or a pair.')];
  const levels = own.map(p => levelOf(p.s)), known = levels.filter(l => l !== null), low = known.length === own.length ? Math.min(...known) : null;
  const look = low !== null && ahead.id === id && ahead.level > low ? ahead.level : low;
  const people = look === null ? own : own.map(p => ({ ...p, s: atLeast(look, p.s) }));
  const places = ZONES.map(z => {
    const quests = QUESTS.filter(q => q.zone === z.id && (!q.class || people.some(p => p.class === q.class)));
    return { z, quests, fit: zoneFit(z, people.map(p => p.s)), left: questsLeft(quests, people) };
  });
  const group = (title: string, note: string, list: typeof places) => list.length > 0 && [h('h2', { class: 'group' }, title), h('p', { class: 'note' }, note), h('div', { class: 'columns' }, list.map(p => place(id, p, people)))];
  const byLevel = (a: (typeof places)[number], b: (typeof places)[number]) => a.z.minLevel - b.z.minLevel || a.z.maxLevel - b.z.maxLevel;
  const open = places.filter(p => p.fit === 'fits' || p.fit === 'unknown');

  return [
    h('header', { class: 'hero' }, h('div', null, h('h1', null, 'Zone atlas'), h('p', null, own.map((p, i) => `${p.name}, level ${levels[i] ?? '?'}`).join(' · ')),
      h('p', { class: 'note' }, 'Every place open to you on the way to 30. Go in any order you like.'), homes(id, own)),
      low !== null && look !== null && low < TOP && lookAhead(id, low, look)),
    h('div', { class: 'columns' }, section('atlas.chart', 'Levels at a glance', () => chart(places, own, id, look), { open: true, class: 'wide', testid: 'chart' }),
      people.map(goals), people.map(p => gearFor(p, look))),
    group(look === low ? 'Zones for you now' : `Zones at level ${look}`, 'The zones with the most quests left at your level come first.', open.filter(p => !p.z.dungeon).sort((a, b) => b.left.suits - a.left.suits || byLevel(a, b))),
    group(look === low ? 'Dungeons for you now' : `Dungeons at level ${look}`, 'Each one needs a group of five. Pick up its quests before you go.', open.filter(p => p.z.dungeon).sort(byLevel)),
    group('Opening later', 'Places to look forward to.', places.filter(p => p.fit === 'later').sort(byLevel)),
    group('Outgrown', 'Little XP here now, but a few quests or pieces of gear may still be worth a visit.', places.filter(p => p.fit === 'outgrown').sort(byLevel)),
  ];
}

/** Where everyone is based, with the way to the page about it. */
const homes = (id: string, own: Person[]) => h('p', { class: 'homes' }, h('a', { href: `#/base/${id}` }, 'Operating out of'), ': ',
  own.map(p => { const z = base(p.id); return `${own.length > 1 ? `${first(p)}, ` : ''}${z ? zoneName(z) : 'not set'}`; }).join(' · '), own.some(p => !base(p.id)) && '. Open a zone below to set it.');

function lookAhead(id: string, low: number, look: number) {
  const step = (level: number) => () => { ahead = { id, level }; changed(); };
  return h('div', { class: 'ahead', role: 'group', 'aria-label': 'Look ahead' }, h('small', null, 'Look ahead'), h('div', { class: 'level' },
    h('button', { id: 'atlas-lower', 'aria-label': 'Look one level lower', disabled: look <= low, onclick: step(look - 1) }, '−'),
    h('span', { 'data-testid': 'look', 'aria-live': 'polite' }, look, h('small', null, look === low ? 'now' : `in ${look - low}`)),
    h('button', { id: 'atlas-higher', 'aria-label': 'Look one level higher', disabled: look >= TOP, onclick: step(look + 1) }, '+'),
    look > low && h('button', { id: 'atlas-now', class: 'plain', onclick: step(low) }, 'Back to now')));
}

/** Goes to a place further down the page. */
const show = (id: string) => () => { const el = document.querySelector<HTMLElement>(`[data-testid="zone-${id}"]`); el?.scrollIntoView({ block: 'center' }); el?.querySelector<HTMLElement>('.fold')?.focus({ preventScroll: true }); };

/** One bar for each place, packed into as few rows as fit, with a line at each character's own level. */
function chart(places: { z: Zone; fit: keyof typeof FIT }[], own: Person[], id: string, look: number | null) {
  const at = (level: number) => `${(Math.min(Math.max(level, FROM), TO) - FROM) / (TO - FROM) * 100}%`;
  const ends: number[] = [];
  const bars = [...places].sort((a, b) => a.z.minLevel - b.z.minLevel || a.z.maxLevel - b.z.maxLevel).map(p => {
    let row = ends.findIndex(e => e <= p.z.minLevel);
    if (row < 0) row = ends.length;
    ends[row] = p.z.maxLevel;
    return { ...p, row };
  });
  const ticks = [10, 15, 20, 25, 30, 35], marks = Map.groupBy(own.filter(p => levelOf(p.s) !== null), p => levelOf(p.s)!);
  // Every redraw makes a new chart, so it is put back where it was. A new level starts it near that level.
  const view = `${id} ${look}`;
  if (scrolled.view !== view) scrolled = { view, left: null };
  const box = h('div', { class: 'scroll', id: 'atlas-chart', tabindex: '0', role: 'region', 'aria-label': 'Level ranges', onscroll: () => { if (box.isConnected) scrolled.left = box.scrollLeft; } });
  requestAnimationFrame(() => { box.scrollLeft = scrolled.left ?? box.scrollWidth * ((look ?? FROM) - 3 - FROM) / (TO - FROM); });
  box.append(h('div', { class: 'chart' },
    h('div', { class: 'scale' }, ticks.map(t => h('span', { style: `left:${at(t)}` }, t)), [...marks].map(([l, who]) => h('b', { style: `left:${at(l)}` }, who.map(first).join(', ')))),
    h('div', { class: 'bars', style: `height:${ends.length * 2.5}rem` }, ticks.map(t => h('i', { style: `left:${at(t)}` })), [...marks.keys()].map(l => h('i', { class: 'me', style: `left:${at(l)}` })),
      bars.map(({ z, fit, row }) => h('button', { id: `bar-${z.id}`, class: `bar ${fit}${z.dungeon ? ' dungeon' : ''}`, title: `${z.name}, ${z.minLevel} to ${z.maxLevel}`, 'aria-label': `${z.name}, levels ${z.minLevel} to ${z.maxLevel}, ${FIT[fit]}`,
        style: `left:${at(z.minLevel)};width:calc(${at(z.maxLevel)} - ${at(z.minLevel)} - 4px);top:${row * 2.5}rem`, onclick: show(z.id) }, h('span', null, z.name))))));
  return [h('p', { class: 'note' }, 'Bright bars fit you at the level you are looking at. Dashed bars are dungeons. Press one to go to it.'),
    box];
}

/** What a character's player picked, by place, so the plan can choose where to go next. */
function goals(p: Person) {
  const places = targetsByPlace(p);
  return places.length > 0 && section(`atlas.plan.${p.id}`, [`${first(p)} is after`, h('small', null, ` ${places.reduce((n, x) => n + x.list.length, 0)} planned`)], () => [
    h('ul', null, places.map(({ place, list }) => h('li', null, place ? h('button', { id: `goal-${p.id}-${place.id}`, class: 'link', onclick: show(place.id) }, place.name) : h('b', null, 'Anywhere'),
      list.map(x => h('p', null, x.g.name, ' ', readyTag(x.ready)))))),
    h('p', null, h('a', { href: `#/plan/${p.id}` }, `Open ${first(p)}’s plan`))], { open: true, testid: `goals-${p.id}` });
}

/** Everything one character can go after, from every place, so gear can choose where to go next. */
function gearFor(p: Person, look: number | null) {
  const want = targets(p.s);
  const rows = [...ZONES.map(z => ({ name: z.name, gear: z.gear, z })), { name: 'Anywhere', gear: ANYWHERE, z: undefined }].flatMap(z => z.gear.map(g => ({ where: z.name, g, ready: gearReadiness(g, QUESTS, p, z.z) }))).filter((r): r is typeof r & { ready: keyof typeof GEAR } => r.ready !== null && r.ready !== 'later')
    .sort((a, b) => Number(want.has(slug(b.g.name))) - Number(want.has(slug(a.g.name))) || a.g.slot.localeCompare(b.g.slot, 'en') || GEAR_RANK[a.ready] - GEAR_RANK[b.ready] || a.g.name.localeCompare(b.g.name, 'en'));
  if (!rows.length) return false;
  return section(`atlas.gear.${p.id}`, [`Gear for ${first(p)}`, h('small', null, ` ${rows.length} ${rows.length === 1 ? 'piece' : 'pieces'} at level ${look === null ? '?' : levelOf(p.s)}`)], () => [
    h('p', { class: 'note' }, 'Suggestions, sorted by slot, with your planned ones first. Tick the ones you want. This does not know what is already worn, so compare before you travel.'),
    h('ul', null, rows.map(r => gearRow(r.g, r.ready, { where: r.where, extra: planTick(p, 'gear', r.g.name, 'atlas-list') })))], { testid: `gear-${p.id}` });
}
export const readyTag = (ready: Ready, who?: string) => h('span', { class: `tag${ready === 'now' ? ' fits' : ''}` }, who && `${who}: `, ready ? GEAR[ready] : 'Quest done');
/** `who` names the characters it suits, and `extra` goes below, such as the boxes that put it in a plan. */
export const gearRow = (g: Zone['gear'][number], ready: Ready, o: { where?: string; who?: string; extra?: Child } = {}) => h('li', { class: 'piece' }, h('div', null, h('b', null, g.name), ' ', ready && readyTag(ready, o.who)),
  h('p', null, `${g.slot}: ${g.stats}`), h('small', null, o.where && `${o.where} · `, g.from, g.opensAt !== null && ` · from level ${g.opensAt}`), o.extra);

function place(id: string, { z, quests, fit, left }: { z: Zone; quests: Quest[]; fit: keyof typeof FIT; left: Left }, people: Person[]) {
  // A planned piece can come from a character's own suggestions, which the place itself does not list.
  const own = people.flatMap(p => { const want = targets(p.s); return want.size ? piecesFor(p).filter(x => x.place?.id === z.id && want.has(x.id) && !z.gear.includes(x.g)).map(x => x.g) : []; });
  const isTarget = (g: Zone['gear'][number]) => people.some(p => targets(p.s).has(slug(g.name)));
  const gear = [...own, ...z.gear].map(g => ({ g, who: people.flatMap(p => { const ready = gearReadiness(g, QUESTS, p, z); return ready ? [{ p, ready }] : []; }) })).filter(x => x.who.length).sort((a, b) => Number(isTarget(b.g)) - Number(isTarget(a.g)));
  const ticks = (g: Zone['gear'][number], who: { p: Person }[]) => h('div', { class: 'ticks' }, who.map(w => planTick(w.p, 'gear', g.name, `zone-${z.id}`, people.length > 1 ? { who: first(w.p) } : {})));
  const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
  const counted = fit === 'fits' || fit === 'outgrown';
  const summary = [counted && left.suits > 0 && `${plural(left.suits, 'quest')} at your level`, counted && left.some > 0 && `${left.some} that one of you has done`, counted && left.tough > 0 && `${left.tough} hard or elite`,
    gear.length > 0 && `gear for ${people.filter(p => gear.some(x => x.who.some(w => w.p.id === p.id))).map(first).join(' and ')}`].filter(Boolean).join(' · ');
  return section(`atlas.${id}.${z.id}`, [z.name, h('small', null, ` ${z.minLevel}–${z.maxLevel} `), h('span', { class: `tag ${fit}` }, FIT[fit]), basedHere(z.id, people), plannedHere(z.id, people)], () => [!z.dungeon && baseButtons(z.id, people, 'atlas'),
    h('p', null, h('b', null, 'Getting there: '), z.getThere), z.watch && h('p', { class: 'watch' }, h('b', null, 'Watch out: '), z.watch),
    gear.length > 0 && [h('h3', null, 'Gear worth getting'), h('ul', null, gear.map(({ g, who }) => who.length > 1 && who.some(w => w.ready !== who[0]!.ready)
      ? who.map(w => gearRow(g, w.ready, { who: first(w.p), extra: ticks(g, [w]) })) : gearRow(g, who[0]!.ready, { ...(people.length > 1 && { who: who.map(w => first(w.p)).join(' and ') }), extra: ticks(g, who) })))],
    quests.length > 0 && [h('h3', null, 'Quests'), h('ul', { class: 'quests' }, quests.map(q => questRow(q, people.filter(p => !q.class || p.class === q.class))))],
    h('p', { class: 'note' }, z.checkedAt && `Checked ${z.checkedAt}. `, 'If the game says something else, trust the game. Sources: ', links(z.sources), '.')],
  { class: `zone ${fit}`, testid: `zone-${z.id}`, always: [h('p', null, z.why), summary && h('p', { class: 'summary' }, summary)] });
}

/** `where` tells two rows for the same quest apart when they share a page. */
export function questRow(q: Quest, people: Person[], where = 'atlas') {
  return h('li', null, h('div', null, h('b', null, q.name), q.level !== null && h('span', { class: 'slot' }, ` ${q.level}`), q.elite && h('em', null, ' elite'), q.note && h('small', null, q.note)),
    h('div', { class: 'ticks' }, people.map(p => {
      const saved = savedId(q, p.s), ready = readiness(q, p.s), log = ready !== 'done' && !!p.s.quests?.[`log.${saved}`]?.value;
      return h('label', { class: `tick ${ready}` },
        h('input', { type: 'checkbox', id: `${where}-${p.id}-${q.id}`, checked: ready === 'done', disabled: !canEdit(p.id), 'aria-label': `${p.name} finished ${q.name}`,
          onchange: (e: Event) => void tap(p.id, { section: 'quests', key: `done.${saved}`, value: (e.target as HTMLInputElement).checked }) }),
        h('span', null, first(p), h('small', null, isPending(p.id, 'quests', `done.${saved}`) ? 'Waiting to save' : log ? `${READY[ready]}, in the log` : READY[ready])));
    })));
}
