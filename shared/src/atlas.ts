import type { Change, Sections } from './types.ts';

/** Something worth going to a place for. With `quest`, that quest gives it. `opensAt` is the lowest level that can get or wear it. */
export interface Gear { name: string; classes: string[]; slot: string; opensAt: number | null; stats: string; from: string; quest?: string }
/** A zone, or a dungeon when `dungeon` says where its entrance is. */
export interface Zone {
  id: string; name: string; minLevel: number; maxLevel: number; dungeon?: string; why: string; getThere: string; watch?: string;
  gear: Gear[]; source: string; sources: { name: string; url: string }[]; checkedAt: string | null;
}
/** `alias` is the key an import used before the game ID was known. */
export interface Quest {
  id: string; alias?: string; name: string; zone: string; level: number | null; opensAt: number | null;
  class?: string; tag: string; elite?: boolean; note?: string; source: string; checkedAt: string | null;
}
export type Readiness = 'done' | 'unknown' | 'unrated' | 'locked' | 'too-hard' | 'hard' | 'good' | 'easy' | 'low-xp' | 'open';

export const levelOf = (s: Sections) => { const v = s.sheet?.level?.value; return typeof v === 'number' ? v : null; };
export const isDone = (s: Sections, questId: string) => s.quests?.[`done.${questId}`]?.value === true;

/** The ID a character's facts for this quest are saved under. It is the alias when only that has facts, so one quest never gets two answers. */
export function savedId(q: Pick<Quest, 'id' | 'alias'>, s: Sections): string {
  if (!q.alias || isDone(s, q.id)) return q.id;
  const has = (id: string) => !!(s.quests?.[`done.${id}`] || s.quests?.[`log.${id}`]);
  return isDone(s, q.alias) || (has(q.alias) && !has(q.id)) ? q.alias : q.id;
}

/** What a tick or an untick saves. Unticking clears every key the quest is done under, so one press is enough. */
export function doneChanges(q: Pick<Quest, 'id' | 'alias'>, s: Sections, done: boolean): Change[] {
  const under = done ? [] : [q.id, q.alias ?? []].flat().filter(id => isDone(s, id));
  return (under.length ? under : [savedId(q, s)]).map(id => ({ section: 'quests', key: `done.${id}`, value: done }));
}

/** Follows the game's quest colours: within 2 levels is even, 3 or 4 above is hard, 5 below is worth little. */
export function readiness(q: Quest, s: Sections): Readiness {
  if (isDone(s, savedId(q, s))) return 'done';
  const level = levelOf(s);
  if (level === null) return 'unknown';
  if (q.opensAt !== null && q.opensAt > level) return 'locked';
  if (q.level === null) return q.opensAt === null ? 'unrated' : 'open';
  const gap = q.level - level;
  return gap >= 5 ? 'too-hard' : gap >= 3 ? 'hard' : gap >= -2 ? 'good' : gap >= -4 ? 'easy' : 'low-xp';
}

/** A pair is held back by its lower level. Unknown if either level is. Nothing that lasts to 60, the highest level, is ever outgrown. */
export function zoneFit(z: Pick<Zone, 'minLevel' | 'maxLevel'>, group: Sections[]): 'fits' | 'later' | 'outgrown' | 'unknown' {
  const levels = group.map(levelOf);
  if (!levels.length || levels.includes(null)) return 'unknown';
  const low = Math.min(...(levels as number[]));
  return low < z.minLevel ? 'later' : low >= z.maxLevel && z.maxLevel < 60 ? 'outgrown' : 'fits';
}

/** The same progress seen from a higher level, to look ahead. Never lowers a level or fills in an unknown one. */
export function atLeast(level: number, s: Sections): Sections {
  const now = s.sheet?.level, own = levelOf(s);
  return !now || own === null || own >= level ? s : { ...s, sheet: { ...s.sheet, level: { ...now, value: level } } };
}
const SUITS: Readiness[] = ['good', 'easy', 'open'];
export interface Left { suits: number; some: number; tough: number }
/** What a group still has to do in a place. A quest suits them if nobody has done it and it is at everyone's level. `some` counts those that part of the group has done. Elites and quests above their level are tough. */
export function questsLeft(quests: Quest[], group: { class: string; s: Sections }[]): Left {
  const left = { suits: 0, some: 0, tough: 0 };
  for (const q of quests) {
    const all = group.filter(p => !q.class || p.class === q.class).map(p => readiness(q, p.s)), ready = all.filter(r => r !== 'done');
    if (!ready.length) continue;
    if (ready.every(r => SUITS.includes(r)) && !q.elite) left[ready.length === all.length ? 'suits' : 'some']++;
    else if (ready.some(r => r === 'hard' || r === 'too-hard' || (q.elite && SUITS.includes(r)))) left.tough++;
  }
  return left;
}
/** Whether one character can go for a piece now. Null when it is for another class or its quest is done. Pass the place it comes from, because a dungeon is out of reach below its levels even when the piece could be worn. */
export function gearReadiness(g: Gear, quests: Quest[], who: { class: string; s: Sections }, place?: Zone): 'now' | 'hard' | 'later' | 'unknown' | null {
  if (!g.classes.includes(who.class)) return null;
  const q = quests.find(x => x.id === g.quest), level = levelOf(who.s);
  if (q && isDone(who.s, q.id)) return null;
  if (level !== null && place?.dungeon && level < place.minLevel) return 'later';
  if (level === null || (g.opensAt === null && !q)) return 'unknown';
  if (g.opensAt !== null && g.opensAt > level) return 'later';
  const ready = q ? readiness(q, who.s) : 'open';
  if (ready === 'unrated') return 'unknown';
  return ready === 'locked' || ready === 'too-hard' ? 'later' : ready === 'hard' || q?.elite ? 'hard' : 'now';
}
