import { fishIn, type Fishing } from './fishing.ts';
import type { Cooking, Link, Plan } from './guides.ts';
import { chaseList, difficulty, marked, professionSkill, shopping, type Profession, type Recipe } from './professions.ts';
import type { Sections } from './types.ts';

/** Something worth picking up in a zone. `need` is the gathering skill it takes, when this character is still below it. */
export interface Find { name: string; where: string; uses: { name: string; /** `skill` is for food: they have the Cooking for it, but the app has no record of which cooking recipes anyone learned. */ status: 'known' | 'wanted' | 'next' | 'skill'; /** Suggested for this character or marked by the player. */ pick: boolean }[]; skill?: string; need?: number; have?: number;
  /** True when only Classic sources put it in this zone. */
  classic?: boolean }
/** Where things are found. `zones` gives a spot for each thing by zone, empty when no source names one. `levels` are drops that depend on how strong the creatures are, and `skill` is what it takes to get them. */
export interface Finds {
  checkedAt: string; sources: Link[]; zones: Record<string, Record<string, string>>; classic: Record<string, string[]>;
  levels: { name: string; from: number; to: number; where: string; skill?: string }[];
}

const RANK = { known: 0, wanted: 1, next: 2, skill: 3 };
/** Suggested recipes first, then others they know, then food, which they may not know how to make. */
const byUse = (a: Find['uses'][number], b: Find['uses'][number]) => Number(a.status === 'skill') - Number(b.status === 'skill') || Number(b.pick) - Number(a.pick) || RANK[a.status] - RANK[b.status];
/** How far above the skill a recipe may be and still be worth gathering for. */
const SOON = 15;
/** How many levels a zone has to share with a drop before it counts. At the edges too few creatures have it. */
const SHARED = 3;

export type Place = { id: string; minLevel: number; maxLevel: number };
/** Everything listed for a zone, with its spot. Drops by level are left out for someone without the skill to get them. */
export function placesIn(zone: Place, s: Sections, finds: Finds): Record<string, string> {
  const byLevel = finds.levels.filter(l => Math.min(l.to, zone.maxLevel) - Math.max(l.from, zone.minLevel) >= SHARED && (!l.skill || professionSkill(s, l.skill)));
  return { ...Object.fromEntries(byLevel.map(l => [l.name, l.where])), ...finds.zones[zone.id] };
}

/** What to look for in a zone, for every profession this character has. Things only needed for food come after things for recipes, because nobody's cooking recipes are recorded. */
export function findsIn(zone: Place, s: Sections, plan: Plan | undefined, all: Profession[], cooking: Cooking, finds: Finds, fishing?: Fishing): Find[] {
  // Fish show only for someone who has Fishing.
  const rod = professionSkill(s, 'Fishing')?.[0], fish = fishing && rod !== undefined ? fishIn(fishing, zone) : {};
  const here = { ...placesIn(zone, s, finds), ...Object.fromEntries(Object.entries(fish).map(([name, x]) => [name, x.where])) }, classic = new Set(finds.classic[zone.id]), out = new Map<string, Find>();
  const learned = marked(s.goals, 'learned'), wanted = marked(s.goals, 'wanted');
  const gather = { herb: professionSkill(s, 'Herbalism')?.[0] ?? null, mine: professionSkill(s, 'Mining')?.[0] ?? null };
  // One profession may leave out the skill that another one gives, such as the Mining for a Silver Bar.
  const takes = new Map(all.flatMap(p => Object.entries(p.ingredients).flatMap(([name, i]) => (i.herb ? [[name, ['Herbalism', i.herb, gather.herb]]] : i.mine ? [[name, ['Mining', i.mine, gather.mine]]] : []) as [string, readonly [string, number, number | null]][])));
  for (const [name, x] of Object.entries(fish)) takes.set(name, ['Fishing', x.at, rod!]);
  const add = (name: string, use: Find['uses'][number], extra: Partial<Find> = {}) => {
    const f = out.get(name) ?? { name, where: here[name]!, uses: [], ...(classic.has(name) && { classic: true }), ...extra };
    if (!f.uses.some(u => u.name === use.name)) f.uses.push(use);
    out.set(name, f);
  };
  /** What this character still lacks to get it. */
  const short = (take: readonly [string, number, number | null] | undefined): Partial<Find> => (take && take[2]! < take[1] ? { skill: take[0], need: take[1], have: take[2]! } : {});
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
        const take = takes.get(name);
        // Someone without the gathering skill cannot pick it up at all, so it is not worth a line.
        if (!(name in here) || p.ingredients[name]?.vendor || (take && take[2] === null)) continue;
        add(name, { name: r.name, status: as, pick: as === 'wanted' || using.has(r.id) || chase.has(r.id) }, short(take));
      }
    }
  }
  const cook = professionSkill(s, 'Cooking')?.[0];
  if (cook !== undefined) for (const f of cooking.foods) {
    if (f.skill > cook || (f.grey <= cook + 20 && !plan?.cooking.foods.includes(f.id))) continue;
    for (const [, name] of f.ingredients) if (name in here) add(name, { name: `${f.name}${f.buff ? ` (${f.buff})` : ''}`, status: 'skill', pick: !!plan?.cooking.foods.includes(f.id) }, short(takes.get(name)));
  }
  for (const f of out.values()) f.uses.sort(byUse);
  // Between equals, the one that takes more skill is harder to find elsewhere.
  return [...out.values()].sort((a, b) => Number(!!a.need) - Number(!!b.need) || byUse(a.uses[0]!, b.uses[0]!) || (takes.get(b.name)?.[1] ?? 0) - (takes.get(a.name)?.[1] ?? 0));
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
