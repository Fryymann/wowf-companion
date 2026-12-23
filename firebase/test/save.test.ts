import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, setDoc, type Firestore } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { savePatch } from '../../app/src/save.ts';
import { merge } from '../../shared/src/merge.ts';
import type { Change, Patch } from '../../shared/src/types.ts';

let env: RulesTestEnvironment, db: Firestore;
const ian = { uid: 'ian', name: 'Ian' };
const T1 = '2026-12-20T10:00:00.000Z', T2 = '2026-12-21T10:00:00.000Z';
let n = 0;
const patch = (changes: Change[], more: Partial<Patch> = {}): Patch =>
  ({ schema: 1, id: `patch-${String(++n).padStart(4, '0')}`, characterId: 'steezi', source: 'player', observedAt: T1, changes, ...more });
const level = (value: number): Change => ({ section: 'sheet', key: 'level', value });
const sheet = async () => (await getDoc(doc(db, 'characters/steezi/state/sheet'))).data();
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
    expect(saved).toMatchObject({ writerUid: 'ian', preparedBy: 'Codex', sections: ['sheet', 'quests'] });
    expect(saved!.changes).toHaveLength(2);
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
    expect((await savePatch(db, ian, p, preview)).status).toBe('review');
    expect(await sheet()).toMatchObject({ facts: { level: { value: 16 } } });
  });
});
