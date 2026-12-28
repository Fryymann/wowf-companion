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

/** Orders facts by when they were seen or, if later, when the owner chose them. */
function time(f: Fact): number | null {
  const times = [f.observedAt, f.settledAt].flatMap(t => (t ? [Date.parse(t)] : []));
  return times.length ? Math.max(...times) : null;
}

/**
 * When a tap counts as seen. A person taps on what is on their screen, so a tap is always newer than that, even when
 * this clock has stepped back or the last change came from a device whose clock runs ahead.
 */
export function tapTime(shown: Sections, changes: Change[], now: number): string {
  return new Date(Math.max(now, ...changes.map(c => { const f = shown[c.section]?.[c.key]; return (f ? time(f) ?? 0 : 0) + 1; }))).toISOString();
}

/** The last update to change a fact, including one that made it unknown. */
export const lastUpdate = (s: Sections, section: SectionName, key: string): string | undefined =>
  s[section]?.[key]?.updateId ?? s.removed?.[section]?.[key];

function decide(change: Change, before: Fact | null, last: string | undefined, patch: Patch): { outcome: Outcome; after: Fact | null } {
  if (isRestore(change)) {
    if (last !== change.expect) return { outcome: 'stale', after: before };
    return { outcome: 'apply', after: change.restore && { ...change.restore, updateId: patch.id } };
  }
  const after: Fact = {
    value: change.value,
    observedAt: change.observedAt !== undefined ? change.observedAt : patch.observedAt,
    ...(change.settledAt && { settledAt: change.settledAt }),
    source: patch.source,
    confidence: change.confidence ?? 'confirmed',
    updateId: patch.id,
  };
  if (!before) return { outcome: 'apply', after };

  const was = time(before), now = time(after);
  if (sameValue(before.value, after.value)) {
    const later = now !== null && (was === null || now > was);
    return later ? { outcome: 'refresh', after } : { outcome: 'same', after: before };
  }
  if (change.settledAt) return { outcome: 'apply', after };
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
    const { outcome, after } = decide(change, before, lastUpdate(current, section, key), patch);
    results.push({ change, before, after, outcome });
    if (outcome !== 'apply' && outcome !== 'refresh') continue;
    if (!changed.has(section)) next[section] = { ...next[section] };
    changed.add(section);
    if (after) next[section]![key] = after;
    else delete next[section]![key];
    if (!after || next.removed?.[section]?.[key]) {
      const { [key]: _, ...others } = next.removed?.[section] ?? {};
      next.removed = { ...next.removed, [section]: after ? others : { ...others, [key]: patch.id } };
    }
    applied.push({ section, key, before, after });
  }
  return { results, applied, changed: SECTIONS.filter(s => changed.has(s)), next };
}

export const blockers = (m: Merge): Result[] => m.results.filter(r => r.outcome === 'conflict');

/** Records the owner's choice by rewriting the patch, so every save uses the same path. */
export function resolveConflict(patch: Patch, section: SectionName, key: string, choice: 'use' | 'keep', now: string): Patch {
  const hit = (c: Change) => c.section === section && c.key === key;
  if (choice === 'keep') return { ...patch, changes: patch.changes.filter(c => !hit(c)) };
  return { ...patch, changes: patch.changes.map(c => (hit(c) && !isRestore(c) ? { ...c, settledAt: now } : c)) };
}

/** The owner's choices, each with the fact that was on screen when it was made. */
export type Choices = Map<string, { choice: 'use' | 'keep'; before: Fact | null }>;
export const madeAbout = (choices: Choices, r: Result) => {
  const c = choices.get(`${r.change.section}/${r.change.key}`);
  return c && sameValue(c.before as Json, r.before as Json) ? c.choice : undefined;
};
/** Applies the choices that still fit. One made about a value that has since changed is asked again. */
export function settle(current: Sections, patch: Patch, choices: Choices, now: string): Patch {
  return blockers(merge(current, patch)).reduce((p, r) => {
    const choice = madeAbout(choices, r);
    return choice ? resolveConflict(p, r.change.section, r.change.key, choice, now) : p;
  }, patch);
}

/** What a person saw, in a form that can be stored and compared with what a save would do. */
export const planOf = (m: Merge) => m.results.map(r => [r.outcome, r.before, r.after]) as unknown as Json;
