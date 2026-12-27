import { findTalent, opensAt, talentPoints, type ClassBuilds, type Duo, type Named, type Talent } from '../../../shared/src/builds.ts';
import { h } from '../dom.ts';
import { BUILDS, DUO, links } from '../guides.ts';
import { changed, sections, state } from '../store.ts';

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
  const cls = BUILDS.classes.find(x => x.id === guide);
  const choice = (key: string, name: string) => h('button', { id: `builds-${key}`, 'aria-pressed': String(key === guide), onclick: () => pick({ guide: key, tree: undefined }) }, name);
  return [
    h('header', { class: 'hero' }, h('div', null, h('h1', null, 'Builds'), h('p', null, 'What each class can become, so you can choose for yourself.'))),
    h('section', { class: 'card filters' }, h('div', { class: 'choice', role: 'group', 'aria-label': 'Show the guide for' }, BUILDS.classes.map(x => choice(x.id, x.name)), choice('duo', DUO.name)),
      c && !own && guide !== 'duo' && h('p', { class: 'empty' }, `There is no guide for a ${c.class} yet.`)),
    ...(cls ? classGuide(cls, cls === own ? levelOf(id) : null, picked.tree, tree => pick({ tree })) : duoGuide(DUO)),
  ];
}

function classGuide(c: ClassBuilds, level: number | null, wanted: string | undefined, open: (tree: string) => void) {
  const tree = c.trees.find(t => t.id === wanted) ?? c.trees[0]!, points = level === null ? 0 : talentPoints(level);
  const row = (t: Talent) => h('li', null, h('b', null, t.name), h('small', null, `${t.ranks} ${t.ranks === 1 ? 'point' : 'points'}${t.needs ? `. Needs ${t.needs} first` : ''}`), h('p', null, t.text));
  const rows = [...new Set(tree.talents.map(t => t.row))].sort((a, b) => a - b);
  return [h('div', { class: 'columns' },
    h('section', { class: 'card' }, h('h2', null, `What a ${c.name} can be`), h('p', null, c.intro),
      h('dl', { 'data-testid': 'questions' }, c.questions.map(q => [h('dt', { class: 'words' }, q.like), h('dd', null, `Look at ${q.look}.`)]))),
    h('section', { class: 'card' }, h('h2', null, 'Do this first, whatever you choose'), named(c.start)),
    h('section', { class: 'card' }, h('h2', null, 'How talents work'), level !== null && h('p', { 'data-testid': 'points' }, `At level ${level} you have ${points} talent ${points === 1 ? 'point' : 'points'} in all.`), list(BUILDS.talents), h('p', null, BUILDS.reset)),
    h('section', { class: 'card wide', 'data-testid': 'directions' }, h('h2', null, 'Directions you can take'), h('p', null, 'None of these is the right answer. Each one gives something up.'),
      h('ul', { class: 'tiles two' }, c.directions.map(d => h('li', { 'data-direction': d.id }, h('b', null, d.name), h('p', null, d.feel), tradeOff(d),
        h('h3', null, 'Talents that shape it'), h('ul', { class: 'talents' }, d.key.map(k => h('li', null, k, ' ', from(opensAt(findTalent(c, k)!.talent), level)))),
        h('h3', null, 'Gear to look for'), h('p', null, d.gear))))),
    h('section', { class: 'card', 'data-testid': 'keep-open' }, h('h2', null, 'Not sure yet? Start here'), h('p', null, 'These stay useful in most directions, so they are safe first points.'),
      h('ul', null, c.keepOpen.map(k => { const { talent, tree: t } = findTalent(c, k.talent)!; return h('li', null, h('b', null, k.talent), ' ', from(opensAt(talent), level), h('small', null, `${t.name}, ${talent.ranks} points`), h('p', null, k.why)); })), h('p', { class: 'note' }, c.keepOpenNote)),
    h('section', { class: 'card' }, h('h2', null, 'Mixing trees'), list(c.mixes)),
    c.extra.map(x => h('section', { class: 'card' }, h('h2', null, x.title), named(x.items))),
    h('section', { class: 'card wide' }, h('h2', null, 'What you learn without talents'), h('div', { class: 'scroll' }, h('table', { class: 'plain' }, h('tbody', null, c.learn.map(x => h('tr', null, h('th', { scope: 'row' }, `Level ${x.level}`), h('td', null, x.text))))))),
    h('section', { class: 'card wide', 'data-testid': 'talents' }, h('h2', null, 'Every talent, in plain words'),
      h('div', { class: 'choice', role: 'group', 'aria-label': 'Talent tree' }, c.trees.map(t => h('button', { id: `tree-${t.id}`, 'aria-pressed': String(t === tree), onclick: () => open(t.id) }, t.name))),
      h('p', { class: 'note' }, 'Each text describes the talent with every point in it. The level is the earliest you can reach it, if all your points go into this tree.'),
      rows.map(r => [h('h3', null, from(opensAt({ row: r }), level)), h('ul', { class: 'tiles' }, tree.talents.filter(t => t.row === r).map(row))])),
    h('section', { class: 'card wide' }, h('h2', null, 'Good to know about these numbers'), list(c.unknown))),
  h('p', { class: 'note' }, `Checked ${BUILDS.checkedAt}. If a tooltip in the game says something else, trust the tooltip. Sources: `, links(c.sources), '.')];
}

function duoGuide(d: Duo) {
  const [shaman, hunter] = d.characters.map(id => { const cls = state.characters.get(id)?.class; return BUILDS.classes.find(c => c.name === cls); });
  const one = shaman ?? BUILDS.classes[0]!, two = hunter ?? BUILDS.classes[1]!;
  const direction = (c: ClassBuilds, id: string) => c.directions.find(x => x.id === id)!.name;
  const [toki, philip] = d.characters.map(levelOf);
  // A level counts as reached only when both of them have.
  const both = toki == null || philip == null ? null : Math.min(toki, philip);
  return [h('div', { class: 'columns' },
    h('section', { class: 'card wide' }, h('h2', null, 'Two dwarves, one team'), h('p', null, d.intro)),
    h('section', { class: 'card wide', 'data-testid': 'pairs' }, h('h2', null, 'Ways to play together'), h('p', null, 'Five ideas, not five rules. You can change your mind between fights, because the talents only make one of them stronger.'),
      h('ul', { class: 'tiles' }, d.pairs.map(p => h('li', null, h('b', null, p.name), h('small', null, `Toki: ${direction(one, p.toki)}`), h('small', null, `Philip: ${direction(two, p.philip)}`), h('p', null, p.how), tradeOff(p))))),
    d.gives.map(g => h('section', { class: 'card' }, h('h2', null, g.who), named(g.items))),
    h('section', { class: 'card' }, h('h2', null, 'A fight, step by step'), h('ol', null, d.pull.map(x => h('li', null, x))), h('p', { class: 'note' }, d.pullNote)),
    h('section', { class: 'card' }, h('h2', null, 'Agree on these'), named(d.agree)),
    h('section', { class: 'card', 'data-testid': 'duo-talents' }, h('h2', null, 'Talents your friend will notice'), h('ul', null, d.talents.map(t => {
      const c = t.who === 'Toki' ? one : two, found = findTalent(c, t.name)!;
      return h('li', null, h('b', null, t.name), ' ', from(opensAt(found.talent), t.who === 'Toki' ? toki ?? null : philip ?? null), h('small', null, `${t.who}, ${found.tree.name}`), h('p', null, t.why));
    }))),
    h('section', { class: 'card wide', 'data-testid': 'duo-levels' }, h('h2', null, 'What changes as you level'), h('ul', { class: 'tiles' }, d.levels.map(l => h('li', null, from(l.level, both), h('p', null, l.both),
      h('small', null, `Toki: ${l.toki}`), l.philip && h('small', null, `Philip: ${l.philip}`))))),
    h('section', { class: 'card wide' }, h('h2', null, 'What nobody has confirmed yet'), list(d.unknown))),
  h('p', { class: 'note' }, `Checked ${d.checkedAt}. “From Classic” means nobody has confirmed that part for Forever yet. Sources: `, links(d.sources), '.')];
}
