import { SECTIONS, type AppliedChange, type SectionName, type Sections } from './types.ts';

type SectionFacts = Partial<Record<SectionName, NonNullable<Sections[SectionName]>>>;
/**
 * How a history record stores its changes. A fact only in `after` was added, and one only in `before` was removed.
 * Maps let the access rules compare a whole record with the saved facts, which they cannot do with a list.
 */
export interface History { before: SectionFacts; after: SectionFacts }

/** Records from before the change to maps hold a list instead. A backup can still bring those back. */
export type StoredHistory = History | { changes: AppliedChange[] };

export function toHistory(applied: AppliedChange[]): History {
  const h: History = { before: {}, after: {} };
  for (const { section, key, before, after } of applied) {
    const was = (h.before[section] ??= {}), now = (h.after[section] ??= {});
    if (before) was[key] = before;
    if (after) now[key] = after;
  }
  return h;
}

export function fromHistory(h: StoredHistory): AppliedChange[] {
  if ('changes' in h) return h.changes;
  const { before, after } = h;
  return SECTIONS.flatMap(section => {
    const was = before[section] ?? {}, now = after[section] ?? {};
    return [...new Set([...Object.keys(was), ...Object.keys(now)])].sort()
      .map(key => ({ section, key, before: was[key] ?? null, after: now[key] ?? null }));
  });
}
