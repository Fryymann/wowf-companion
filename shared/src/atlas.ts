import type { Sections } from './types.ts';

export interface Zone { id: string; name: string; minLevel: number; maxLevel: number; source: string; checkedAt: string | null }
export interface Quest {
  id: string; name: string; zone: string; level: number | null; opensAt: number | null;
  class?: string; tag: string; elite?: boolean; note?: string; source: string; checkedAt: string | null;
}
export type Readiness = 'done' | 'unknown' | 'unrated' | 'locked' | 'too-hard' | 'hard' | 'good' | 'easy' | 'low-xp' | 'open';

export const levelOf = (s: Sections) => { const v = s.sheet?.level?.value; return typeof v === 'number' ? v : null; };
export const isDone = (s: Sections, questId: string) => s.quests?.[`done.${questId}`]?.value === true;

/** Follows the game's quest colours: within 2 levels is even, 3 or 4 above is hard, 5 below is worth little. */
export function readiness(q: Quest, s: Sections): Readiness {
  if (isDone(s, q.id)) return 'done';
  const level = levelOf(s);
  if (level === null) return 'unknown';
  if (q.opensAt !== null && q.opensAt > level) return 'locked';
  if (q.level === null) return q.opensAt === null ? 'unrated' : 'open';
  const gap = q.level - level;
  return gap >= 5 ? 'too-hard' : gap >= 3 ? 'hard' : gap >= -2 ? 'good' : gap >= -4 ? 'easy' : 'low-xp';
}

/** A pair is held back by its lower level. Unknown if either level is. */
export function zoneFit(z: Zone, group: Sections[]): 'fits' | 'later' | 'outgrown' | 'unknown' {
  const levels = group.map(levelOf);
  if (!levels.length || levels.includes(null)) return 'unknown';
  const low = Math.min(...(levels as number[]));
  return low < z.minLevel ? 'later' : low >= z.maxLevel ? 'outgrown' : 'fits';
}
