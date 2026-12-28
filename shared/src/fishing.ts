import type { Cooking, Link } from './guides.ts';
import type { Place } from './hud.ts';
import type { Profession, Rank, Skill } from './professions.ts';

/** What bites, and in about how many of 100 casts. The number is null when no source gives one for this spot. */
export type Catch = [fish: string, share: number | null];
/** The Fishing a spot takes, with the lure and the pole counted in. Below `catch` nothing bites. From `sure` on, no fish gets away. */
export interface Takes { catch: number; sure: number }
/** A spot either names one of the shared `waters` or lists its own catches. */
export interface Spot extends Partial<Takes> { name: string; water?: string; catches?: Catch[]; note?: string }
/** A zone of the zone guide by its ID, or a city, which has its own name and side. */
export interface FishingZone extends Partial<Takes> {
  id: string; name?: string; side?: 'Alliance' | 'Horde'; spots: Spot[]; pools?: string[]; trunk?: string;
  /** The zone's number on GoldScout, which counts what players catch in Forever. Its counts may be linked, not copied. */
  scout?: number;
  /** What nobody has confirmed. */
  unsure?: string;
}
export interface Lure { name: string; bonus: number; skill: number; get: string; /** Too few to plan on. */ rare?: boolean }
export interface Use { name: string; profession: string; skill: number }
export interface Fishing {
  checkedAt: string; sources: Link[]; ranks: Rank[]; lures: Lure[]; poles: { name: string; bonus: number; get: string }[];
  trainers: { name: string; zone: string; where: string }[]; tips: string[]; pools: { name: string; gives: string }[]; trunks: { name: string; holds: string }[];
  waters: Record<string, Catch[]>;
  /** `uses` holds only what the Cooking and profession guides do not have. */
  fish: Record<string, { uses?: Use[]; note?: string }>;
  zones: FishingZone[];
  /** Zones no source had catches for. */
  missing: string[];
}

export const catchesAt = (f: Fishing, s: Spot): Catch[] => s.catches ?? f.waters[s.water!]!;
/** The best lure that is easy to buy at this skill. A saved skill can be 0, which fishes like 1. */
export const lureFor = (f: Fishing, rank: number) => f.lures.filter(l => !l.rare && l.skill <= Math.max(rank, 1)).reduce<Lure | undefined>((a, b) => (a && a.bonus >= b.bonus ? a : b), undefined);
export const withLure = (f: Fishing, rank: number) => rank + (lureFor(f, rank)?.bonus ?? 0);
/** The lowest Fishing at which a lure from a vendor reaches `need`. */
export function opensAt(f: Fishing, need: number): number {
  let rank = 1;
  while (withLure(f, rank) < need) rank++;
  return rank;
}

export type Bite = 'sure' | 'some' | 'later';
/** How a spot goes at one Fishing skill with the best easy lure. Null when the skill or what the spot takes is unknown. */
export function bite(f: Fishing, rank: number | null, takes: Partial<Takes>): Bite | null {
  if (rank === null || takes.catch === undefined || takes.sure === undefined) return null;
  const reach = withLure(f, rank);
  return reach >= takes.sure ? 'sure' : reach >= takes.catch ? 'some' : 'later';
}

/** What a fish is for, from every guide in the app. */
export function usesOf(f: Fishing, fish: string, cooking: Cooking, all: Profession[]): Use[] {
  return [...cooking.foods.filter(x => x.ingredients.some(i => i[1] === fish)).map(x => ({ name: x.name, profession: 'Cooking', skill: x.skill })),
    ...all.flatMap(p => p.recipes.filter(r => r.ingredients.some(i => i[1] === fish)).map(r => ({ name: r.name, profession: p.name, skill: r.skill }))), ...(f.fish[fish]?.uses ?? [])];
}

/** Where one fish bites in a zone, pools first, and the least Fishing any of those spots takes. */
export function spotsWith(f: Fishing, z: FishingZone, fish: string): { names: string[]; catch?: number } {
  const pools = (z.pools ?? []).filter(n => f.pools.find(p => p.name === n)!.gives === fish), spots = z.spots.filter(s => catchesAt(f, s).some(c => c[0] === fish));
  const takes = [...pools.map(() => z.catch), ...spots.map(s => s.catch ?? z.catch)].filter(n => n !== undefined);
  return { names: [...pools, ...spots.map(s => s.name)], ...(takes.length && { catch: Math.min(...takes) }) };
}

export interface FishingStep { rank?: Rank; blocked?: boolean; full?: boolean; lure?: Lure; reach?: number; /** The hardest water where nothing gets away, and otherwise the easiest one. */ water?: Takes; sure?: boolean; /** The next harder water, and the skill that opens it. */ next?: Takes & { at: number } }
/** What to do at a known skill. An unknown skill has no step, because it is never treated as zero. */
export function fishingStep(f: Fishing, skill: Skill, level: number | null): FishingStep {
  const [now, cap] = skill, rank = f.ranks.find(r => r.cap > cap), due = rank && now >= rank.skill ? { rank, blocked: level !== null && level < rank.level } : {};
  if (!cap) return { rank: f.ranks[0]! };
  const waters = [...new Map(f.zones.flatMap(z => (z.catch === undefined ? [] : [[z.catch * 1000 + z.sure!, { catch: z.catch, sure: z.sure! }] as const]))).values()].sort((a, b) => a.sure - b.sure);
  const lure = lureFor(f, now), safe = waters.findLast(w => bite(f, now, w) === 'sure'), later = waters.find(w => bite(f, now, w) === 'later');
  return { ...due, full: now >= cap, lure, reach: withLure(f, now), water: safe ?? waters[0], sure: !!safe, ...(later && { next: { ...later, at: opensAt(f, later.catch) } }) };
}

/** What fishing adds to a zone's list of things to look for: each fish worth something, its spot, and the skill that opens it with a lure. */
export function fishIn(f: Fishing, zone: Place): Record<string, { where: string; at: number }> {
  const z = f.zones.find(x => x.id === zone.id), out: Record<string, { where: string; at: number }> = {};
  const add = (fish: string, where: string, need: number | undefined) => { if (need !== undefined && !(fish in out)) out[fish] = { where, at: opensAt(f, need) }; };
  for (const name of z?.pools ?? []) add(f.pools.find(p => p.name === name)!.gives, `Fishing: ${name}`, z!.catch);
  for (const s of z?.spots ?? []) for (const [fish] of catchesAt(f, s)) add(fish, `Fishing: ${s.name}`, s.catch ?? z!.catch);
  return out;
}
