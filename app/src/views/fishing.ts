import { levelOf } from '../../../shared/src/atlas.ts';
import { bite, catchesAt, fishingStep, lureFor, opensAt, usesOf, withLure, type Bite, type Catch, type FishingZone, type Spot, type Takes } from '../../../shared/src/fishing.ts';
import { matches } from '../../../shared/src/guides.ts';
import { professionSkill, type Skill } from '../../../shared/src/professions.ts';
import { basedHere } from '../base.ts';
import { h } from '../dom.ts';
import { card, section } from '../fold.ts';
import { COOKING, FISHING, links, PROFESSIONS, search, ZONE_LIST } from '../guides.ts';
import { editSkill } from '../skill.ts';
import { canEdit, changed, isPending, sections, state } from '../store.ts';

/** Zones with the name, levels and side the zone guide gives them. Cities bring their own. */
const PLACES = FISHING.zones.map(z => { const guide = ZONE_LIST.find(x => x.id === z.id); return { ...z, name: z.name ?? guide!.name, side: z.side ?? guide!.side, levels: guide && [guide.minLevel, guide.maxLevel] as const }; });
type Place = (typeof PLACES)[number];
const USES = new Map(Object.keys(FISHING.fish).map(name => [name, usesOf(FISHING, name, COOKING, PROFESSIONS)]));
const BITE: Record<Bite, string> = { sure: 'Nothing gets away', some: 'Some get away', later: 'Not yet' };
/** One group for each amount of Fishing it takes, easiest first. */
const BANDS = [...new Map(PLACES.filter(z => z.catch !== undefined).map(z => [z.sure!, { catch: z.catch!, sure: z.sure! }])).values()].sort((a, b) => a.sure - b.sure);
/** What it takes, in words. */
const range = (t: Takes) => (t.catch <= 1 ? `any skill, and nothing gets away from ${t.sure}` : `${t.catch}, and nothing gets away from ${t.sure}`);
const pondsOf = (z: Pick<FishingZone, 'spots'>) => z.spots.flatMap(s => catchesAt(FISHING, s).map(c => c[0]));
const gives = (pool: string) => FISHING.pools.find(p => p.name === pool)!.gives;
const useText = (fish: string) => USES.get(fish)!.map(u => `${u.name} (${u.profession} ${u.skill})`).join(', ');

let find = '', show = '';

export function fishingView(id: string) {
  const c = state.characters.get(id);
  if (!c) return [h('p', { class: 'empty' }, 'Choose a character.')];
  const s = sections(id), skill = professionSkill(s, 'Fishing'), rank = skill?.[0] ?? null, level = levelOf(s);
  const picked = show === 'now' && rank === null ? '' : show;
  const found = PLACES.filter(z => matches(find, z.name, ...z.spots.map(x => x.name), ...pondsOf(z), ...(z.pools ?? []).flatMap(p => [p, gives(p)])))
    .filter(z => !picked || ['sure', 'some'].includes(bite(FISHING, rank, z) ?? '')).sort((a, b) => (a.levels?.[0] ?? 0) - (b.levels?.[0] ?? 0) || a.name.localeCompare(b.name, 'en'));
  const ours = found.filter(z => z.side !== 'Horde');
  const band = (key: string, name: string, small: string, list: Place[], open = true) => list.length > 0 && section(`fishing.${key}`, [name, h('small', null, ` ${small}`)], () =>
    h('ul', { class: 'tiles folds' }, list.map(z => tile(z, rank, id))), { open, during: find || picked, class: 'wide', testid: `fishing-${key}` });
  const fish = Object.keys(FISHING.fish).filter(f => matches(find, f, useText(f)));

  return [
    h('header', { class: 'hero' }, h('div', null, h('h1', null, 'Fishing'), h('p', null, c.name)),
      h('div', { class: 'level' }, h('span', { 'data-testid': 'fishing', class: isPending(id, 'sheet', 'skill.Fishing') && 'pending' }, h('small', null, 'Fishing'), skill ? `${skill[0]} / ${skill[1]}` : 'Unknown'),
        canEdit(id) && h('button', { id: 'fishing-edit', class: 'plain', onclick: () => editSkill(id, 'fishing', 'Fishing', FISHING.ranks, skill) }, 'Update'))),
    h('div', { class: 'columns' },
      section('fishing.next', 'What to do next', () => next(skill, level, canEdit(id)), { open: true, testid: 'fishing-next' }),
      section('fishing.lures', 'Lures and poles', () => [h('p', null, 'A lure goes on your pole and lasts 10 minutes. Use the best one your skill allows.'),
        h('ul', null, FISHING.lures.map(l => h('li', null, h('b', null, `${l.name}, +${l.bonus}`), h('small', null, `${l.skill > 1 ? `From Fishing ${l.skill}. ` : ''}${l.get}`)))),
        h('h3', null, 'Poles'), h('ul', null, FISHING.poles.map(p => h('li', null, h('b', null, `${p.name}${p.bonus ? `, +${p.bonus}` : ''}`), h('small', null, p.get))))])),
    h('section', { class: 'card filters' }, search('fishing-search', 'Find a zone, a spot or a fish', 'Wetlands, Oily Blackmouth or oases', find, t => { find = t; changed(); }),
      rank !== null && h('div', { class: 'choice', role: 'group', 'aria-label': 'Show zones' }, [['', 'All'], ['now', `Open at Fishing ${rank}`]].map(([key, name]) =>
        h('button', { id: `fishing-show-${key || 'all'}`, 'aria-pressed': String(key === picked), onclick: () => { show = key!; changed(); } }, name!))),
      h('p', { class: 'empty', role: 'status' }, `${found.length} of ${PLACES.length} places, ${fish.length} kinds of fish`)),
    h('div', { class: 'columns' },
      BANDS.map(b => band(String(b.sure), b.catch <= 1 ? `Any skill, up to ${b.sure}` : `Fishing ${b.catch} to ${b.sure}`, b.catch <= 1 ? `None get away from ${b.sure}` : `Nothing bites below ${b.catch}, and none get away from ${b.sure}`, ours.filter(z => z.sure === b.sure))),
      band('unknown', 'Skill not confirmed', 'New in Forever', ours.filter(z => z.catch === undefined)),
      band('horde', 'Horde lands and cities', 'Good to know when you pass through', found.filter(z => z.side === 'Horde'), false),
      fish.length > 0 && section('fishing.fish', ['Every fish, and what it is for', h('small', null, ` ${fish.length}`)], () => h('ul', { class: 'tiles folds' }, fish.map(f => fishCard(f, s))), { during: find, class: 'wide', testid: 'fishing-fish' }),
      section('fishing.pools', 'Pools and trunks', () => [h('p', null, 'A pool is a patch of bubbling water. Land your bobber in it to get what it holds.'),
        h('ul', null, FISHING.pools.map(p => h('li', null, h('b', null, p.name), h('small', null, p.gives)))), h('h3', null, 'What trunks hold'), h('ul', null, FISHING.trunks.map(t => h('li', null, h('b', null, t.name), h('small', null, t.holds))))]),
      section('fishing.ranks', 'When your skill stops going up', () => h('ul', null, FISHING.ranks.map(r => h('li', null, h('b', null, `${r.name}, up to ${r.cap}`), h('small', null, r.need))))),
      section('fishing.trainers', 'Trainers', () => h('ul', null, FISHING.trainers.map(t => h('li', null, h('b', null, t.name), h('small', null, `${t.zone} · ${t.where}`))))),
      section('fishing.tips', 'Good to know', () => h('ul', null, FISHING.tips.map(t => h('li', null, t))))),
    h('p', { class: 'note' }, `Checked ${FISHING.checkedAt}. Sources: `, links(FISHING.sources), `. “In 100 casts” comes from Classic, and players in Forever report the same main fish, so read it as a guide. No catches were found for ${FISHING.missing.map(m => ZONE_LIST.find(z => z.id === m)!.name).join(', ')}.`),
  ];
}

function next(skill: Skill | null, level: number | null, edit: boolean) {
  if (!skill) return h('p', null, `This Fishing skill is not recorded, so there is no next step yet. ${edit ? 'Press Update to enter it. ' : ''}Any Fishing trainer teaches it, and starting zones are the place to begin.`);
  const x = fishingStep(FISHING, skill, level), at = (t: Takes) => PLACES.filter(z => z.sure === t.sure && z.side !== 'Horde').map(z => z.name).join(', ');
  const step = (title: string, ...lines: (string | false | undefined)[]) => h('div', { class: 'step' }, h('p', null, h('b', null, title)), lines.map(l => l && h('small', null, l)));
  return [
    x.rank && step(x.blocked ? `Reach level ${x.rank.level}, then learn ${x.rank.name} Fishing` : `Learn ${x.rank.name} Fishing`, x.rank.need, x.full && `You are at your limit of ${skill[1]}, so you gain nothing until then.`),
    x.water && !x.full && step(`Use ${x.lure!.name} and fish at ${x.reach}`, `You have ${skill[0]}, and the lure adds ${x.lure!.bonus}. ${x.lure!.get}`,
      x.sure ? `Nothing gets away in: ${at(x.water)}.` : `Start in: ${at(x.water)}.`),
    x.next && step(`At Fishing ${x.next.at}, more water opens`, `${at(x.next)}. With a lure you then reach the ${x.next.catch} they take, though some fish still get away.`),
    skill[0] >= 300 && h('p', null, 'You have reached the top.')];
}

function tile(z: Place, rank: number | null, id: string) {
  const how = bite(FISHING, rank, z), who = state.characters.get(id)!;
  return card(`fishing.${z.id}`, [z.name, h('small', null, z.levels ? ` Level ${z.levels[0]}–${z.levels[1]}` : ' City'), ' ', how && h('span', { class: `tag${how === 'later' ? '' : ' fits'}` }, how === 'later' ? `At Fishing ${opensAt(FISHING, z.catch!)}` : BITE[how]), basedHere(z.id, [who])], () => [
    z.catch !== undefined && h('p', null, h('b', null, 'Fishing it takes: '), `${range(z as Takes)}. ${rank === null ? '' : reachText(rank, how!, z.catch)}`),
    h('div', { class: 'spread' }, z.spots.map(s => spot(s, z)), z.pools && h('div', null, h('h3', null, 'Pools'), h('ul', { class: 'effects' }, z.pools.map(p => h('li', null, p, h('small', null, gives(p))))))),
    z.trunk && h('p', null, h('b', null, 'Trunks: '), `${z.trunk}, mostly from wreckage and debris.`),
    z.unsure && h('p', null, h('b', null, 'Not confirmed: '), z.unsure),
    h('p', null, h('b', null, 'More: '), links([...(z.scout ? [{ name: 'What players catch here now, on GoldScout', url: `https://wowgoldscout.com/fishing/${z.scout}` }] : []), ...(z.levels ? ZONE_LIST.find(x => x.id === z.id)!.links.filter(l => l.name.startsWith('Map')) : [])]))],
  { 'data-fishing': z.id, ...(how === 'sure' ? { class: 'suits' } : {}) });
}
function reachText(rank: number, how: Bite, need: number) {
  const lure = lureFor(FISHING, rank)!, with_ = `You have ${rank}. With ${lure.name} you fish at ${withLure(FISHING, rank)}, `;
  return `${with_}${how === 'sure' ? 'so nothing gets away.' : how === 'some' ? 'so some fish get away.' : `which is too low. From Fishing ${opensAt(FISHING, need)}, a lure gets you there.`}`;
}
const spot = (s: Spot, z: Place) => h('div', null, h('h3', null, s.name), s.catch !== undefined && s.catch !== z.catch && h('p', { class: 'watch' }, `This spot takes more: ${range(s as Takes)}.`),
  h('ul', { class: 'effects' }, catchesAt(FISHING, s).map(row)), s.note && h('small', null, s.note));
const row = ([fish, share]: Catch) => h('li', null, h('b', null, fish), share !== null && h('span', { class: 'slot' }, ` about ${share} in 100 casts`), useText(fish) && h('small', null, `For ${useText(fish)}`));

function fishCard(name: string, s: ReturnType<typeof sections>) {
  const uses = USES.get(name)!, ready = uses.some(u => (professionSkill(s, u.profession)?.[0] ?? 0) >= u.skill), note = FISHING.fish[name]!.note;
  const where = PLACES.map(z => ({ z, spots: [...(z.pools ?? []).filter(p => gives(p) === name), ...z.spots.filter(x => catchesAt(FISHING, x).some(c => c[0] === name)).map(x => x.name)] })).filter(x => x.spots.length);
  return card(`fish.${name}`, [name, ' ', ready && h('span', { class: 'tag fits' }, 'You have the skill to use it')], () => [
    uses.length > 0 && [h('h3', null, 'What it is for'), h('ul', { class: 'effects' }, uses.map(u => { const have = professionSkill(s, u.profession)?.[0]; return h('li', null, u.name, h('span', { class: 'slot' }, ` ${u.profession} ${u.skill}${have === undefined ? '' : `, you have ${have}`}`)); }))],
    note && h('p', null, note), h('h3', null, 'Where it bites'), h('ul', { class: 'effects' }, where.map(({ z, spots }) => h('li', null, h('b', null, z.name), z.catch !== undefined && h('span', { class: 'slot' }, z.catch <= 1 ? ' any skill' : ` Fishing ${z.catch}`), h('small', null, spots.join('. ')))))], { 'data-fish': name });
}
