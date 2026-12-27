import { matches } from '../../../shared/src/guides.ts';
import { merge } from '../../../shared/src/merge.ts';
import { chaseList, difficulty, marked, nextSteps, professionSkill, shopping, type Difficulty, type Ingredient, type Profession, type Recipe, type Skill, type Step } from '../../../shared/src/professions.ts';
import { dialog, h } from '../dom.ts';
import { card, section } from '../fold.ts';
import { links, PLANS, PROFESSIONS, search } from '../guides.ts';
import { canEdit, changed, isPending, newId, sections, state, tap } from '../store.ts';
import { review } from './updates.ts';

let find = '';
/** The guide last opened for each character. */
const open = new Map<string, string>();
const POINTS: Record<Difficulty, string> = { locked: '', orange: 'Always a point', yellow: 'Usually a point', green: 'Rarely a point', grey: 'No more points' };
const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`);

export function professionsView(id: string) {
  const c = state.characters.get(id);
  if (!c) return [h('p', { class: 'empty' }, 'Choose a character.')];
  const s = sections(id), plans = PLANS.get(id)?.professions ?? [];
  const first = plans[0]?.id ?? PROFESSIONS.find(x => professionSkill(s, x.name))?.id ?? PROFESSIONS[0]!.id;
  const p = PROFESSIONS.find(x => x.id === (open.get(id) ?? first))!, plan = plans.find(x => x.id === p.id);
  const skill = professionSkill(s, p.name), rank = skill?.[0] ?? null, gather: Gather = { herb: professionSkill(s, 'Herbalism')?.[0] ?? null, mine: professionSkill(s, 'Mining')?.[0] ?? null };
  const gathering = p.partner ? professionSkill(s, p.partner) : null;
  const learned = marked(s.goals, 'learned'), wanted = marked(s.goals, 'wanted');
  const level = typeof s.sheet?.level?.value === 'number' ? s.sheet.level.value : null;
  const recipe = (r: number) => p.recipes.find(x => x.id === r)!;
  const steps = skill && nextSteps(p, skill, learned, level);
  const chase = chaseList(p, plan, wanted, learned);
  const usable = plan?.use.map(u => ({ ...u, recipe: recipe(u.recipe) })) ?? [];
  const sell = p.sell.map(x => ({ ...x, recipe: recipe(x.recipe) })).filter(x => rank === null || x.recipe.skill <= rank + 40 || learned.has(x.recipe.id));
  const found = p.recipes.filter(r => matches(find, r.name, r.effect, r.learn.text, ...r.ingredients.map(i => i[1])));
  const parts = Object.entries(p.ingredients).filter(([name, i]) => matches(find, name, i.get) || (find.trim() && found.some(r => r.ingredients.some(x => x[1] === name))));

  const ready = (r: Recipe) => h('span', { class: `tag${learned.has(r.id) || (rank !== null && rank >= r.skill) ? ' fits' : ''}` },
    learned.has(r.id) ? 'You know it' : rank !== null && rank >= r.skill ? 'Ready to learn' : `At ${p.name} ${r.skill}`);
  /** The tag stays in view while the card is closed, so nobody has to open each one to find what they can learn. */
  const titled = (r: Recipe) => [h('span', null, r.name), ' ', ready(r)];
  const mark = (r: Recipe, where: string) => {
    if (!canEdit(id)) return null;
    const button = (as: 'wanted' | 'learned', on: boolean, label: string) => h('button', { id: `${where}-${as}-${r.id}`, 'aria-pressed': String(on), 'aria-label': `${label}: ${r.name}`,
      onclick: () => void tap(id, { section: 'goals', key: `recipe.${r.id}`, value: on ? null : as }) }, label);
    return h('div', { class: `actions${isPending(id, 'goals', `recipe.${r.id}`) ? ' pending' : ''}` }, !learned.has(r.id) && button('wanted', wanted.has(r.id), 'Want it'), button('learned', learned.has(r.id), 'I know it'));
  };
  const use = (r: Recipe) => [r.effect, r.level > 1 && `use from level ${r.level}`].filter(Boolean).join(', ');
  const materials = (need: [number, string][]) => h('ul', { class: 'materials' }, need.map(([n, name]) => h('li', null, h('b', null, `${n} ${name}`), h('small', null, source(p.ingredients[name], gather)))));

  const snapshot = PLANS.get(id)?.snapshot;
  // A fact the player chose to keep stays a conflict, so conflicts alone do not bring the offer back.
  const news = snapshot && canEdit(id) ? merge(s, snapshot).applied.length : 0;

  return [
    h('header', { class: 'hero' }, h('div', null, h('h1', null, p.name), h('p', null, c.name)),
      h('div', { class: 'level' }, h('span', { 'data-testid': 'profession', class: isPending(id, 'sheet', `skill.${p.name}`) && 'pending' }, h('small', null, p.name), skill ? `${skill[0]} / ${skill[1]}` : 'Unknown'),
        canEdit(id) && h('button', { id: 'profession-edit', class: 'plain', onclick: () => edit(id, p, skill) }, 'Update'))),
    h('div', { class: 'choice filters', role: 'group', 'aria-label': 'Profession' }, PROFESSIONS.map(x => h('button', { id: `profession-${x.id}`, 'aria-pressed': String(x === p), onclick: () => { open.set(id, x.id); find = ''; changed(); } }, x.name))),
    // A new ID each time, so facts that were undone can be saved again.
    snapshot && news > 0 && h('div', { class: 'message filters', 'data-testid': 'snapshot' }, h('p', null, `Your screenshots have ${news} ${news === 1 ? 'fact' : 'facts'} that ${news === 1 ? 'is' : 'are'} not saved yet. Check them, then save them all at once.`),
      h('button', { id: 'snapshot', class: 'primary', onclick: () => review({ ...snapshot, id: newId() }) }, 'Check and save')),
    h('div', { class: 'columns' },
      section('professions.next', 'What to make next', () => [plan?.note && !skill && h('p', { class: 'note' }, plan.note),
        steps ? steps.length ? steps.map(x => stepView(p, x, materials)) : h('p', null, skill[0] >= 300 ? 'You have reached the top.' : `This guide has nothing for ${skill[0]}.`)
          : h('p', null, `This ${p.name} skill is not recorded, so there is no next step yet. ${canEdit(id) ? 'Press Update to enter it. ' : ''}“What to make at each skill” covers the whole way.`),
        gathering && gathering[0] >= gathering[1] && gathering[1] > 0 && gathering[1] < 300 && h('p', { class: 'note' }, `${p.partner} is at its limit of ${gathering[1]}. Learn the next rank from a ${p.partner} trainer to keep gaining points.`)], { open: true, testid: 'profession-next' }),
      usable.length > 0 && section('professions.use', 'Make these to use', () => h('ul', null, usable.map(u => h('li', null, h('b', null, u.recipe.name), ' ', ready(u.recipe),
        h('small', null, `For: ${u.who}. ${use(u.recipe)}.`), h('small', null, u.why)))), { open: true, testid: 'use' }),
      chase.length > 0 && section('professions.chase', 'Recipes to chase', () => [h('p', null, 'Suggestions, best first. Press one to open it. Mark any recipe with Want it and it joins this list.'),
        h('ul', { class: 'tiles folds' }, chase.map(({ recipe: r, why }) => card(`chase.${r.id}`, titled(r), () => [h('small', null, `${use(r)}.${r.binds ? ' Only the player who makes it can use it.' : ''}`), why && h('p', null, why),
          h('h3', null, 'Where to get the recipe'), h('p', null, r.learn.text), h('h3', null, 'What it takes'), materials(r.ingredients), mark(r, 'chase')])))], { open: true, class: 'wide', testid: 'chase' }),
      section('professions.sell', 'What to make for money', () => [h('ul', { class: 'tiles folds' }, sell.map(x => card(`sell.${x.recipe.id}`, titled(x.recipe), () => [
        h('small', null, x.recipe.ingredients.map(([n, name]) => `${n} ${name}`).join(', ')), h('p', null, x.why), h('small', null, `Check first: ${x.check}`)]))),
        h('h3', null, 'Before you make a batch'), h('ul', null, p.sellTips.map(t => h('li', null, t)))], { class: 'wide', testid: 'sell' }),
      section('professions.stages', 'What to make at each skill', () => [h('div', { class: 'scroll' }, h('table', { class: 'plain' },
        h('thead', null, h('tr', null, ['Skill', 'Make', 'Tip'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', null, p.stages.map(x => h('tr', { class: rank !== null && rank >= x.from && rank < x.to && 'now' }, h('th', { scope: 'row' }, `${x.from}–${x.to}`), h('td', null, x.make.map(i => `${recipe(i).name} (${recipe(i).skill})`).join(', ')), h('td', null, x.tip)))))),
        h('h3', null, 'When your skill stops going up'), h('ul', null, p.ranks.map(r => h('li', null, h('b', null, `${r.name}, up to ${r.cap}`), h('small', null, r.need))))], { class: 'wide' }),
      section('professions.recipes', 'All recipes in this guide', () => [search('profession-search', 'Find a recipe, an ingredient or a zone', p.hint, find, t => { find = t; changed(); }),
        h('p', { class: 'empty', role: 'status' }, `${found.length} of ${p.recipes.length} recipes, ${parts.length} ingredients`),
        h('ul', { class: 'tiles folds', 'data-testid': 'recipes' }, found.map(r => card(`recipe.${r.id}`, titled(r), () => [
          h('small', null, `${use(r)}.${r.binds ? ' Only the player who makes it can use it.' : ''}`),
          h('small', null, `${p.name} ${r.skill}${r.skillFrom ? ' (from a guide)' : ''}. ${r.grey > r.skill ? `${r.yellow > r.skill ? `Easy points until ${r.yellow}, none` : 'Not always a point, and none'} from ${r.grey}.` : 'It never gives points.'}${rank !== null && rank >= r.skill && r.grey > r.skill ? ` At ${rank}: ${POINTS[difficulty(r, rank)].toLowerCase()}.` : ''}`),
          h('small', null, `${r.ingredients.map(([n, x]) => `${n} ${x}`).join(', ')}${r.makes > 1 ? `. Makes ${r.makes}` : ''}${r.tools ? `. Needs ${r.tools.join(', ')}` : ''}`), h('small', null, r.learn.text), mark(r, 'all')]))),
        h('h3', null, 'Where to get ingredients'), h('ul', { class: 'tiles folds', 'data-testid': 'ingredients' }, parts.map(([name, i]) => card(`ingredient.${name}`, name, () => h('small', null, source(i, gather)))))], { class: 'wide', testid: 'all-recipes', during: find }),
      section('professions.trainers', 'Trainers', () => h('ul', null, p.trainers.map(t => h('li', null, h('b', null, t.name), h('small', null, `Teaches ${t.rank} · ${t.zone} · ${t.where}`))))),
      section('professions.tips', 'Good to know', () => h('ul', null, p.tips.map(t => h('li', null, t))))),
    h('p', { class: 'note' }, `Checked ${p.checkedAt}. Sources: `, links(Object.values(p.sources)), '. “From Classic” means nobody has confirmed that part for Forever yet.'),
  ];
}

type Gather = { herb: number | null; mine: number | null };
/** Where an ingredient comes from, and whether this character can gather it. An unknown skill says only what it takes. */
function source(i: Ingredient | undefined, have: Gather) {
  if (!i) return '';
  const takes = (skill: string, at: number | undefined, now: number | null) => at && `${skill} ${at}${now === null ? '' : now >= at ? ', so you can gather it' : `, and you have ${now}`}.`;
  return [takes('Herbalism', i.herb, have.herb), takes('Mining', i.mine, have.mine), i.get, i.classic && '(From Classic.)'].filter(Boolean).join(' ');
}

function stepView(p: Profession, { rank, blocked, make }: Step, materials: (need: [number, string][]) => Node) {
  if (rank) return h('div', { class: 'step' }, h('p', null, h('b', null, blocked ? `Reach level ${rank.level}, then learn ${rank.name} ${p.name}` : `Learn ${rank.name} ${p.name}`)), h('small', null, `${rank.need}${rank.skill ? ` It raises your limit to ${rank.cap}.` : ''}`));
  if (!make) return null;
  const { recipe: r, until, crafts, sure, known, others } = make;
  return h('div', { class: 'step' }, h('p', null, h('b', null, `Make ${r.name} until ${until}`)),
    h('small', null, `${sure ? `${crafts} of them, because each one gives a point` : `At least ${crafts}, because not every one gives a point`}.${known ? '' : ` ${r.learn.text}`}`),
    r.tools && h('small', null, `You need: ${r.tools.join(', ')}.`),
    h('h3', null, `What to gather for ${sure ? '' : 'at least '}${crafts}`), materials(shopping(p, r, crafts)),
    others.length > 0 && h('small', null, `${list(others.map(o => o.name))} would work too.`));
}

function edit(id: string, p: Profession, skill: Skill | null) {
  const rank = h('input', { id: 'profession-rank', type: 'number', min: 1, max: 300, inputmode: 'numeric', value: skill?.[0] ?? '' });
  const cap = h('select', { id: 'profession-cap' }, p.ranks.map(r => h('option', { value: r.cap, selected: r.cap === (skill?.[1] ?? 75) }, `${r.cap} (${r.name})`)));
  const problem = h('p', { role: 'alert' });
  dialog(`Update ${p.name}`, [h('label', null, 'Skill now', rank), h('label', null, 'Highest you can reach', cap), problem], close => [
    h('button', { onclick: close }, 'Cancel'),
    h('button', { class: 'primary', onclick: () => {
      const now = Number(rank.value), most = Number(cap.value);
      if (!Number.isInteger(now) || now < 1 || now > most) { problem.textContent = `Enter a whole number from 1 to ${most}.`; return; }
      void tap(id, { section: 'sheet', key: `skill.${p.name}`, value: [now, most] });
      close();
    } }, 'Save')]);
}
