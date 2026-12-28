import { findTalent, opensAt, talentPoints, type ClassBuilds, type Duo, type Named, type Talent } from '../../../shared/src/builds.ts';
import { directionId, planned, slug, type PlanKind } from '../../../shared/src/plan.ts';
import { h } from '../dom.ts';
import { card, section } from '../fold.ts';
import { BUILDS, DUOS, links } from '../guides.ts';
import { planTick } from '../plan.ts';
import { changed, sections, state, type Character } from '../store.ts';

/** What the player opened, for the character it was opened on. Another character starts at their own class. */
let picked: { id: string; guide?: string; tree?: string } = { id: '' };

const list = (items: string[]) => h('ul', null, items.map(t => h('li', null, t)));
const named = (items: Named[]) => h('ul', null, items.map(x => h('li', null, h('b', null, x.name), h('p', null, x.text))));
const levelOf = (id: string) => { const v = state.characters.has(id) ? sections(id).sheet?.level?.value : null; return typeof v === 'number' ? v : null; };
const from = (at: number, level: number | null) => h('span', { class: `tag${level !== null && level >= at ? ' fits' : ''}` }, `Level ${at}`);
const tradeOff = (x: { good: string[]; cost: string[] }) => [h('h3', null, 'What you gain'), list(x.good), h('h3', null, 'What it costs'), list(x.cost)];

export function buildsView(id: string) {
  if (picked.id !== id) picked = { id };
  const pick = (change: { guide?: string; tree?: string }) => { picked = { ...picked, ...change }; changed(); };
  const c = state.characters.get(id), own = BUILDS.classes.find(x => x.name === c?.class);
  const guide = picked.guide ?? own?.id ?? BUILDS.classes[0]!.id;
  const cls = BUILDS.classes.find(x => x.id === guide), duo = DUOS.find(d => d.id === guide);
  const choice = (key: string, name: string) => h('button', { id: `builds-${key}`, 'aria-pressed': String(key === guide), onclick: () => pick({ guide: key, tree: undefined }) }, name);
  return [
    h('header', { class: 'hero' }, h('div', null, h('h1', null, 'Builds'), h('p', null, 'What each class can become, so you can choose for yourself.'))),
    h('section', { class: 'card filters' }, h('div', { class: 'choice', role: 'group', 'aria-label': 'Show the guide for' }, BUILDS.classes.map(x => choice(x.id, x.name)), DUOS.map(d => choice(d.id, d.name))),
      c && !own && !duo && h('p', { class: 'empty' }, `There is no guide for a ${c.class} yet.`)),
    ...(cls ? classGuide(cls, cls === own ? c : undefined, cls === own ? levelOf(id) : null, picked.tree, tree => pick({ tree })) : duo ? duoGuide(duo) : []),
  ];
}

/** `who` is set when this is the character's own class, so parts of it can go into their plan. */
function classGuide(c: ClassBuilds, who: Character | undefined, level: number | null, wanted: string | undefined, open: (tree: string) => void) {
  const tree = c.trees.find(t => t.id === wanted) ?? c.trees[0]!, points = level === null ? 0 : talentPoints(level);
  const inPlan = (kind: PlanKind, id: string) => who && planned(sections(who.id), kind).has(id) && h('span', { class: 'tag home' }, 'In the plan');
  const row = (t: Talent) => card(`talent.${c.id}.${t.name}`, [t.name, ' ', inPlan('talent', slug(t.name))], () => [h('small', null, `${t.ranks} ${t.ranks === 1 ? 'point' : 'points'}${t.needs ? `. Needs ${t.needs} first` : ''}`), h('p', null, t.text), who && planTick(who, 'talent', t.name, 'builds')]);
  const rows = [...new Set(tree.talents.map(t => t.row))].sort((a, b) => a - b);
  return [h('div', { class: 'columns' },
    section('builds.intro', `What a ${c.name} can be`, () => [h('p', null, c.intro),
      h('dl', { 'data-testid': 'questions' }, c.questions.map(q => [h('dt', { class: 'words' }, q.like), h('dd', null, `Look at ${q.look}.`)]))], { open: true }),
    section('builds.start', 'Do this first, whatever you choose', () => named(c.start), { open: true }),
    section('builds.points', 'How talents work', () => [level !== null && h('p', { 'data-testid': 'points' }, `At level ${level} you have ${points} talent ${points === 1 ? 'point' : 'points'} in all.`), list(BUILDS.talents), h('p', null, BUILDS.reset)]),
    section('builds.directions', 'Directions you can take', () => [h('p', null, `None of these is the right answer. Each one gives something up.${who ? ' Open one to add it to the plan. You can pick more than one.' : ''}`),
      h('ul', { class: 'tiles two folds' }, c.directions.map(d => card(`direction.${c.id}.${d.id}`, [d.name, ' ', inPlan('build', directionId(c.id, d.id))], () => [h('p', null, d.feel), tradeOff(d),
        h('h3', null, 'Talents that shape it'), h('ul', { class: 'talents' }, d.key.map(k => h('li', null, k, ' ', from(opensAt(findTalent(c, k)!.talent), level)))),
        h('h3', null, 'Gear to look for'), h('p', null, d.gear), who && planTick(who, 'build', d.name, 'builds', { id: directionId(c.id, d.id) })], { 'data-direction': d.id })))], { open: true, class: 'wide', testid: 'directions' }),
    section('builds.keep-open', 'Not sure yet? Start here', () => [h('p', null, 'These stay useful in most directions, so they are safe first points.'),
      h('ul', null, c.keepOpen.map(k => { const { talent, tree: t } = findTalent(c, k.talent)!; return h('li', null, h('b', null, k.talent), ' ', from(opensAt(talent), level), h('small', null, `${t.name}, ${talent.ranks} points`), h('p', null, k.why)); })), h('p', { class: 'note' }, c.keepOpenNote)], { testid: 'keep-open' }),
    section('builds.mixes', 'Mixing trees', () => list(c.mixes)),
    c.extra.map(x => section(`builds.${c.id}.${x.title}`, x.title, () => named(x.items))),
    section('builds.learn', 'What you learn without talents', () => h('div', { class: 'scroll' }, h('table', { class: 'plain' }, h('tbody', null, c.learn.map(x => h('tr', null, h('th', { scope: 'row' }, `Level ${x.level}`), h('td', null, x.text)))))), { class: 'wide' }),
    section('builds.talents', 'Every talent, in plain words', () => [
      h('div', { class: 'choice', role: 'group', 'aria-label': 'Talent tree' }, c.trees.map(t => h('button', { id: `tree-${t.id}`, 'aria-pressed': String(t === tree), onclick: () => open(t.id) }, t.name))),
      h('p', { class: 'note' }, 'Each text describes the talent with every point in it. The level is the earliest you can reach it, if all your points go into this tree.'),
      rows.map(r => [h('h3', null, from(opensAt({ row: r }), level)), h('ul', { class: 'tiles folds' }, tree.talents.filter(t => t.row === r).map(row))])], { class: 'wide', testid: 'talents' }),
    section('builds.unknown', 'Good to know about these numbers', () => list(c.unknown), { class: 'wide' })),
  h('p', { class: 'note' }, `Checked ${BUILDS.checkedAt}. If a tooltip in the game says something else, trust the tooltip. Sources: `, links(c.sources), '.')];
}

function duoGuide(d: Duo) {
  const guides = d.classes.map(id => BUILDS.classes.find(c => c.id === id)!), levels = d.characters.map(levelOf);
  const direction = (i: number, id: string) => guides[i]!.directions.find(x => x.id === id)!.name;
  // A level counts as reached only when both of them have.
  const both = levels.some(l => l === null) ? null : Math.min(...levels as number[]);
  return [h('div', { class: 'columns' },
    section('duo.intro', d.title, () => h('p', null, d.intro), { open: true, class: 'wide' }),
    section('duo.pairs', 'Ways to play together', () => [h('p', null, d.pairsNote),
      h('ul', { class: 'tiles folds' }, d.pairs.map(p => card(`pair.${d.id}.${p.name}`, p.name, () => [p.picks.map((id, i) => h('small', null, `${d.names[i]}: ${direction(i, id)}`)), h('p', null, p.how), tradeOff(p)])))], { open: true, class: 'wide', testid: 'pairs' }),
    d.gives.map(g => section(`duo.${g.who}`, g.who, () => named(g.items))),
    section('duo.fight', 'A fight, step by step', () => [h('ol', null, d.pull.map(x => h('li', null, x))), h('p', { class: 'note' }, d.pullNote)]),
    section('duo.agree', 'Agree on these', () => named(d.agree)),
    section('duo.talents', 'Talents your friend will notice', () => h('ul', null, d.talents.map(t => {
      const i = d.names.indexOf(t.who), found = findTalent(guides[i]!, t.name)!;
      return h('li', null, h('b', null, t.name), ' ', from(opensAt(found.talent), levels[i]!), h('small', null, `${t.who}, ${found.tree.name}`), h('p', null, t.why));
    })), { testid: 'duo-talents' }),
    section('duo.levels', 'What changes as you level', () => h('ul', { class: 'tiles folds' }, d.levels.map(l => card(`duo-level.${d.id}.${l.level}`, from(l.level, both), () => [h('p', null, l.both),
      l.each.map((text, i) => text && h('small', null, `${d.names[i]}: ${text}`))]))), { class: 'wide', testid: 'duo-levels' }),
    section('duo.unknown', 'What nobody has confirmed yet', () => list(d.unknown), { class: 'wide' })),
  h('p', { class: 'note' }, `Checked ${d.checkedAt}. “From Classic” means nobody has confirmed that part for Forever yet. Sources: `, links(d.sources), '.')];
}
