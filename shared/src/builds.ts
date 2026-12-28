import type { Link } from './guides.ts';

/** `row` is 1 to 7. `text` describes all `ranks` together. `needs` names a talent in the same tree. */
export interface Talent { name: string; row: number; ranks: number; text: string; needs?: string }
export interface Tree { id: string; name: string; talents: Talent[] }
/** One way to play a class. A suggestion to weigh, not a build to copy. `key` names the talents that shape it, from its own tree. */
export interface Direction { id: string; name: string; tree: string; feel: string; good: string[]; cost: string[]; key: string[]; gear: string }
export interface Named { name: string; text: string }
export interface ClassBuilds {
  id: string; name: string; intro: string;
  /** `look` is the name of a direction. */
  questions: { like: string; look: string }[];
  directions: Direction[];
  /** Early talents that stay useful in most directions. */
  keepOpen: { talent: string; why: string }[]; keepOpenNote: string; mixes: string[];
  trees: Tree[]; learn: { level: number; text: string }[]; /** Worth doing at level 10 in every direction. */
  start: Named[]; extra: { title: string; items: Named[] }[]; unknown: string[]; sources: Link[];
}
export interface Builds { checkedAt: string; talents: string[]; reset: string; classes: ClassBuilds[] }

/** Two characters who play together. Every pair of values follows the order of `characters`. */
export interface Duo {
  id: string; name: string; characters: [string, string]; /** What the guide calls them. */ names: [string, string]; /** Class guide IDs. */ classes: [string, string];
  checkedAt: string; title: string; intro: string; pairsNote: string;
  /** `picks` are direction IDs, one from each class. */
  pairs: { name: string; picks: [string, string]; how: string; good: string[]; cost: string[] }[];
  gives: { who: string; items: Named[] }[]; pull: string[]; pullNote: string; agree: Named[];
  /** `who` is one of `names`. */
  talents: { name: string; who: string; why: string }[];
  /** `each` may hold an empty text when nothing changes for one of them. */
  levels: { level: number; each: [string, string]; both: string }[]; unknown: string[]; sources: Link[];
}

const FIRST_POINT = 10, POINTS_PER_ROW = 5;
/** Talent points at a level, without the Legacy perk that brings some forward. */
export const talentPoints = (level: number) => Math.max(0, level - FIRST_POINT + 1);
/** The first level that can take a talent, when every point before it goes into the same tree. */
export const opensAt = (t: Pick<Talent, 'row'>) => FIRST_POINT + (t.row - 1) * POINTS_PER_ROW;
/** A talent and its tree, wherever it is in the class. */
export function findTalent(c: ClassBuilds, name: string): { talent: Talent; tree: Tree } | undefined {
  for (const tree of c.trees) for (const talent of tree.talents) if (talent.name === name) return { talent, tree };
  return undefined;
}
