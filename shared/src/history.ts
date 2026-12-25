import { SECTIONS, type AppliedChange, type Fact, type SectionName } from './types.ts';

/** The rules look up one slip for each changed fact, and Firebase allows 10 lookups for one write. */
export const MAX_FACTS_PER_SAVE = 7;

/**
 * Each changed fact has its own history record, called a slip, so the access rules can check it alone.
 * Names cannot contain "/", which some skill names do. No fact key contains "_", so two keys never share a name.
 */
export const slipName = (section: SectionName, key: string) => `${section}|${key.replaceAll('/', '_')}`;

/** Which facts an update changed. The rules compare this with the slips and the saved facts. */
export type ChangedKeys = Partial<Record<SectionName, string[]>>;
export function changedKeys(applied: AppliedChange[]): ChangedKeys {
  const changed: ChangedKeys = {};
  for (const { section, key } of applied) (changed[section] ??= []).push(key);
  return changed;
}
export const inOrder = (changes: AppliedChange[]) => [...changes].sort((a, b) =>
  SECTIONS.indexOf(a.section) - SECTIONS.indexOf(b.section) || (a.key < b.key ? -1 : 1));

/** Rules can only compare real timestamps, so facts hold them in Firestore and ISO text everywhere else. */
export type StoredFact<T> = Omit<Fact, 'observedAt' | 'settledAt'> & { observedAt: T | null; settledAt?: T };
export function storeFact<T>(fact: Fact, time: (ms: number) => T): StoredFact<T> {
  const { observedAt, settledAt, ...rest } = fact;
  return { ...rest, observedAt: observedAt === null ? null : time(Date.parse(observedAt)), ...(settledAt && { settledAt: time(Date.parse(settledAt)) }) };
}
export function loadFact(stored: StoredFact<{ toMillis(): number }>): Fact {
  const { observedAt, settledAt, ...rest } = stored, iso = (t: { toMillis(): number }) => new Date(t.toMillis()).toISOString();
  return { ...rest, observedAt: observedAt && iso(observedAt), ...(settledAt && { settledAt: iso(settledAt) }) };
}
export const eachFact = <A, B>(facts: Record<string, A>, f: (fact: A) => B): Record<string, B> =>
  Object.fromEntries(Object.entries(facts).map(([k, v]) => [k, f(v)]));
