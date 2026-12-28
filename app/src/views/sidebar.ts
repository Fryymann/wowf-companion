import { gearReadiness, isDone, levelOf, readiness, zoneFit, type Gear } from '../../../shared/src/atlas.ts';
import { around, upcoming } from '../../../shared/src/base.ts';
import { findsIn, makesFor, type Find, type Finds } from '../../../shared/src/hud.ts';
import { planned, slug, worn } from '../../../shared/src/plan.ts';
import { professionSkill } from '../../../shared/src/professions.ts';
import finds from '../../../data/game/finds.json';
import { base, firstName, setBase } from '../base.ts';
import { h, type Child } from '../dom.ts';
import { card, section } from '../fold.ts';
import { QUESTS, ZONES } from '../format.ts';
import { BASES, BUILDS, COOKING, FISHING, PLANS, PROFESSIONS, ZONE_LIST } from '../guides.ts';
import { piecesFor, setPlan } from '../plan.ts';
import { partnerOf, play, playing } from '../playing.ts';
import { canEdit, changed, isPending, sections, state, tap, type Character } from '../store.ts';
import { FIT } from './atlas.ts';

const FINDS: Finds = finds;
type Zone = (typeof PLACES)[number];
const PLACES = ZONE_LIST.filter(z => BASES.zones[z.id]).sort((a, b) => a.minLevel - b.minLevel || a.name.localeCompare(b.name, 'en'));
/** How many rows a list shows before the rest wait behind a link. */
const FINDS_SHOWN = 8, QUESTS_SHOWN = 3, MAKES_SHOWN = 4;
/** How many skill points away a recipe still counts as coming up. */
const SOON = 15;
/** On a phone the sidebar is one line until it is pressed. */
let open = false, moving = false;

export function sidebar(tab: string) {
  const c = playing();
  if (!c) return null;
  const s = sections(c.id), level = levelOf(s), zone = PLACES.find(z => z.id === base(c.id)), edit = canEdit(c.id), mate = partnerOf(c.id);
  const setLevel = (n: number) => void tap(c.id, { section: 'sheet', key: 'level', value: n });
  return h('aside', { class: `side${open ? ' open' : ''}`, 'aria-label': `Playing as ${c.name}`, onclick: (e: Event) => { if ((e.target as Element).closest('a')) open = false; } },
    h('button', { id: 'side-toggle', class: 'side-toggle', 'aria-expanded': String(open), onclick: () => { open = !open; changed(); } }, h('b', null, firstName(c)), ` ${level ?? '?'}`, h('span', null, zone?.name ?? 'No base set')),
    h('div', { class: 'side-body' },
      h('div', { class: 'who' }, h('div', null, h('small', null, `Playing as ${c.class.toLowerCase()}`), h('b', { class: 'name' }, c.name)),
        h('div', { class: 'lvl' }, h('span', { class: isPending(c.id, 'sheet', 'level') && 'pending' }, h('small', null, 'Level'), h('b', null, level ?? '?')),
          edit && h('button', { id: 'side-level-up', 'aria-label': `Raise ${firstName(c)}’s level`, disabled: level !== null && level >= 60, onclick: () => setLevel((level ?? 0) + 1) }, '+'))),
      h('div', { class: 'switch', role: 'group', 'aria-label': 'Switch character' }, [...state.characters.values()].map(x => h('button', { id: `play-${x.id}`, 'aria-pressed': String(x.id === c.id), onclick: () => { play(x.id); location.hash = `#/${tab}/${x.id}`; } }, firstName(x)))),
      where(c, zone, edit),
      zone && [look(c, mate, zone), gear(c, zone.id, edit)]),
    // Beside the first part when the window is wide enough for both, and otherwise under it.
    h('div', { class: 'side-body' }, mate && partner(c, mate, zone ?? PLACES.find(z => z.id === base(mate.id))),
      zone && [quests(c, zone.id, edit), next(c, zone.id)]));
}

function where(c: Character, zone: Zone | undefined, edit: boolean) {
  const b = zone && BASES.zones[zone.id], fit = zone && zoneFit(zone, [sections(c.id)]), mate = partnerOf(c.id), mateZone = mate && PLACES.find(z => z.id === base(mate.id));
  return h('div', { class: 'based', 'data-testid': 'side-base' },
    h('div', { class: 'line' }, h('small', null, 'Based in'), edit && h('button', { id: 'side-move', class: 'link', 'aria-expanded': String(moving), onclick: () => { moving = !moving; changed(); } }, moving ? 'Close' : 'Move')),
    h('a', { href: `#/base/${c.id}`, class: 'place' }, zone?.name ?? 'No base set'), zone && h('span', { class: `tag ${fit}` }, fit === 'fits' ? `${zone.minLevel}–${zone.maxLevel}` : `${zone.minLevel}–${zone.maxLevel}, ${FIT[fit!].toLowerCase()}`),
    b && h('small', null, b.inn ? b.inn.town : 'No inn here', !b.flight && ' · No flight path'),
    !zone && edit && mateZone && h('button', { id: 'side-join', onclick: () => setBase(c.id, mateZone.id) }, `Join ${firstName(mate!)} in ${mateZone.name}`),
    (moving || !zone) && edit && h('select', { id: 'side-base-pick', 'aria-label': `Where ${firstName(c)} is based`, onchange: (e: Event) => { moving = false; setBase(c.id, (e.target as HTMLSelectElement).value || null); } },
      h('option', { value: '' }, 'Pick a zone'), PLACES.map(z => h('option', { value: z.id, selected: z.id === zone?.id }, `${z.name}, ${z.minLevel}–${z.maxLevel}`))));
}

const findsFor = (c: Character, zone: Zone) => findsIn(zone, sections(c.id), PLANS.get(c.id), PROFESSIONS, COOKING, FINDS, FISHING);
const STATUS = { known: '', wanted: ', on your list', next: ', coming up', skill: ', if you know the recipe' };
/** One line to glance at: what it is and where. Pressing it shows what it is for. */
const findRow = (f: Find, whose: string, also?: string) => card(`side.${whose}.${f.name}`, [h('b', null, f.name), also && h('span', { class: 'tag home' }, `+ ${also}`), h('small', null, f.need ? `${f.skill} ${f.need}, now ${f.have}` : f.where || `For ${f.uses[0]!.name}`)],
  () => [f.need && f.where && h('small', null, f.where), f.classic && h('small', null, 'This zone is from Classic. Nobody has confirmed it for Forever yet.'), h('ul', null, f.uses.map(u => h('li', null, `${u.name}${STATUS[u.status]}`)))], f.need ? { class: 'dim' } : {});

function look(c: Character, mate: Character | undefined, zone: Zone) {
  const list = findsFor(c, zone), theirs = new Set(mate && findsFor(mate, zone).map(f => f.name));
  const row = (f: Find) => findRow(f, c.id, theirs.has(f.name) ? firstName(mate!) : undefined), rest = list.slice(FINDS_SHOWN);
  return section('side.look', 'Look for here', () => (list.length ? [h('ul', { class: 'folds' }, list.slice(0, FINDS_SHOWN).map(row)), more(`side.look.${c.id}.${zone.id}`, rest.length, () => h('ul', { class: 'folds' }, rest.map(row)))]
    : h('p', { class: 'empty' }, `Nothing listed here for ${firstName(c)}’s professions.`)), { open: true, testid: 'side-look' });
}
/** Keeps a long list short. The rest opens in place. */
const more = (key: string, n: number, content: () => Child) => n > 0 && h('ul', { class: 'folds rest' }, card(key, h('small', null, `${n} more`), content));

/** Pieces from this zone and its dungeons only. Planned ones always show until the character has them. A suggestion shows once it is within reach. */
function gearHere(c: Character, zone: string) {
  const s = sections(c.id), plan = planned(s, 'gear'), on = worn(s), places = around(zone, { ...BASES.zones[zone]!, near: [] }, ZONE_LIST, ZONES);
  const rows = piecesFor({ id: c.id, class: c.class }).flatMap(x => { const z = places.find(p => p.id === x.place?.id); return z && plan.get(x.id) !== 'got' && !on.has(x.id) ? [{ x, z, wanted: plan.has(x.id), ready: gearReadiness(x.g, QUESTS, { class: c.class, s }, z), at: Math.max(x.g.opensAt ?? 0, z.dungeon ? z.minLevel : 0) }] : []; })
    .filter(r => r.ready !== null);
  const show = rows.filter(r => r.wanted || r.ready === 'now' || r.ready === 'hard').sort((a, b) => Number(b.wanted) - Number(a.wanted) || a.at - b.at);
  return { show, later: rows.length - show.length, level: levelOf(s) };
}
const source = (g: Gear) => (g.quest ? `Quest: ${g.from}` : g.from.split('. ')[0]!);
function gearList(c: Character, zone: string, edit: boolean, where: string) {
  const { show, later, level } = gearHere(c, zone);
  return [show.length ? h('ul', { class: 'folds pieces' }, show.map(({ x, z, wanted, ready, at }) => card(`side.${where}.${x.id}`,
    [h('b', null, x.g.name), wanted ? h('span', { class: 'tag home' }, level !== null && at > level ? `Planned, lvl ${at}` : 'Planned') : h('span', { class: `tag${ready === 'now' ? ' fits' : ''}` }, ready === 'now' ? 'Now' : 'Hard'),
      h('small', null, `${x.g.slot} · ${source(x.g)}${z.dungeon ? `, ${z.name.replace(/:.*/, '')}` : ''}`)],
    () => [h('p', null, x.g.stats), x.g.from.length > 40 && h('small', null, x.g.from),
      edit && h('button', { id: `${where}-gear-${c.id}-${x.id}`, onclick: () => setPlan(c.id, 'gear', slug(x.g.name), wanted ? 'got' : 'wanted') }, wanted ? 'Got it' : 'Add to plan')]))) : h('p', { class: 'empty' }, 'Nothing within reach yet.'),
    later > 0 && h('a', { class: 'more', href: `#/base/${c.id}` }, `${later} more for later`)];
}
const gear = (c: Character, zone: string, edit: boolean) => section('side.gear', 'Gear from here', () => gearList(c, zone, edit, 'side'), { open: true, testid: 'side-gear' });

function partner(c: Character, mate: Character, zone: Zone | undefined) {
  const name = firstName(mate), mine = sections(c.id), s = sections(mate.id), at = base(mate.id), level = levelOf(s);
  const makes = makesFor(name, mine, PLANS.get(c.id), PROFESSIONS), known = makes.filter(m => m.status === 'known').slice(0, MAKES_SHOWN);
  const soon = makes.filter(m => m.status === 'learn' || (m.status === 'later' && m.recipe.skill - (professionSkill(mine, m.profession)?.[0] ?? 0) <= SOON));
  const short = level !== null && ((m: (typeof makes)[number]) => m.recipe.level > level && `${name} needs level ${m.recipe.level}`);
  const row = (m: (typeof makes)[number], tag: string | false) => card(`side.make.${m.recipe.id}`, [h('b', null, m.recipe.name), tag ? h('span', { class: 'tag' }, tag) : h('small', null, m.recipe.effect.replace(/ for 1 hour$/, ''))],
    () => [h('p', null, `${m.recipe.effect}.`), h('small', null, `Takes ${m.recipe.ingredients.map(([n, x]) => `${n} ${x}`).join(', ')}.`), m.status !== 'known' && h('small', null, m.recipe.learn.text), h('small', null, m.why)]);
  const extra = zone && findsFor(mate, zone).filter(f => !findsFor(c, zone).some(x => x.name === f.name));
  const unknown = makes.length > 0 && makes.every(m => m.status === 'unknown');
  return section('side.partner', [`For ${name}`, h('small', null, ` level ${level ?? '?'}${at && at !== zone?.id ? `, based in ${PLACES.find(z => z.id === at)?.name}` : ''}`)], () => [
    unknown && h('p', { class: 'empty' }, `${firstName(c)}’s ${makes[0]!.profession} is not recorded yet, so this can’t say what you can make.`),
    known.length > 0 && [h('h3', null, 'You can make now'), h('ul', { class: 'folds' }, known.map(m => row(m, short && short(m))))],
    soon.length > 0 && [h('h3', null, 'Coming up'), h('ul', { class: 'folds' }, soon.map(m => row(m, (short && short(m)) || (m.status === 'learn' ? 'Ready to learn' : `At ${m.profession} ${m.recipe.skill}`))))],
    zone && [h('h3', null, `${name} needs from ${zone.name}`), extra!.length > 0 && h('ul', { class: 'folds' }, extra!.map(f => findRow(f, mate.id))), gearList(mate, zone.id, canEdit(mate.id), 'mate')]] as Child, { open: true, testid: 'side-partner' });
}

function quests(c: Character, zone: string, edit: boolean) {
  const s = sections(c.id), all = QUESTS.filter(q => q.zone === zone && !q.elite && (!q.class || q.class === c.class) && !isDone(s, q.id) && ['good', 'easy', 'open'].includes(readiness(q, s)));
  return section('side.quests', ['Quests to go for', h('small', null, ` ${all.length}`)], () => [h('ul', { class: 'quests' }, all.slice(0, QUESTS_SHOWN).map(q => h('li', null, h('label', null,
    h('input', { type: 'checkbox', id: `side-${q.id}`, disabled: !edit, 'aria-label': `${q.name}, completed`, onchange: () => void tap(c.id, { section: 'quests', key: `done.${q.id}`, value: true }) }), h('span', null, h('b', null, q.name), h('span', { class: 'slot' }, ` ${q.level ?? ''}`)))))),
    all.length > QUESTS_SHOWN && h('a', { class: 'more', href: `#/base/${c.id}` }, `All ${all.length} on the Base page`), !all.length && h('p', { class: 'empty' }, 'None left at this level.')], { testid: 'side-quests' });
}

function next(c: Character, zone: string) {
  const s = sections(c.id), u = upcoming({ ...c, s }, (levelOf(s) ?? 0) + 5, BASES, BUILDS.classes.find(x => x.name === c.class), around(zone, { ...BASES.zones[zone]!, near: [] }, ZONE_LIST, ZONES))[0];
  return u && section('side.next', `Next up: level ${u.level}`, () => h('ul', null, [...u.learn, ...u.quests.map(q => `Class quest: ${q.name}`), ...u.gear.map(g => `Gear opens: ${g.g.name}`), ...u.places.map(p => `${p.name} opens`)].map(t => h('li', null, t))), { testid: 'side-next' });
}
