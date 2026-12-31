import type { Link } from './guides.ts';
import type { Facts, Sections } from './types.ts';

/** One format for every crafting profession. A new profession is a data file, not new code. */
export interface Recipe {
  /** The game's spell ID. Saved as `recipe.<id>`. */
  id: number; /** Missing when it makes no item, such as an enchant on a bracer. */ itemId?: number; name: string;
  /** Learned at `skill`, easy points until `yellow`, none from `grey`. */
  skill: number; yellow: number; grey: number;
  /** Set when the game data has no skill for this recipe and a guide was used. */
  skillFrom?: 'guide';
  makes: number;
  /** The character level needed to use it. */
  level: number; effect: string;
  /** True when only the player who makes it can use it. */
  binds: boolean;
  ingredients: [number, string][];
  /** What you need with you or next to you, such as a hammer or an anvil. */
  tools?: string[];
  learn: { how: 'start' | 'trainer' | 'vendor' | 'favor' | 'drop'; text: string };
}
export interface Ingredient {
  get: string;
  /** The Herbalism needed to pick it. */
  herb?: number;
  /** The Mining needed to dig it up and, for a bar, to smelt it. */
  mine?: number;
  /** Usually found as it is, even though this profession can also make it. Shopping lists stop here. */
  raw?: boolean;
  /** True when part of this is only confirmed for Classic. */
  classic?: boolean; vendor?: boolean;
}
export interface Rank { name: string; cap: number; skill: number; level: number; need: string }
export interface Profession {
  id: string; name: string;
  /** Examples to search for. */
  hint: string;
  /** The gathering skill that supplies it. */
  partner?: string;
  checkedAt: string; sources: Record<string, Link>; ranks: Rank[];
  trainers: { rank: string; zone: string; name: string; where: string }[];
  /** `make` is best first. */
  stages: { from: number; to: number; make: number[]; tip: string }[];
  sell: { recipe: number; why: string; check: string }[]; sellTips: string[]; tips: string[];
  recipes: Recipe[]; ingredients: Record<string, Ingredient>;
}
/** One character's suggestions for one profession, best first. */
export interface ProfessionPlan { id: string; note?: string; chase: { recipe: number; why: string }[]; use: { recipe: number; who: string; why: string }[] }

export type Skill = [number, number];
/** Null when nobody recorded it, and also for one the player gave up, which is saved as 0 of 0. */
export function professionSkill(s: Sections, name: string): Skill | null {
  const skill = (s.sheet?.[`skill.${name}`]?.value ?? null) as Skill | null;
  return skill?.[1] ? skill : null;
}
/** The recipes the player marked, by spell ID. */
export function marked(goals: Facts | undefined, as: 'wanted' | 'learned'): Set<number> {
  return new Set(Object.entries(goals ?? {}).filter(([k, f]) => k.startsWith('recipe.') && f.value === as).map(([k]) => Number(k.slice(7))));
}

export type Difficulty = 'locked' | 'orange' | 'yellow' | 'green' | 'grey';
export function difficulty(r: Recipe, rank: number): Difficulty {
  if (rank < r.skill) return 'locked';
  if (rank < r.yellow) return 'orange';
  if (rank >= r.grey) return 'grey';
  return rank < (r.yellow + r.grey) / 2 ? 'yellow' : 'green';
}

export interface Step {
  /** A rank to learn from a trainer. `blocked` is the level still needed, when the character is known to be too low. */
  rank?: Rank; blocked?: boolean;
  /** Something to make. `sure` means every one gives a point, so `crafts` is exact. Otherwise it is the least you need. */
  make?: { recipe: Recipe; until: number; crafts: number; sure: boolean; known: boolean; others: Recipe[] };
}
/** What to do next at a known skill. An unknown skill has no steps, because it is never treated as zero. */
export function nextSteps(p: Profession, skill: Skill, learned: Set<number>, level: number | null): Step[] {
  const [rank, cap] = skill, steps: Step[] = [];
  if (!cap) return [{ rank: p.ranks[0]! }];
  const next = p.ranks.find(r => r.cap > cap);
  if (next && rank >= next.skill) steps.push({ rank: next, blocked: level !== null && level < next.level });
  const stage = p.stages.find(s => rank >= s.from && rank < s.to);
  if (!stage || rank >= cap) return steps;
  const recipe = (id: number) => p.recipes.find(r => r.id === id)!;
  // The first recipes come with the profession, which starts at 1.
  const now = Math.max(rank, 1), gives = (r: Recipe) => !['locked', 'grey'].includes(difficulty(r, now));
  const easyToGet = (r: Recipe) => learned.has(r.id) || r.learn.how === 'trainer' || r.learn.how === 'start';
  const inStage = stage.make.map(recipe);
  const orange = (r: Recipe) => difficulty(r, now) === 'orange';
  /** Sure points first. Otherwise the order stays as written. */
  const pick = (list: Recipe[]) => list.filter(r => gives(r) && easyToGet(r)).sort((a, b) => Number(orange(b)) - Number(orange(a)));
  // A stage can rest on a bought recipe. Without it, any other recipe that still gives points will do.
  const rest = p.recipes.filter(r => !stage.make.includes(r.id)).sort((a, b) => b.yellow - a.yellow);
  const options = [...new Set([...pick(inStage), ...(pick(inStage).length ? [] : pick(rest)), ...inStage.filter(gives)])];
  const best = options[0];
  if (!best) return steps;
  const sure = orange(best);
  // Stop early when a better recipe in this stage opens up.
  const better = inStage.slice(0, inStage.includes(best) ? inStage.indexOf(best) : undefined).filter(r => r.skill > now && easyToGet(r)).map(r => r.skill);
  const until = Math.min(stage.to, cap, best.grey, ...better, ...(sure ? [best.yellow] : []));
  steps.push({ make: { recipe: best, until, crafts: until - rank, sure, known: learned.has(best.id), others: options.slice(1) } });
  return steps;
}

/** What to gather for `times` crafts. Things this profession makes itself, such as bolts of cloth, become what they are made from, unless they are usually found as they are. */
export function shopping(p: Profession, r: Recipe, times: number): [number, string][] {
  const need = new Map<string, number>();
  const add = (n: number, name: string) => {
    const own = p.ingredients[name]?.raw ? undefined : p.recipes.find(x => x.name === name);
    if (!own) { need.set(name, (need.get(name) ?? 0) + n); return; }
    for (const [each, part] of own.ingredients) add(Math.ceil(n / own.makes) * each, part);
  };
  for (const [n, name] of r.ingredients) add(n * times, name);
  return [...need].map(([name, n]) => [n, name]);
}

/** Recipes to go after: the ones the player wants, then the plan's, without any already known. */
export function chaseList(p: Profession, plan: ProfessionPlan | undefined, wanted: Set<number>, learned: Set<number>): { recipe: Recipe; why: string | null }[] {
  const why = new Map(plan?.chase.map(c => [c.recipe, c.why]));
  return [...new Set([...p.recipes.filter(r => wanted.has(r.id)).map(r => r.id), ...why.keys()])]
    .filter(id => !learned.has(id)).map(id => ({ recipe: p.recipes.find(r => r.id === id)!, why: why.get(id) ?? null }));
}
