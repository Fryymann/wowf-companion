import type { ProfessionPlan } from './professions.ts';
import type { Patch, Sections } from './types.ts';

export interface Link { name: string; url: string }
export interface Food {
  id: number; name: string;
  /** The spell that cooks it. A character’s known recipes are saved under this number, like those of a profession. */
  recipe: number;
  /** Learned at `skill`, easy points until `yellow`, none from `grey`. */
  skill: number; yellow: number; grey: number;
  /** The character level needed to eat it. */
  level: number; buff: string | null; keep: boolean; ingredients: [number, string][]; learn: string; where: string;
}
export interface Stage { from: number; to: number; meat: number[]; fish: number[]; tip: string }
export interface Cooking {
  checkedAt: string; sources: Record<string, Link>; ranks: { name: string; cap: number; need: string }[]; stages: Stage[];
  trainers: { zone: string; name: string; where: string }[]; tips: string[]; foods: Food[];
}

/** `source` means a WoW Forever site publishes it. `tested` means a player pressed it in game. */
export type MacroStatus = 'source' | 'tested' | 'unverified';
export interface Macro { id: string; class: string; name: string; level: number; code: string; what: string; how: string; sources: string[]; status: MacroStatus;
  /** Stand-in item and set names in the code, for the player to replace with their own. */
  blanks?: string[] }
export interface Term { syntax: string; text: string; status: MacroStatus }
export interface Macros {
  checkedAt: string; sources: Record<string, Link>; macros: Macro[]; basics: { title: string; text: string }[];
  form: { text: string; code: string; status: MacroStatus }; commands: { title: string; entries: Term[] }[]; conditions: { title: string; entries: Term[] }[];
  /** Checked later than the rest of the file, so it has its own date. */
  gear: { checkedAt: string; tips: { title: string; text: string }[] };
  notes: string[]; fixes: { title: string; text: string }[]; tryFirst: string[];
}

/** One item to get. A null level means nobody has confirmed it. */
export interface GearPick { /** Left out when no source gives it. */ itemId?: number; name: string; level: number | null; why: string; source: string; /** The atlas place it comes from, when that is one place. */ zone?: string; stopgap?: string; links: string[] }
/** Suggestions written for one character. What the player chose from them is saved with the character, see plan.ts. */
export interface Plan {
  character: string; macroClass: string; checkedAt: string;
  /** Best first. */
  gear: (GearPick & { slot: string; second?: GearPick })[];
  keep: { slots: string[]; text: string }[]; gearNotes: string[];
  /** `next` was written for one Cooking skill, so it only fits while the character still has it. */
  cooking: { writtenFor: [number, number] | null; next: string[]; foods: number[] };
  professions?: ProfessionPlan[];
  /** Facts read from a screenshot, for the player to check and save. The page offers them only while they would change something. */
  snapshot?: Patch;
  rotation: string[]; milestones: { level: string; goal: string }[];
}

export const cookingSkill = (s: Sections) => (s.sheet?.['skill.Cooking']?.value ?? null) as [number, number] | null;

const either = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`);
/** The next thing to do for one Cooking skill. An unknown skill stays unknown and is never treated as zero. */
export function cookingStep(c: Cooking, skill: [number, number] | null): string {
  if (!skill) return 'This Cooking skill is not recorded. Any Cooking trainer teaches it, and then you can cook the meat you loot.';
  const [rank, cap] = skill, last = c.stages.at(-1)!;
  if (rank >= 50 && cap <= 75) return `Learn Journeyman Cooking from any trainer. You are at ${rank} of ${cap}, and it opens at 50.`;
  if (rank >= 125 && cap <= 150) return 'Buy the Expert Cookbook from Shandrina at Mystral Lake in Ashenvale. You need it to pass 150.';
  const stage = c.stages.find(s => rank >= s.from && rank < s.to);
  if (!stage) return `You are past ${last.to}, where this guide ends.`;
  const names = (ids: number[], most: number) => ids.flatMap(id => c.foods.find(f => f.id === id && f.skill <= most)?.name ?? []);
  const meat = names(stage.meat, rank), fish = names(stage.fish, rank);
  // Nothing in this stage can be cooked yet, which happens at 0. The first recipes come with the skill itself, at 1.
  if (!meat.length && !fish.length) return `Learn Cooking from any trainer first. Then cook ${either(names(stage.meat, rank + 1))} until ${stage.to}.`;
  return `At ${rank}, cook ${[either(meat), fish.length ? `the fish ${either(fish)}` : ''].filter(Boolean).join(', or ')} until ${stage.to}.`;
}
/** The plan's own steps while they still fit, and otherwise a step worked out from the skill. */
export function cookingSteps(c: Cooking, plan: Plan | undefined, skill: [number, number] | null): string[] {
  const fits = plan && String(plan.cooking.writtenFor) === String(skill);
  return fits && plan.cooking.next.length ? plan.cooking.next : [cookingStep(c, skill)];
}

/** The game counts bytes, so an accented letter takes more than one. */
export const MACRO_LIMIT = 255;
export const macroSize = (code: string) => new TextEncoder().encode(code).length;
/** A name as the game needs it: straight apostrophes, and none of the brackets that come with a pasted item link. */
const itemName = (typed: string) => typed.replace(/[’‘]/g, "'").replace(/[[\];\n]/g, '').trim();
/** Puts the player's own names into a macro. A name not typed yet keeps its stand-in. */
export function fillMacro(m: Macro, names: Record<string, string>): string {
  if (!m.blanks?.length) return m.code;
  return m.code.replace(new RegExp(m.blanks.join('|'), 'g'), blank => itemName(names[blank] ?? '') || blank);
}

const plain = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'");
/** True when every word typed appears somewhere. Curly and straight apostrophes count as the same. */
export function matches(query: string, ...texts: (string | null)[]): boolean {
  const all = plain(texts.join(' '));
  return plain(query).split(/\s+/).every(word => all.includes(word));
}
