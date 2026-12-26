import type { Fact, QuestLogEntry } from '../../shared/src/types.ts';

// The database returns facts in any order, so a list on the screen has to set its own.
type Row = readonly [name: string, fact: Fact];
export const byName = ([a]: Row, [b]: Row) => a.localeCompare(b, 'en');
/** Lowest level first, then by title. Quests with no level go last. The key settles two steps that share both. */
export function byQuestLevel(a: Row, b: Row) {
  const [p, q] = [a, b].map(([, f]) => f.value as unknown as QuestLogEntry) as [QuestLogEntry, QuestLogEntry];
  return (p.level ?? 1000) - (q.level ?? 1000) || p.title.localeCompare(q.title, 'en') || byName(a, b);
}
