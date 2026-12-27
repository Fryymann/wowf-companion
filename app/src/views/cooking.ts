import { cookingSkill, cookingSteps, matches, type Food } from '../../../shared/src/guides.ts';
import { dialog, h } from '../dom.ts';
import { card, section } from '../fold.ts';
import { COOKING, links, PLANS, search } from '../guides.ts';
import { canEdit, changed, isPending, sections, state, tap } from '../store.ts';

let find = '';
const food = (id: number) => COOKING.foods.find(f => f.id === id)!;
const list = (ids: number[]) => ids.map(id => `${food(id).name} (${food(id).skill})`).join(', ') || 'None worth it here';
const row = (f: Food) => h('li', null, h('b', null, f.name), h('small', null, [f.buff && `+${f.buff}`, `Cooking ${f.skill}`, f.level > 5 && `eat at level ${f.level}`].filter(Boolean).join(' · ')));

export function cookingView(id: string) {
  const c = state.characters.get(id);
  if (!c) return [h('p', { class: 'empty' }, 'Choose a character.')];
  const skill = cookingSkill(sections(id)), plan = PLANS.get(id);
  const best = plan?.cooking.foods.map(food) ?? COOKING.foods.filter(f => f.keep);
  const found = COOKING.foods.filter(f => matches(find, f.name, f.buff, f.learn, f.where, ...f.ingredients.map(i => i[1])));

  return [
    h('header', { class: 'hero' }, h('div', null, h('h1', null, 'Cooking'), h('p', null, c.name)),
      h('div', { class: 'level' }, h('span', { 'data-testid': 'cooking', class: isPending(id, 'sheet', 'skill.Cooking') && 'pending' }, h('small', null, 'Cooking'), skill ? `${skill[0]} / ${skill[1]}` : 'Unknown'),
        canEdit(id) && h('button', { id: 'cooking-edit', class: 'plain', onclick: () => edit(id, skill) }, 'Update'))),
    h('div', { class: 'columns' },
      section('cooking.next', 'What to cook next', () => h('ol', null, cookingSteps(COOKING, plan, skill).map(s => h('li', null, s))), { open: true, testid: 'cooking-next' }),
      section('cooking.keep', 'Food worth keeping', () => [h('p', null, 'Eat one before a dungeon or a hard quest. It lasts 15 minutes.'), h('ul', null, best.map(row))], { open: true }),
      section('cooking.stages', 'What to cook at each skill', () => [h('div', { class: 'scroll' }, h('table', { class: 'plain' },
        h('thead', null, h('tr', null, ['Skill', 'From things you kill', 'From fish', 'Tip'].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', null, COOKING.stages.map(s => h('tr', { class: skill && skill[0] >= s.from && skill[0] < s.to && 'now' }, h('th', { scope: 'row' }, `${s.from}–${s.to}`), h('td', null, list(s.meat)), h('td', null, list(s.fish)), h('td', null, s.tip)))))),
        h('h3', null, 'When your skill stops going up'), h('ul', null, COOKING.ranks.map(r => h('li', null, h('b', null, `${r.name}, up to ${r.cap}`), h('small', null, r.need))))], { class: 'wide' }),
      section('cooking.recipes', 'Recipes', () => [search('recipe-search', 'Find a recipe, an ingredient or a zone', 'Boar Ribs, Agility or Westfall', find, t => { find = t; changed(); }),
        h('p', { class: 'empty', role: 'status' }, `${found.length} of ${COOKING.foods.length} recipes`),
        h('ul', { class: 'tiles folds', 'data-testid': 'recipes' }, found.map(f => card(`food.${f.id}`, f.name, () => [f.keep && h('em', null, 'Worth keeping'),
          h('small', null, `Cooking ${f.skill}. Easy points until ${f.yellow}, none from ${f.grey}.`), h('small', null, f.ingredients.map(([n, x]) => `${n} ${x}`).join(', ')),
          f.buff && h('small', null, `+${f.buff}${f.level > 1 ? `, from level ${f.level}` : ''}`), h('small', null, f.learn), h('small', null, f.where)])))], { class: 'wide', testid: 'cooking-recipes', during: find }),
      section('cooking.trainers', 'Trainers', () => h('ul', null, COOKING.trainers.map(t => h('li', null, h('b', null, t.name), h('small', null, `${t.zone} · ${t.where}`))))),
      section('cooking.tips', 'Good to know', () => h('ul', null, COOKING.tips.map(t => h('li', null, t))))),
    h('p', { class: 'note' }, `Checked ${COOKING.checkedAt}. Sources: `, links(Object.values(COOKING.sources)), '. Where ingredients drop is based on Classic, so a place can differ in Forever.'),
  ];
}

function edit(id: string, skill: [number, number] | null) {
  const rank = h('input', { id: 'cooking-rank', type: 'number', min: 1, max: 300, inputmode: 'numeric', value: skill?.[0] ?? '' });
  const cap = h('select', { id: 'cooking-cap' }, COOKING.ranks.map(r => h('option', { value: r.cap, selected: r.cap === (skill?.[1] ?? 75) }, `${r.cap} (${r.name})`)));
  const problem = h('p', { role: 'alert' });
  dialog('Update Cooking', [h('label', null, 'Skill now', rank), h('label', null, 'Highest you can reach', cap), problem], close => [
    h('button', { onclick: close }, 'Cancel'),
    h('button', { class: 'primary', onclick: () => {
      const now = Number(rank.value), most = Number(cap.value);
      if (!Number.isInteger(now) || now < 1 || now > most) { problem.textContent = `Enter a whole number from 1 to ${most}.`; return; }
      void tap(id, { section: 'sheet', key: 'skill.Cooking', value: [now, most] });
      close();
    } }, 'Save')]);
}
