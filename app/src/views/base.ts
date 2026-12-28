import { gearReadiness, isDone, levelOf, zoneFit, type Gear } from '../../../shared/src/atlas.ts';
import { around, classQuests, questTime, storyFit, trainersNear, upcoming, type Base, type ClassQuest } from '../../../shared/src/base.ts';
import { professionSkill } from '../../../shared/src/professions.ts';
import { suits, type FullZone, type Start } from '../../../shared/src/zone-guide.ts';
import { base, baseButtons, firstName, group, setBase, signInToChoose } from '../base.ts';
import { h, type Child } from '../dom.ts';
import { card, section } from '../fold.ts';
import { QUESTS, ZONES } from '../format.ts';
import { BASES, BUILDS, COOKING, links, PROFESSIONS, ZONE_LIST } from '../guides.ts';
import { canEdit, isPending, sections, tap } from '../store.ts';
import { slug, targets, worn } from '../../../shared/src/plan.ts';
import { piecesFor, planTick } from '../plan.ts';
import { cities } from './cities.ts';
import { FIT, GEAR_RANK, gearRow, questRow, type Person as Seen } from './atlas.ts';

type Person = Seen & { race: string };
const STORY = { now: 'Good now', later: 'Later', past: 'Little XP now', unknown: 'Level not known' };
const STORY_RANK = { now: 0, unknown: 1, later: 2, past: 3 };
const PLACES = ZONE_LIST.filter(z => BASES.zones[z.id]).sort((a, b) => a.minLevel - b.minLevel || a.name.localeCompare(b.name, 'en'));
/** How far ahead the hub always looks, even when the zone is nearly outgrown. */
const AHEAD = 5;
const plain = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'");
const names = (people: { name: string }[]) => people.map(firstName).join(' and ');
const lowest = (people: Person[]) => { const all = people.map(p => levelOf(p.s)).filter(l => l !== null); return all.length === people.length ? Math.min(...all) : null; };
const at = (x: { town: string; at?: string }) => `${x.town}${x.at ? ` (${x.at})` : ''}`;
const fact = (name: string, ...text: Child[]) => h('p', null, h('b', null, `${name}: `), ...text);
const tag = (text: string, on: boolean) => h('span', { class: `tag${on ? ' fits' : ''}` }, text);

/** `id` is one character or a pair. Two characters in the same place share one hub. */
export function baseView(id: string) {
  const people: Person[] = group(id).map(c => ({ ...c, s: sections(c.id) }));
  if (!people.length) return [h('p', { class: 'empty' }, 'Choose a character or a pair.')];
  const hubs = Map.groupBy(people, p => PLACES.find(z => z.id === base(p.id))), lost = hubs.get(undefined) ?? [], places = [...hubs.keys()].filter(z => z !== undefined);
  return [
    h('header', { class: 'hero' }, h('div', null, h('h1', null, `Operating out of${places.length === 1 && !lost.length ? ` ${places[0]!.name}` : ''}`), h('p', { class: 'note' }, 'Set your hearthstone, unpack, and see what is worth doing from here. These are options, not a plan.')),
      h('div', { class: 'homes-pick' }, people.map(choose)), signInToChoose('base')),
    [...hubs].map(([z, who]) => z && hub(id, z, who)),
    lost.length > 0 && noBase(id, lost),
    cities(people, 'base', true),
    h('p', { class: 'note' }, `Checked ${BASES.checkedAt}. If the game says something else, trust the game. Sources: `, links(BASES.sources), '.'),
  ];
}

function choose(p: Person) {
  const now = base(p.id), known = PLACES.some(z => z.id === now);
  const label = `${firstName(p)}, level ${levelOf(p.s) ?? '?'}`;
  if (!canEdit(p.id)) return h('p', null, h('b', null, `${label}: `), PLACES.find(z => z.id === now)?.name ?? 'No base set');
  return h('label', { class: 'field' }, label, h('select', { id: `base-of-${p.id}`, class: isPending(p.id, 'goals', 'session.base') && 'pending', onchange: (e: Event) => setBase(p.id, (e.target as HTMLSelectElement).value || null) },
    h('option', { value: '', selected: !known }, 'No base set'), PLACES.map(z => h('option', { value: z.id, selected: z.id === now }, `${z.name}, ${z.minLevel}–${z.maxLevel}`))));
}

function noBase(id: string, people: Person[]) {
  const low = lowest(people), fit = PLACES.filter(z => low !== null && suits(z, low));
  return section(`base.none.${id}`, `Places that suit ${names(people)} now`, () => [
    h('p', null, `${names(people)} ${people.length > 1 ? 'have' : 'has'} no base yet. ${people.some(p => canEdit(p.id)) ? 'Pick one here, in the list above, or on any zone in the Atlas.' : ''}`),
    fit.length ? h('ul', { class: 'tiles folds' }, fit.map(z => place(z, people, 'none'))) : h('p', { class: 'empty' }, 'Record a level first, and this lists the zones that suit it.')], { open: true, class: 'wide', testid: 'no-base' });
}
/** One zone to move to. */
function place(z: FullZone, people: Person[], where: string) {
  const b = BASES.zones[z.id];
  const fit = zoneFit(z, people.map(p => p.s));
  return card(`base.${where}.${z.id}`, [z.name, h('small', null, `${z.minLevel}–${z.maxLevel}`), ' ', tag(FIT[fit], fit === 'fits')], () => [
    h('p', null, z.about), fact('Getting there', z.getThere), z.watch && h('p', { class: 'watch' }, h('b', null, 'Watch out: '), z.watch),
    b && fact('Hearthstone', b.inn ? at(b.inn) : b.noInn!), b && baseButtons(z.id, people, where)], { 'data-place': z.id });
}

function hub(id: string, z: FullZone, people: Person[]) {
  const b = BASES.zones[z.id]!, places = around(z.id, b, ZONE_LIST, ZONES), key = (part: string) => `base.${z.id}.${part}`;
  const levels = people.map(p => p.s), low = lowest(people), fit = zoneFit(z, levels);
  const until = Math.max(z.maxLevel, (low ?? 0) + AHEAD);
  const quests = QUESTS.filter(q => q.zone === z.id && (!q.class || people.some(p => p.class === q.class)));
  const listed = new Set(quests.map(q => plain(q.name)));
  const time = Map.groupBy(quests, q => questTime(q, people)), now = time.get('now') ?? [];
  const row = (q: (typeof quests)[number]) => questRow(q, people.filter(p => !q.class || p.class === q.class));
  const stories = z.starts.filter(s => !listed.has(plain(s.name))).map(s => ({ s, fit: storyFit(s, low) })).sort((x, y) => STORY_RANK[x.fit] - STORY_RANK[y.fit]);
  const dungeons = [z.id, ...b.near].flatMap(n => { const zone = ZONE_LIST.find(x => x.id === n)!; return zone.dungeons.filter(d => !d.raid).map(d => ({ d, zone, fit: zoneFit(d, levels) })); })
    .filter((x, i, all) => x.fit !== 'outgrown' && x.d.minLevel <= until && all.findIndex(y => y.d.name === x.d.name) === i).sort((x, y) => x.d.minLevel - y.d.minLevel);
  return h('section', { class: 'hub', 'data-testid': `hub-${z.id}`, 'aria-label': `Operating out of ${z.name}` },
    h('h2', { class: 'group' }, z.name, h('small', null, ` ${z.minLevel}–${z.maxLevel} · ${names(people)} `), tag(FIT[fit], fit === 'fits')),
    h('p', { class: 'note' }, z.about),
    h('div', { class: 'columns' },
      section(key('settle'), 'Settle in', () => settle(z, b), { open: true, testid: 'settle' }),
      people.map(p => classFor(p, z)),
      section(key('quests'), ['What to do here', now.length > 0 && h('small', null, ` ${now.length} ${now.length === 1 ? 'quest' : 'quests'} to go for now`)], () => [
        now.length > 0 && h('ul', { class: 'quests spread' }, now.map(row)),
        h('ul', { class: 'folds' }, (['later', 'past'] as const).map(t => time.has(t) && card(`base.${z.id}.${t}`, `${t === 'later' ? 'For later' : 'Done, or little XP now'}: ${time.get(t)!.length}`, () => h('ul', { class: 'quests spread' }, time.get(t)!.map(row))))),
        stories.length > 0 && [h('h3', null, quests.length ? 'More stories that start here' : 'Stories that start here'), h('ul', { class: 'spread' }, stories.map(x => story(x.s, x.fit)))],
        !quests.length && !stories.length && h('p', { class: 'empty' }, 'No quests are listed for this zone.'),
        fact('More', links(z.links))], { open: true, class: 'wide', testid: 'to-do' }),
      people.map(p => gearFor(p, places)),
      dungeons.length > 0 && section(key('dungeons'), 'Dungeons within reach', () => h('ul', null, dungeons.map(({ d, zone, fit }) => h('li', null, h('b', null, d.name), ' ', tag(FIT[fit], fit === 'fits'),
        h('small', null, `${d.minLevel}–${d.maxLevel} · ${zone.id === z.id ? 'in this zone' : zone.name}`)))), { open: true, testid: 'dungeons' }),
      section(key('trainers'), 'Trainers', () => people.map(p => trainersFor(p, z, b, people.length > 1)), { testid: 'trainers' }),
      section(key('levels'), `As you level${low === null ? '' : `, to ${Math.min(until, 60)}`}`, () => levelUps(people, until, places), { open: true, class: 'wide', testid: 'levels' }),
      section(key('next'), 'Where to next', () => next(z, b, people, low), { class: 'wide', testid: 'next' })));
}

const settle = (z: FullZone, b: Base) => [
  b.inn ? fact('Hearthstone', [b.inn.who, at(b.inn)].filter(Boolean).join(', ')) : fact('Hearthstone', b.noInn!), b.inn?.unsure && h('p', { class: 'watch' }, h('b', null, 'Not confirmed: '), b.inn.unsure),
  fact('Flight', b.flight ? at(b.flight) : b.noFlight!), fact('Getting there', z.getThere), z.watch && h('p', { class: 'watch' }, h('b', null, 'Watch out: '), z.watch),
  h('h3', null, 'Worth seeing'), h('ul', { class: 'effects' }, z.see.map(s => h('li', null, s)))];

const story = (s: Start, fit: keyof typeof STORY) => h('li', null, h('b', null, s.url ? links([{ name: s.name, url: s.url }]) : s.name), s.level && h('span', { class: 'slot' }, ` ${s.level} `), ' ', tag(STORY[fit], fit === 'now'),
  h('small', null, [s.who, s.where, s.at && `at ${s.at}`].filter(Boolean).join(', ')), s.leads && h('small', null, `Leads to: ${s.leads}`), s.note && h('em', null, s.note));

/** Class quests open at this level. Later ones are listed by level further down. */
function classFor(p: Person, z: FullZone) {
  const level = levelOf(p.s), all = classQuests(BASES, p), open = all.filter(q => level === null || q.level <= level).reverse(), left = open.filter(q => !isDone(p.s, q.id));
  const later = all.find(q => level !== null && q.level > level);
  return section(`base.class.${p.id}`, [`${firstName(p)}’s ${p.class.toLowerCase()} quests`, left.length > 0 && h('small', null, ` ${left.length} not ticked`)], () => [
    open.length > 0 ? h('ul', { class: 'quests' }, open.map(q => classRow(p, q, z.id))) : h('p', { class: 'empty' }, all.length ? 'Nothing at this level yet.' : `There is no list of ${p.class.toLowerCase()} quests here yet.`),
    later && h('p', { class: 'note' }, `Next one at level ${later.level}: ${later.name}.`)], { open: left.length > 0, testid: `class-${p.id}` });
}
function classRow(p: Person, q: ClassQuest, zone: string) {
  const done = isDone(p.s, q.id);
  return h('li', { class: done && 'done' }, h('label', null,
    h('input', { type: 'checkbox', id: `base-${p.id}-${q.id}`, checked: done, disabled: !canEdit(p.id), 'aria-label': `${p.name} finished ${q.name}`, onchange: (e: Event) => void tap(p.id, { section: 'quests', key: `done.${q.id}`, value: (e.target as HTMLInputElement).checked }) }),
    h('span', null, h('b', null, q.name), h('span', { class: 'slot' }, ` ${q.level} `), !done && q.zones.includes(zone) && tag('Comes through here', true), isPending(p.id, 'quests', `done.${q.id}`) && h('em', { class: 'pending' }, ' waiting to save'),
      !done && [h('small', null, `Gives: ${q.gives}`), h('small', null, starts(q)), q.note && h('small', null, q.note)])));
}
const starts = (q: ClassQuest) => `Start with ${q.who}. ${q.where}${q.at ? `, ${q.at}` : ''}.`;

function gearFor(p: Person, places: ReturnType<typeof around>) {
  const want = targets(p.s), on = worn(p.s), ids = new Set(places.map(z => z.id)), planned = (g: Gear) => want.has(slug(g.name));
  // Everything planned shows here, even when it has to wait. A suggestion shows only while it is within reach and not worn yet.
  const mine = piecesFor(p).flatMap(x => (want.has(x.id) && x.place && ids.has(x.place.id) ? [{ g: x.g, ready: gearReadiness(x.g, QUESTS, p, x.place), where: x.place.name }] : []));
  const rows = [...mine, ...places.flatMap(z => z.gear.flatMap(g => { const ready = gearReadiness(g, QUESTS, p, z); return ready && ready !== 'later' && !planned(g) && !on.has(slug(g.name)) ? [{ g, ready, where: z.name }] : []; }))
    .sort((a, b) => a.g.slot.localeCompare(b.g.slot, 'en') || GEAR_RANK[a.ready] - GEAR_RANK[b.ready] || a.g.name.localeCompare(b.g.name, 'en'))];
  return rows.length > 0 && section(`base.gear.${p.id}`, [`Gear for ${firstName(p)}`, h('small', null, ` ${rows.length} ${rows.length === 1 ? 'piece' : 'pieces'} close by`), mine.length > 0 && h('span', { class: 'tag home' }, `${mine.length} planned`)], () => [
    h('p', { class: 'note' }, 'From this zone, the zones next to it and their dungeons. Planned ones come first. Compare each one with what you wear.'), h('ul', null, rows.map(r => gearRow(r.g, r.ready, { where: r.where, extra: planTick(p, 'gear', r.g.name, 'base') })))], { open: mine.length > 0, testid: `base-gear-${p.id}` });
}

function trainersFor(p: Person, z: FullZone, b: Base, several: boolean) {
  const { near, list } = trainersNear(BASES, p.class, z.id);
  // A trainer's zone is written as players say it, so "Redridge" has to match "Redridge Mountains".
  const local = [z.id, ...b.near].flatMap(id => [ZONE_LIST.find(x => x.id === id)!.name, BASES.zones[id]?.city ?? []].flat());
  const here = (zone: string) => local.some(n => n.startsWith(zone));
  const crafts = PROFESSIONS.flatMap(x => {
    const skill = professionSkill(p.s, x.name);
    return skill ? x.trainers.filter(t => here(t.zone) && x.ranks.find(r => r.name === t.rank)!.cap >= skill[1]).map(t => ({ what: `${t.rank} ${x.name}`, name: t.name, where: `${t.zone}, ${t.where}` })) : [];
  });
  const cooking = COOKING.trainers.filter(t => here(t.zone)).map(t => ({ what: 'Cooking', name: t.name, where: `${t.zone}, ${t.where}` }));
  return [several && h('h3', null, firstName(p)), !near && h('p', { class: 'note' }, `No ${p.class.toLowerCase()} trainer is listed close by. These are in the cities.`),
    h('ul', null, list.map(t => row(`${p.class} trainer`, t.name, at(t), t.unsure)), [...crafts, ...cooking].map(t => row(t.what, t.name, t.where))), !list.length && h('p', { class: 'empty' }, `No ${p.class.toLowerCase()} trainers are listed here yet.`)];
}
const row = (what: string, name: string, where: string, unsure?: boolean) => h('li', null, h('b', null, name), ` ${what}`, h('small', null, where, unsure && '. New in Forever, so the spot is not confirmed.'));

function levelUps(people: Person[], until: number, places: ReturnType<typeof around>) {
  const all = people.map(p => ({ p, list: upcoming(p, until, BASES, BUILDS.classes.find(c => c.name === p.class), places) }));
  if (people.some(p => levelOf(p.s) === null)) return h('p', { class: 'empty' }, 'Record a level on the Character page, and this shows what each new level brings.');
  const levels = [...new Set(all.flatMap(x => x.list.map(l => l.level)))].sort((a, b) => a - b);
  if (!levels.length) return h('p', { class: 'empty' }, 'Nothing new is listed for the next few levels.');
  return h('ul', { class: 'levels' }, levels.map(level => {
    const each = all.flatMap(({ p, list }) => { const l = list.find(x => x.level === level); return l ? [{ p, l }] : []; });
    const opens = [...new Set(each.flatMap(({ l }) => l.places.map(x => `${x.name}${x.dungeon ? ' (dungeon)' : ''}`)))];
    return h('li', { 'data-level': level }, h('h3', null, `Level ${level}`), h('div', null,
      each.map(({ p, l }) => (l.quests.length > 0 || l.learn.length > 0 || l.gear.length > 0) && h('div', null, people.length > 1 && h('b', null, firstName(p)),
        l.quests.map(q => h('p', null, tag('Class quest', true), ` ${q.name}: ${q.gives}`, h('small', null, starts(q)), q.note && h('small', null, q.note))),
        l.learn.map(t => h('p', null, 'Train or earn: ', t)),
        l.gear.length > 0 && h('p', null, 'Gear: ', l.gear.map(x => `${x.g.name} (${x.g.slot}, ${x.where})`).join('; ')))),
      opens.length > 0 && h('p', null, `Opens nearby: ${opens.join(', ')}`)));
  }));
}

function next(z: FullZone, b: Base, people: Person[], low: number | null) {
  const near = b.near.flatMap(id => ZONE_LIST.find(x => x.id === id) ?? []).sort((x, y) => x.minLevel - y.minLevel);
  // Someone about to outgrow a zone wants the next one, so this looks a little past their level.
  const other = PLACES.filter(x => low !== null && x.id !== z.id && !b.near.includes(x.id) && suits(x, Math.min(low + 2, 60)));
  return [near.length > 0 && [h('h3', null, 'Next to this zone'), h('ul', { class: 'tiles folds' }, near.map(x => place(x, people, `next-${z.id}`)))],
    other.length > 0 && [h('h3', null, 'Further away, for your level or the next two'), h('ul', { class: 'tiles folds' }, other.map(x => place(x, people, `next-${z.id}`)))]];
}
