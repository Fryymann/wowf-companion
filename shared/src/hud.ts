import type { Cooking, Plan } from './guides.ts';
import { chaseList, difficulty, marked, professionSkill, shopping, type Profession, type Recipe } from './professions.ts';
import type { Sections } from './types.ts';

/** Something worth picking up in a zone. `need` is the gathering skill it takes, when this character is still below it. */
export interface Find { name: string; where: string; uses: { name: string; status: 'known' | 'wanted' | 'next' }[]; skill?: string; need?: number; have?: number | null }
/** Where things are found, by zone and then by name. */
export type Finds = Record<string, Record<string, string>>;

const RANK = { known: 0, wanted: 1, next: 2 };
/** How far above the skill a recipe may be and still be worth gathering for. */
const SOON = 15;

/** What to look for in a zone, for every profession this character has. Things needed by a recipe they already know come first. */
export function findsIn(zone: string, s: Sections, plan: Plan | undefined, all: Profession[], cooking: Cooking, finds: Finds): Find[] {
  const here = finds[zone] ?? {}, out = new Map<string, Find>();
  const learned = marked(s.goals, 'learned'), wanted = marked(s.goals, 'wanted');
  const gather = { herb: professionSkill(s, 'Herbalism')?.[0] ?? null, mine: professionSkill(s, 'Mining')?.[0] ?? null };
  const add = (name: string, use: Find['uses'][number], extra: Partial<Find> = {}) => {
    const f = out.get(name) ?? { name, where: here[name]!, uses: [], ...extra };
    if (!f.uses.some(u => u.name === use.name)) f.uses.push(use);
    out.set(name, f);
  };
  for (const p of all) {
    const skill = professionSkill(s, p.name), own = plan?.professions?.find(x => x.id === p.id);
    if (!skill && !own) continue;
    const rank = skill?.[0] ?? null, using = new Set(own?.use.map(u => u.recipe)), chase = new Set(chaseList(p, own, wanted, learned).map(c => c.recipe.id));
    const status = (r: Recipe) => {
      if (learned.has(r.id)) return using.has(r.id) || rank === null || difficulty(r, rank) !== 'grey' ? 'known' as const : null;
      if (wanted.has(r.id)) return 'wanted' as const;
      if (rank !== null && r.skill > rank + SOON) return null;
      return using.has(r.id) || chase.has(r.id) ? 'next' as const : null;
    };
    for (const r of p.recipes) {
      const as = status(r);
      if (!as) continue;
      for (const [, name] of shopping(p, r, 1)) {
        const i = p.ingredients[name];
        if (!(name in here) || !i || i.vendor) continue;
        const [what, need, have] = i.herb ? ['Herbalism', i.herb, gather.herb] as const : i.mine ? ['Mining', i.mine, gather.mine] as const : [];
        add(name, { name: r.name, status: as }, need && (have === null || have! < need) ? { skill: what!, need, have: have ?? null } : {});
      }
    }
  }
  const cook = professionSkill(s, 'Cooking')?.[0];
  if (cook !== undefined) for (const f of cooking.foods) {
    if (f.skill > cook || (f.grey <= cook + 20 && !plan?.cooking.foods.includes(f.id))) continue;
    for (const [, name] of f.ingredients) if (name in here) add(name, { name: `${f.name}${f.buff ? ` (${f.buff})` : ''}`, status: 'known' });
  }
  for (const f of out.values()) f.uses.sort((a, b) => RANK[a.status] - RANK[b.status]);
  return [...out.values()].sort((a, b) => Number(!!a.need) - Number(!!b.need) || RANK[a.uses[0]!.status] - RANK[b.uses[0]!.status] || b.uses.length - a.uses.length);
}

/** What one character can make for the other: what the guide suggests for them, known recipes first. */
export function makesFor(partner: string, s: Sections, plan: Plan | undefined, all: Profession[]): { recipe: Recipe; profession: string; why: string; status: 'known' | 'learn' | 'later' | 'unknown' }[] {
  const learned = marked(s.goals, 'learned'), order = { known: 0, learn: 1, later: 2, unknown: 3 };
  return (plan?.professions ?? []).flatMap(own => {
    const p = all.find(x => x.id === own.id)!, rank = professionSkill(s, p.name)?.[0] ?? null;
    const forThem = [...own.use.filter(u => u.who.includes(partner) || /both|everyone/i.test(u.who)), ...own.chase.filter(c => c.why.includes(partner))];
    return [...new Map(forThem.map(x => [x.recipe, x.why]))].map(([id, why]) => {
      const recipe = p.recipes.find(r => r.id === id)!;
      return { recipe, profession: p.name, why, status: learned.has(id) ? 'known' as const : rank === null ? 'unknown' as const : rank >= recipe.skill ? 'learn' as const : 'later' as const };
    });
  }).sort((a, b) => order[a.status] - order[b.status] || a.recipe.skill - b.recipe.skill);
}
