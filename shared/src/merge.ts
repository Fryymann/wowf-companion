import { isRestore, SECTIONS, type AppliedChange, type Change, type Fact, type Json, type Patch, type SectionName, type Sections } from './types.ts';

/**
 * apply: saved. refresh: same value seen again, later. same: nothing to do.
 * stale: older than what we have, so ignored. conflict: a person has to choose.
 */
export type Outcome = 'apply' | 'refresh' | 'same' | 'stale' | 'conflict';

export interface Result {
  change: Change;
  before: Fact | null;
  after: Fact | null;
  outcome: Outcome;
}
export interface Merge {
  results: Result[];
  applied: AppliedChange[];
  changed: SectionName[];
  next: Sections;
}

export function sameValue(a: Json, b: Json): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const x = a as Record<string, Json>, y = b as Record<string, Json>;
  const keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every(k => k in y && sameValue(x[k]!, y[k]!));
}

const time = (iso: string | null) => (iso === null ? null : Date.parse(iso));

function decide(change: Change, before: Fact | null, patch: Patch): { outcome: Outcome; after: Fact | null } {
  if (isRestore(change)) {
    if (before?.updateId !== change.expect) return { outcome: 'stale', after: before };
    return { outcome: 'apply', after: change.restore && { ...change.restore, updateId: patch.id } };
  }
  const after: Fact = {
    value: change.value,
    observedAt: change.observedAt !== undefined ? change.observedAt : patch.observedAt,
    source: patch.source,
    confidence: change.confidence ?? 'confirmed',
    updateId: patch.id,
  };
  if (!before) return { outcome: 'apply', after };

  const was = time(before.observedAt), now = time(after.observedAt);
  if (sameValue(before.value, after.value)) {
    const later = now !== null && (was === null || now > was);
    return later ? { outcome: 'refresh', after } : { outcome: 'same', after: before };
  }
  if (change.settled) return { outcome: 'apply', after };
  if (was !== null && now !== null && now !== was) {
    return now > was ? { outcome: 'apply', after } : { outcome: 'stale', after: before };
  }
  const gameFact = change.section !== 'goals';
  if (gameFact && patch.source === 'addon' && before.source !== 'addon') return { outcome: 'apply', after };
  return { outcome: 'conflict', after };
}

/** Works out what a patch would do. Never modifies its inputs. */
export function merge(current: Sections, patch: Patch): Merge {
  const next: Sections = { ...current };
  const results: Result[] = [], applied: AppliedChange[] = [];
  const changed = new Set<SectionName>();
  for (const change of patch.changes) {
    const { section, key } = change;
    const before = next[section]?.[key] ?? null;
    const { outcome, after } = decide(change, before, patch);
    results.push({ change, before, after, outcome });
    if (outcome !== 'apply' && outcome !== 'refresh') continue;
    if (!changed.has(section)) next[section] = { ...next[section] };
    changed.add(section);
    if (after) next[section]![key] = after;
    else delete next[section]![key];
    applied.push({ section, key, before, after });
  }
  return { results, applied, changed: SECTIONS.filter(s => changed.has(s)), next };
}

export const blockers = (m: Merge): Result[] => m.results.filter(r => r.outcome === 'conflict');

/** Records the owner's choice by rewriting the patch, so every save uses the same path. */
export function resolveConflict(patch: Patch, section: SectionName, key: string, choice: 'use' | 'keep', now: string): Patch {
  const hit = (c: Change) => c.section === section && c.key === key;
  if (choice === 'keep') return { ...patch, changes: patch.changes.filter(c => !hit(c)) };
  return { ...patch, changes: patch.changes.map(c => (hit(c) && !isRestore(c) ? { ...c, observedAt: now, settled: true as const } : c)) };
}
