import { describe, expect, it } from 'vitest';
import { loadFact, slipName, storeFact } from '../src/history.ts';
import { merge, planOf } from '../src/merge.ts';
import { splitPatch, updateOf } from '../src/split.ts';
import type { Fact, Patch, Sections } from '../src/types.ts';
import { upgradeDocs } from '../src/upgrade.ts';
import { checkPatch, parsePatch } from '../src/validate.ts';

const T = '2026-12-21T10:00:00.123Z';
const fact = (value: unknown, more: Partial<Fact> = {}): Fact => ({ value, observedAt: T, source: 'player', confidence: 'confirmed', updateId: 'old-0001', ...more }) as Fact;
const quests = (n: number) => Array.from({ length: n }, (_, i) => ({ section: 'quests' as const, key: `done.${i + 1}`, value: true }));
const patch = (changes: Patch['changes'], more: Partial<Patch> = {}): Patch => ({ schema: 1, id: 'patch-0001', characterId: 'steezi', source: 'import', observedAt: T, changes, ...more });

describe('stored facts', () => {
  const time = (ms: number) => ({ toMillis: () => ms });
  it('come back the same', () => {
    for (const f of [fact(16), fact(null, { observedAt: null }), fact(16, { settledAt: T })]) expect(loadFact(storeFact(f, time))).toEqual(f);
  });
  it('have names Firestore accepts', () => expect(slipName('sheet', 'spell.A/B/C')).toBe('sheet|spell.A_B_C'));
});

describe('splitPatch', () => {
  it('leaves a small update alone', () => {
    const p = patch(quests(7));
    expect(splitPatch(p)).toEqual([{ patch: p }]);
  });
  it('gives the same numbered parts every time, and every fact once', () => {
    const p = patch(quests(16)), parts = splitPatch(p);
    expect(parts.map(x => [x.patch.id, x.patch.part, x.patch.parts, x.patch.changes.length])).toEqual([['patch-0001~1', 1, 3, 7], ['patch-0001~2', 2, 3, 7], ['patch-0001~3', 3, 3, 2]]);
    expect(parts.flatMap(x => x.patch.changes)).toEqual(p.changes);
    expect(splitPatch(p)).toEqual(parts);
    for (const x of parts) expect(checkPatch(x.patch).errors).toEqual([]);
  });
  it('approves each part for its own facts, including values the owner kept', () => {
    const seen: Sections = { quests: { 'done.1': fact(false), 'done.9': fact(false) } };
    const original = patch(quests(9)), chosen = { ...original, changes: original.changes.filter(c => c.key !== 'done.1') };
    const [first, last] = splitPatch(chosen, { original, seen });
    expect(first!.patch.changes).toHaveLength(6);
    expect(first!.approval!.original.changes).toHaveLength(7);
    expect(first!.approval!.plan).toEqual(planOf(merge(seen, first!.approval!.original)));
    expect(last!.approval!.original.changes.map(c => c.key)).toEqual(['done.8', 'done.9']);
  });
  it('drops a part when every value in it was kept', () => {
    const original = patch(quests(9)), chosen = { ...original, changes: original.changes.slice(0, 7) };
    expect(splitPatch(chosen, { original, seen: {} }).map(x => x.patch.part)).toEqual([1]);
  });
  it('leaves room in the ID for a part number', () => {
    expect(parsePatch({ ...patch(quests(1)), id: 'x'.repeat(61) }).errors).toHaveLength(1);
    expect(parsePatch({ ...patch(quests(1)), id: 'x'.repeat(60) }).errors).toEqual([]);
  });
  it('does not let an outside update claim to be a part', () => {
    expect(parsePatch({ ...patch(quests(1)), part: 1, parts: 2 }).patch).toBeNull();
    expect(parsePatch({ ...patch(quests(1)), id: 'patch-0001~1' }).patch).toBeNull();
  });
  it('never gives a part an ID that another update could have', () => {
    for (const { patch: p } of splitPatch(patch(quests(16)))) {
      const { part: _, parts: __, ...alone } = p;
      expect(parsePatch(alone).patch).toBeNull(); expect(checkPatch(alone).patch).toBeNull();
      expect(checkPatch({ ...p, part: 3 }).errors).toHaveLength(p.part === 3 ? 0 : 1);
      expect(updateOf(p.id)).toBe('patch-0001');
    }
    expect(checkPatch({ ...patch(quests(1)), part: 1, parts: 2 }).patch).toBeNull();
  });
});

describe('upgradeDocs', () => {
  const time = { $time: [Date.parse(T) / 1000 - 0.123, 123e6] };
  const now = { ...fact(17, { updateId: 'new-0001' }) }, base = 'characters/steezi/updates/new-0001';
  const slip = { section: 'sheet', key: 'level', before: { ...fact(16), observedAt: time }, after: { ...now, observedAt: time } };
  it('turns both older history formats into slips', () => {
    const maps = { note: 'n', sections: ['sheet'], before: { sheet: { level: fact(16) } }, after: { sheet: { level: now } } };
    const list = { note: 'n', sections: ['sheet'], changes: [{ section: 'sheet', key: 'level', before: fact(16), after: now }] };
    for (const old of [maps, list]) expect(upgradeDocs({ [base]: old })).toEqual({ [base]: { note: 'n', changed: { sheet: ['level'] } }, [`${base}/changes/sheet|level`]: slip });
  });
  it('leaves today’s format alone', () => {
    const docs = { 'characters/steezi': { name: 'S' }, 'characters/steezi/state/sheet': { revision: 1, facts: { level: { ...now, observedAt: time } }, changed: ['level'] }, [base]: { changed: { sheet: ['level'] } }, [`${base}/changes/sheet|level`]: slip };
    expect(upgradeDocs(docs)).toEqual(docs);
  });
});
