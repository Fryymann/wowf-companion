import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, type Firestore, type Timestamp } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { savePatch } from '../../app/src/save.ts';
import { eachFact, loadFact, type StoredFact } from '../../shared/src/history.ts';
import { merge, planOf } from '../../shared/src/merge.ts';
import { splitPatch } from '../../shared/src/split.ts';
import { undoPatch } from '../../shared/src/undo.ts';
import { SaveQueue } from '../../app/src/queue.ts';
import type { Change, Patch } from '../../shared/src/types.ts';

let env: RulesTestEnvironment, db: Firestore;
const ian = { uid: 'ian', name: 'Ian' };
const T1 = '2026-12-20T10:00:00.000Z', T2 = '2026-12-21T10:00:00.000Z';
let n = 0;
const patch = (changes: Change[], more: Partial<Patch> = {}): Patch =>
  ({ schema: 1, id: `patch-${String(++n).padStart(4, '0')}`, characterId: 'steezi', source: 'player', observedAt: T1, changes, ...more });
const level = (value: number): Change => ({ section: 'sheet', key: 'level', value });
/** The saved sheet, with facts in the form the app uses. */
const sheet = async () => {
  const d = (await getDoc(doc(db, 'characters/steezi/state/sheet'))).data();
  return d && { ...d, facts: eachFact(d.facts as Record<string, StoredFact<Timestamp>>, loadFact), removed: d.removed as Record<string, string> | undefined };
};
const slip = async (id: string, name: string) => (await getDoc(doc(db, `characters/steezi/updates/${id}/changes/${name}`))).data();
const history = async () => (await getDocs(collection(db, 'characters/steezi/updates'))).size;

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-wowf',
    firestore: { host: '127.0.0.1', port: 8180, rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') } });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const admin = c.firestore() as unknown as Firestore;
    await setDoc(doc(admin, 'members/ian'), { name: 'Ian', role: 'admin' });
    await setDoc(doc(admin, 'characters/steezi'), { ownerUid: 'ian' });
  });
  db = env.authenticatedContext('ian').firestore() as unknown as Firestore;
});

describe('savePatch', () => {
  it('saves facts and history together', async () => {
    const p = patch([level(16), { section: 'quests', key: 'done.153', value: true }], { preparedBy: 'Codex' });
    expect((await savePatch(db, ian, p)).status).toBe('saved');
    expect(await sheet()).toMatchObject({ revision: 1, lastUpdateId: p.id, facts: { level: { value: 16 } } });
    const saved = (await getDoc(doc(db, `characters/steezi/updates/${p.id}`))).data();
    expect(saved).toMatchObject({ writerUid: 'ian', preparedBy: 'Codex', changed: { sheet: ['level'], quests: ['done.153'] } });
    expect(await slip(p.id, 'sheet|level')).toMatchObject({ section: 'sheet', key: 'level', before: null, after: { value: 16 } });
    expect(await slip(p.id, 'quests|done.153')).toMatchObject({ before: null, after: { value: true } });
  });
  it('ignores a repeated patch, even sent twice at once', async () => {
    const p = patch([level(16)]);
    const both = await Promise.all([savePatch(db, ian, p), savePatch(db, ian, p)]);
    expect(both.map(r => r.status).sort()).toEqual(['duplicate', 'saved']);
    expect((await savePatch(db, ian, p)).status).toBe('duplicate');
    expect(await sheet()).toMatchObject({ revision: 1 });
    expect(await history()).toBe(1);
  });
  it('writes nothing for a stale patch', async () => {
    await savePatch(db, ian, patch([level(16)], { observedAt: T2 }));
    expect((await savePatch(db, ian, patch([level(15)]))).status).toBe('nothing');
    expect(await sheet()).toMatchObject({ revision: 1, facts: { level: { value: 16 } } });
    expect(await history()).toBe(1);
  });
  it('writes nothing at all when any fact needs a decision', async () => {
    await savePatch(db, ian, patch([level(16)]));
    const r = await savePatch(db, ian, patch([level(17), { section: 'quests', key: 'done.153', value: true }]));
    expect(r.status).toBe('review');
    expect(await history()).toBe(1);
    expect((await getDoc(doc(db, 'characters/steezi/state/quests'))).exists()).toBe(false);
  });
  it('keeps both of two different updates made at the same moment', async () => {
    const r = await Promise.all([
      savePatch(db, ian, patch([level(16)])),
      savePatch(db, ian, patch([{ section: 'sheet', key: 'location', value: 'Westfall' }])),
    ]);
    expect(r.map(x => x.status)).toEqual(['saved', 'saved']);
    expect(await sheet()).toMatchObject({ revision: 2, facts: { level: { value: 16 }, location: { value: 'Westfall' } } });
  });
  it('asks again if the character changed after the preview', async () => {
    const p = patch([level(17)], { observedAt: T2 });
    const preview = merge({}, p);
    await savePatch(db, ian, patch([level(16)]));
    expect((await savePatch(db, ian, p, { plan: planOf(preview), original: p })).status).toBe('review');
    expect(await sheet()).toMatchObject({ facts: { level: { value: 16 } } });
  });
  it('does not overwrite a value that arrived while an approved choice was waiting offline', async () => {
    await savePatch(db, ian, patch([level(16)]));
    const store = new Map<string, string>();
    let online = false;
    const make = () => new SaveQueue({ uid: 'ian', online: () => online, changed: () => {}, send: (p, approval) => savePatch(db, ian, p, approval),
      storage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) } });
    const original = patch([level(17)], { observedAt: null });
    const chosen = { ...original, changes: [{ ...level(17), settledAt: T2 }] };
    await make().add(chosen, { plan: planOf(merge({ sheet: (await sheet())!.facts }, original)), original });
    await savePatch(db, ian, patch([level(18)], { observedAt: T2 }));
    online = true;
    await make().flush();
    expect(await sheet()).toMatchObject({ facts: { level: { value: 18 } } });
    expect(make().items).toMatchObject([{ status: 'review', approval: { original: { changes: [level(17)] } } }]);
  });
  it('asks again if a fact the owner chose to keep has changed, and saves nothing else', async () => {
    await savePatch(db, ian, patch([level(16)]));
    const place: Change = { section: 'sheet', key: 'location', value: 'Westfall' };
    const original = patch([level(17), place], { observedAt: null });
    const chosen = { ...original, changes: [place] };
    const approval = { plan: planOf(merge({ sheet: (await sheet())!.facts }, original)), original };
    await savePatch(db, ian, patch([level(18)], { observedAt: T2 }));
    expect((await savePatch(db, ian, chosen, approval)).status).toBe('review');
    expect((await sheet())!.facts.location).toBeUndefined();
  });
  it('saves the rest when a kept fact has not changed', async () => {
    await savePatch(db, ian, patch([level(16)]));
    const place: Change = { section: 'sheet', key: 'location', value: 'Westfall' };
    const original = patch([level(17), place], { observedAt: null });
    const approval = { plan: planOf(merge({ sheet: (await sheet())!.facts }, original)), original };
    expect((await savePatch(db, ian, { ...original, changes: [place] }, approval)).status).toBe('saved');
    expect(await sheet()).toMatchObject({ facts: { level: { value: 16 }, location: { value: 'Westfall' } } });
  });
  const quests = (n: number, value = true): Change[] => Array.from({ length: n }, (_, i) => ({ section: 'quests', key: `done.${i + 1}`, value }));
  it('saves a skill whose name contains a slash', async () => {
    const p = patch([{ section: 'sheet', key: 'spell.Bear/Cat Form', value: 'learned' }]);
    expect((await savePatch(db, ian, p)).status).toBe('saved');
    expect(await slip(p.id, 'sheet|spell.Bear_Cat Form')).toMatchObject({ key: 'spell.Bear/Cat Form' });
  });
  it('saves a large update in parts, and nothing twice', async () => {
    const parts = splitPatch(patch(quests(20)));
    for (const { patch: p } of parts) expect((await savePatch(db, ian, p)).status).toBe('saved');
    for (const { patch: p } of parts) expect((await savePatch(db, ian, p)).status).toBe('duplicate');
    expect(Object.keys((await getDoc(doc(db, 'characters/steezi/state/quests'))).data()!.facts)).toHaveLength(20);
    expect(await history()).toBe(3);
    // The same import again, as a new update.
    for (const { patch: p } of splitPatch(patch(quests(20)))) expect((await savePatch(db, ian, p)).status).toBe('nothing');
  });
  it('keeps a part apart from a separate update whose ID looks like one, in either order', async () => {
    for (const partsFirst of [true, false]) {
      const large = patch(quests(8)), other = patch([{ section: 'goals', key: 'note', value: large.id }], { id: `${large.id}-1` });
      const parts = splitPatch(large).map(x => x.patch);
      await env.withSecurityRulesDisabled(async c => { for (const s of ['quests', 'goals']) await deleteDoc(doc(c.firestore() as unknown as Firestore, `characters/steezi/state/${s}`)); });
      for (const p of partsFirst ? [...parts, other] : [other, ...parts]) expect((await savePatch(db, ian, p)).status).toBe('saved');
    }
  });
  it('can undo one part', async () => {
    const [first] = splitPatch(patch(quests(8))).map(x => x.patch);
    await savePatch(db, ian, first!);
    const facts = eachFact((await getDoc(doc(db, 'characters/steezi/state/quests'))).data()!.facts as Record<string, StoredFact<Timestamp>>, loadFact);
    const changes = Object.entries(facts).map(([key, after]) => ({ section: 'quests' as const, key, before: null, after }));
    const undo = undoPatch({ id: first!.id, characterId: 'steezi', changes }, { quests: facts }, 'undo-part-1').patch;
    expect((await savePatch(db, ian, undo)).status).toBe('saved');
    expect((await getDoc(doc(db, 'characters/steezi/state/quests'))).data()!.facts).toEqual({});
  });
  it('refuses a large update that was not cut into parts', async () => {
    await expect(savePatch(db, ian, patch(quests(8)))).rejects.toMatchObject({ code: 'invalid-argument' });
    expect(await history()).toBe(0);
  });
  it('sends only the part that changed back to review', async () => {
    const original = patch(quests(14), { observedAt: T2 });
    const parts = splitPatch(original, { original, seen: {} });
    await savePatch(db, ian, patch([{ section: 'quests', key: 'done.9', value: false }]));
    const done = [];
    for (const p of parts) done.push((await savePatch(db, ian, p.patch, p.approval)).status);
    expect(done).toEqual(['saved', 'review']);
  });
  it('refuses a malformed patch before it reaches the server', async () => {
    await expect(savePatch(db, ian, patch([level('lots' as never)]))).rejects.toMatchObject({ code: 'invalid-argument' });
    expect(await history()).toBe(0);
  });
  it('saves an undo that removes a fact, and an undo of that undo', async () => {
    const p = patch([level(16)]);
    await savePatch(db, ian, p);
    const read = async () => { const d = (await sheet())!; return { sheet: d.facts, removed: { sheet: d.removed ?? {} } }; };
    const undo = async (of: Patch, before: object | null | undefined, after: object | null | undefined) => {
      const u = undoPatch({ id: of.id, characterId: 'steezi', changes: [{ section: 'sheet', key: 'level', before, after }] as never }, await read(), `undo-${of.id}`).patch;
      expect((await savePatch(db, ian, u)).status).toBe('saved');
      return u;
    };
    const fact = (await sheet())!.facts.level;
    const u1 = await undo(p, null, fact);
    expect(await sheet()).toMatchObject({ facts: {}, removed: { level: u1.id } });
    await undo(u1, fact, null);
    expect(await sheet()).toMatchObject({ revision: 3, facts: { level: { value: 16 } } });
    expect((await sheet())!.removed).toBeUndefined();
  });
});
