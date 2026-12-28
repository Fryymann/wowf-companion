import { levelOf, readiness, type Gear, type Quest, type Zone } from './atlas.ts';
import type { ClassBuilds } from './builds.ts';
import type { Link } from './guides.ts';
import type { Sections } from './types.ts';
import type { FullZone, Start } from './zone-guide.ts';

/** `at` is a position on the map of the zone or city. `unsure` says what nobody has confirmed. */
export interface Inn { town: string; who?: string; at?: string; unsure?: string }
/** What a zone offers someone who stays there. It has either an inn or `noInn`, which says where to go instead, and the same for flights. `near` lists the zones you can walk or sail to. `city` is the one inside it. */
export interface Base { inn?: Inn; noInn?: string; flight?: { town: string; at: string }; noFlight?: string; near: string[]; city?: string }
/** `zone` is the zone a town is in, or the one around a city. */
export interface Trainer { name: string; zone: string; town: string; at: string; unsure?: boolean }
/** One line of class quests. `id` is its last quest, which is the one that gives the reward. `zones` are the places it takes you. */
export interface ClassQuest { id: string; class: string; races?: string[]; level: number; name: string; who: string; where: string; at?: string; zones: string[]; gives: string; note?: string }
export interface Bases { checkedAt: string; sources: Link[]; zones: Record<string, Base>; trainers: Record<string, Trainer[]>; classQuests: ClassQuest[] }

/** A session goal, so it fits the access rules that are already online. Its value is a zone ID, or null for no base. */
export const BASE_KEY = 'session.base';
export const baseOf = (s: Sections) => { const v = s.goals?.[BASE_KEY]?.value; return typeof v === 'string' && v ? v : null; };

/** Whether a story suits a level. Its levels are written as "12–17", and a missing one stays unknown. */
export function storyFit(s: Pick<Start, 'level'>, level: number | null): 'now' | 'later' | 'past' | 'unknown' {
  const [from, to = from] = (s.level ?? '').split('–').map(Number);
  if (!from || !to || level === null) return 'unknown';
  // Two levels above is an even fight and five below gives little XP, the same as for one quest.
  return from > level + 2 ? 'later' : to < level - 4 ? 'past' : 'now';
}
/** Whether a quest is worth showing first. It is as soon as one of the group can go for it. */
export function questTime(q: Quest, group: { class: string; s: Sections }[]): 'now' | 'later' | 'past' {
  const all = group.filter(p => !q.class || p.class === q.class).map(p => readiness(q, p.s));
  if (all.every(r => r === 'done' || r === 'low-xp')) return 'past';
  return all.every(r => ['done', 'low-xp', 'locked', 'too-hard'].includes(r)) ? 'later' : 'now';
}
export const classQuests = (b: Bases, who: { class: string; race: string }) =>
  b.classQuests.filter(q => q.class === who.class && (!q.races || q.races.includes(who.race))).sort((x, y) => x.level - y.level);

/** Class trainers close by, or the ones in the cities when there are none. */
export function trainersNear(b: Bases, className: string, zone: string): { near: boolean; list: Trainer[] } {
  const all = b.trainers[className] ?? [], places = [zone, ...(b.zones[zone]?.near ?? [])];
  const close = all.filter(t => places.includes(t.zone)).sort((x, y) => places.indexOf(x.zone) - places.indexOf(y.zone));
  return close.length ? { near: true, list: close } : { near: false, list: all.filter(t => Object.values(b.zones).some(z => z.city === t.town)) };
}

/** The places in the atlas around a base: the zone, its dungeons, then the zones next to it and theirs. */
export function around(zone: string, base: Base, guide: FullZone[], atlas: Zone[]): Zone[] {
  return [zone, ...base.near].flatMap(id => [atlas.filter(z => z.id === id), guide.find(z => z.id === id)?.dungeons.flatMap(d => atlas.filter(a => a.dungeon && a.name === d.name)) ?? []].flat());
}

export interface Upcoming { level: number; quests: ClassQuest[]; learn: string[]; gear: { g: Gear; where: string }[]; places: { name: string; dungeon: boolean }[] }
/** What each level after the current one brings. Levels that bring nothing are left out. */
export function upcoming(who: { class: string; race: string; s: Sections }, until: number, b: Bases, cls: ClassBuilds | undefined, places: Zone[]): Upcoming[] {
  const now = levelOf(who.s);
  if (now === null) return [];
  return Array.from({ length: Math.max(0, Math.min(until, 60) - now) }, (_, i) => now + 1 + i).map(level => ({ level,
    quests: classQuests(b, who).filter(q => q.level === level), learn: cls?.learn.filter(l => l.level === level).map(l => l.text) ?? [],
    // A piece from a dungeon is out of reach until the dungeon is, even when it could be worn before.
    gear: places.flatMap(z => z.gear.filter(g => g.classes.includes(who.class) && g.opensAt !== null && Math.max(g.opensAt, z.dungeon ? z.minLevel : 0) === level).map(g => ({ g, where: z.name }))),
    places: places.filter(z => z.minLevel === level).map(z => ({ name: z.name, dungeon: !!z.dungeon })),
  })).filter(x => x.quests.length || x.learn.length || x.gear.length || x.places.length);
}
