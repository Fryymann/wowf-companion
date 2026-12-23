import { describe, expect, it } from 'vitest';
import { blockers, merge, resolveConflict } from '../src/merge.ts';
import { undoPatch } from '../src/undo.ts';
import type { Fact, Patch, Sections } from '../src/types.ts';

const T1 = '2026-12-20T10:00:00.000Z', T2 = '2026-12-21T10:00:00.000Z', T3 = '2026-12-22T10:00:00.000Z';
const fact = (value: unknown, observedAt: string | null = T2, updateId = 'old'): Fact =>
  ({ value, observedAt, source: 'player', confidence: 'confirmed', updateId }) as Fact;
const patch = (value: unknown, observedAt: string | null, more: Partial<Patch> = {}): Patch =>
  ({ schema: 1, id: 'patch-0001', characterId: 'steezi', source: 'player', observedAt,
     changes: [{ section: 'sheet', key: 'level', value }], ...more }) as Patch;
const at16: Sections = { sheet: { level: fact(16) } };
const outcome = (s: Sections, p: Patch) => merge(s, p).results[0]!.outcome;

describe('merge', () => {
  it('fills in an unknown fact, even with an unknown time', () => {
    expect(outcome({}, patch(16, null))).toBe('apply');
  });
  it('applies a newer observation and keeps its origin', () => {
    const m = merge(at16, patch(17, T3, { source: 'screenshot' }));
    expect(m.next.sheet!.level).toEqual({ value: 17, observedAt: T3, source: 'screenshot', confidence: 'confirmed', updateId: 'patch-0001' });
    expect(m.changed).toEqual(['sheet']);
  });
  it('refuses an older observation', () => {
    const m = merge(at16, patch(15, T1));
    expect(m.results[0]!.outcome).toBe('stale');
    expect(m.next).toEqual(at16);
    expect(m.changed).toEqual([]);
  });
  it('flags a different value when times are equal or either is unknown', () => {
    expect(outcome(at16, patch(17, T2))).toBe('conflict');
    expect(outcome(at16, patch(17, null))).toBe('conflict');
    expect(outcome({ sheet: { level: fact(16, null) } }, patch(17, T3))).toBe('conflict');
  });
  it('lets the addon win a tie on a game fact, but not on notes', () => {
    expect(outcome(at16, patch(17, T2, { source: 'addon' }))).toBe('apply');
    const s: Sections = { goals: { note: fact('mine') } };
    const p = patch(0, T2, { source: 'addon', changes: [{ section: 'goals', key: 'note', value: 'theirs' }] });
    expect(outcome(s, p)).toBe('conflict');
  });
  it('does not let an addon tie replace a value the addon itself reported', () => {
    const s: Sections = { sheet: { level: { ...fact(16), source: 'addon' } } };
    expect(outcome(s, patch(17, T2, { source: 'addon' }))).toBe('conflict');
  });
  it('treats the same value as no change, or moves its time forward', () => {
    expect(outcome(at16, patch(16, T1))).toBe('same');
    expect(outcome(at16, patch(16, null))).toBe('same');
    expect(outcome(at16, patch(16, T3))).toBe('refresh');
  });
  it('compares structured values without caring about key order', () => {
    const s: Sections = { sheet: { 'gear.Back': fact({ name: 'Cloak', itemId: 5 }) } };
    const p = patch(0, T1, { changes: [{ section: 'sheet', key: 'gear.Back', value: { itemId: 5, name: 'Cloak' } }] });
    expect(outcome(s, p)).toBe('same');
  });
  it('keeps known-empty distinct from unknown', () => {
    const m = merge({}, patch(0, T1, { changes: [{ section: 'sheet', key: 'gear.Head', value: null }] }));
    expect(m.next.sheet!['gear.Head']!.value).toBeNull();
    expect(m.next.sheet!['gear.Neck']).toBeUndefined();
  });
  it('leaves facts the patch does not mention alone', () => {
    const s: Sections = { ...at16, quests: { 'done.153': fact(true) } };
    const m = merge(s, patch(17, T3));
    expect(m.next.quests).toEqual(s.quests);
  });
  it('uses a time on the change over the time on the patch', () => {
    const p = patch(0, T3, { changes: [{ section: 'sheet', key: 'level', value: 15, observedAt: T1 }] });
    expect(outcome(at16, p)).toBe('stale');
  });
  it('gives the same answer when the merged result is merged again', () => {
    const p = patch(17, T3);
    const again = merge(merge(at16, p).next, p);
    expect(again.changed).toEqual([]);
  });
});

describe('settling a conflict', () => {
  const p = patch(17, null);
  it('blocks saving until it is settled', () => {
    expect(blockers(merge(at16, p))).toHaveLength(1);
  });
  it('can use the new value, stamped with the time it was settled', () => {
    const m = merge(at16, resolveConflict(p, 'sheet', 'level', 'use', T3));
    expect(m.next.sheet!.level).toMatchObject({ value: 17, observedAt: T3 });
    expect(blockers(m)).toHaveLength(0);
  });
  it('can keep the current value', () => {
    const kept = resolveConflict(p, 'sheet', 'level', 'keep', T3);
    expect(kept.changes).toEqual([]);
  });
});

describe('undo', () => {
  const record = (p: Patch, s: Sections) => ({ id: p.id, characterId: p.characterId, changes: merge(s, p).applied });
  it('restores the earlier fact, including when it was observed', () => {
    const p = patch(17, T3);
    const after = merge(at16, p).next;
    const { patch: u, skipped } = undoPatch(record(p, at16), after, 'undo-0001');
    expect(skipped).toEqual([]);
    expect(merge(after, u).next.sheet!.level).toEqual({ ...at16.sheet!.level, updateId: 'undo-0001' });
  });
  it('makes a fact unknown again if it was unknown before', () => {
    const p = patch(17, T3);
    const after = merge({}, p).next;
    const m = merge(after, undoPatch(record(p, {}), after, 'undo-0001').patch);
    expect(m.next.sheet!.level).toBeUndefined();
    expect(m.changed).toEqual(['sheet']);
  });
  it('skips a fact that a later update changed', () => {
    const p = patch(17, T3);
    const later: Sections = { sheet: { level: fact(18, T3, 'later') } };
    const r = undoPatch(record(p, at16), later, 'undo-0001');
    expect(r.skipped).toEqual(['sheet/level']);
    expect(r.patch.changes).toEqual([]);
  });
  it('is refused at save time if the fact changed after the undo was prepared', () => {
    const p = patch(17, T3);
    const u = undoPatch(record(p, at16), merge(at16, p).next, 'undo-0001').patch;
    expect(merge({ sheet: { level: fact(18, T3, 'later') } }, u).results[0]!.outcome).toBe('stale');
  });
});
