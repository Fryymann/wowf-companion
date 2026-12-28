import type { Gear, Zone } from './atlas.ts';
import type { GearPick } from './guides.ts';
import type { Json, Sections } from './types.ts';
import { GEAR_SLOTS } from './validate.ts';

// A plan holds only what a player picked. The guides suggest things, and nothing they suggest is in a plan until the player says so.

/** `build` is a direction from the Builds page. */
export type PlanKind = 'gear' | 'talent' | 'build';
/** `got` is for gear the player has now. */
export type PlanStatus = 'wanted' | 'got';

/** An ID made from a name, because some gear in the atlas has no confirmed item ID. */
export const slug = (name: string) => name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** Classes share direction IDs such as "melee", so the class goes in front. */
export const directionId = (classId: string, id: string) => `${classId}-${id}`;
/** A session goal, like the base, so it fits the access rules that are already online. Its value is a status, or null when it was taken out. */
export const planKey = (kind: PlanKind, id: string) => `session.plan-${kind}-${id}`;
/** Reads a key back. Null when it is not part of a plan. */
export function planPart(key: string): { kind: PlanKind; id: string } | null {
  const m = /^session\.plan-(gear|talent|build)-(.+)$/.exec(key);
  return m && { kind: m[1] as PlanKind, id: m[2]! };
}
const isStatus = (v: Json | undefined): v is PlanStatus => v === 'wanted' || v === 'got';
/** Everything of one kind in a plan, by ID. */
export function planned(s: Sections, kind: PlanKind): Map<string, PlanStatus> {
  return new Map(Object.entries(s.goals ?? {}).flatMap(([key, f]): [string, PlanStatus][] => {
    const part = planPart(key);
    return part?.kind === kind && isStatus(f.value) ? [[part.id, f.value]] : [];
  }));
}
/** The IDs of what the character wears. */
export const worn = (s: Sections) => new Set(Object.entries(s.sheet ?? {}).flatMap(([key, f]) => {
  const v = f.value;
  return key.startsWith('gear.') && v && typeof v === 'object' && !Array.isArray(v) && typeof v.name === 'string' ? [slug(v.name)] : [];
}));
/** Gear in the plan that the player still has to get. */
export function targets(s: Sections): Set<string> {
  const on = worn(s);
  return new Set([...planned(s, 'gear')].filter(([id, status]) => status === 'wanted' && !on.has(id)).map(([id]) => id));
}

/** One thing to go after. `place` is missing when it is made, bought or found in no one place. */
export interface Piece { id: string; g: Gear; place?: Zone }
/** Every piece the guides list for a character: the atlas first, then the character's own suggestions that it lacks. */
export function pieces(className: string, zones: Zone[], anywhere: Gear[], suggested: (GearPick & { slot: string })[]): Piece[] {
  const all = new Map<string, Piece>();
  const add = (g: Gear, place?: Zone) => { const id = slug(g.name); if (g.classes.includes(className) && !all.has(id)) all.set(id, { id, g, ...(place && { place }) }); };
  for (const z of zones) for (const g of z.gear) add(g, z);
  for (const g of anywhere) add(g);
  // The atlas may list a suggestion for other classes only. It still says where the piece comes from.
  for (const p of suggested) add({ name: p.name, classes: [className], slot: p.slot.replace(/ \d$/, ''), opensAt: p.level, stats: p.why, from: p.source }, zones.find(z => z.id === p.zone) ?? zones.find(z => z.gear.some(g => slug(g.name) === slug(p.name))));
  return [...all.values()];
}

const WEAPON = /^(two-hand|main[- ]hand)/i;
/** The slot a player thinks in. Weapons come in many kinds but compete for the same hands. */
export const slotGroup = (slot: string) => (WEAPON.test(slot) ? 'Weapon' : slot === 'Five pieces' ? 'Sets' : slot);
const ORDER = ['Weapon', ...GEAR_SLOTS.map(s => s.replace(/ \d$/, ''))];
/** Pieces by slot, weapons first and then from head to toe. */
export function bySlot(list: Piece[]): [string, Piece[]][] {
  const at = (s: string) => { const i = ORDER.indexOf(s); return i < 0 ? ORDER.length : i; };
  return [...Map.groupBy(list, p => slotGroup(p.g.slot))].sort(([a], [b]) => at(a) - at(b));
}
