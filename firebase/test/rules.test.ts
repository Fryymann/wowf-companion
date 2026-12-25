import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch, type Firestore } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let env: RulesTestEnvironment;
const as = (uid: string | null) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore() as unknown as Firestore;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-wowf',
    firestore: { host: '127.0.0.1', port: 8180, rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'members/ian'), { name: 'Ian', role: 'admin' });
    await setDoc(doc(db, 'members/kaleb'), { name: 'Kaleb', role: 'player' });
    await setDoc(doc(db, 'characters/steezi'), { ownerUid: 'ian', name: 'Steezi' });
    await setDoc(doc(db, 'characters/kaleb-mart'), { ownerUid: 'kaleb', name: 'Kaleb Mart' });
    await setDoc(doc(db, 'pairs/duo'), { characterIds: ['steezi', 'kaleb-mart'] });
  });
});

const fact = (id: string) => ({ value: 16, observedAt: '2026-12-22T00:00:00Z', source: 'player', confidence: 'confirmed', updateId: id });
interface Opts { id?: string; revision?: number; section?: string; update?: object | null; state?: object | null; sections?: string[] }
/** One save the way the app does it, with pieces that each test can break. */
function save(uid: string | null, character: string, o: Opts = {}) {
  const db = as(uid), b = writeBatch(db);
  const id = o.id ?? 'update-0001', section = o.section ?? 'sheet';
  if (o.state !== null) {
    b.set(doc(db, `characters/${character}/state/${section}`), { revision: o.revision ?? 1, lastUpdateId: id, facts: { level: fact(id) }, ...o.state });
  }
  if (o.update !== null) {
    b.set(doc(db, `characters/${character}/updates/${id}`), {
      writerUid: uid ?? 'nobody', writerName: 'Someone', source: 'player', recordedAt: serverTimestamp(), observedAt: null,
      sections: o.sections ?? [section], before: { [section]: id === 'update-0001' ? {} : { level: fact('update-0001') } }, after: { [section]: { level: fact(id) } }, ...o.update,
    });
  }
  return b.commit();
}

describe('viewing', () => {
  it('lets anyone read characters, state, history and pairs', async () => {
    await save('ian', 'steezi');
    for (const uid of [null, 'stranger', 'kaleb']) {
      const db = as(uid);
      await assertSucceeds(getDocs(collection(db, 'characters')));
      await assertSucceeds(getDocs(collection(db, 'characters/steezi/state')));
      await assertSucceeds(getDocs(collection(db, 'characters/steezi/updates')));
      await assertSucceeds(getDocs(collection(db, 'pairs')));
    }
  });
  it('shows the member list only to members', async () => {
    await assertFails(getDocs(collection(as(null), 'members')));
    await assertFails(getDocs(collection(as('stranger'), 'members')));
    await assertFails(getDoc(doc(as('stranger'), 'members/ian')));
    await assertSucceeds(getDocs(collection(as('kaleb'), 'members')));
  });
  it('lets a newcomer check whether they have been added', () => assertSucceeds(getDoc(doc(as('stranger'), 'members/stranger'))));
});

describe('who can save', () => {
  it('refuses signed-out visitors and strangers', async () => {
    await assertFails(save(null, 'steezi'));
    await assertFails(save('stranger', 'steezi'));
  });
  it('lets each player save only their own character', async () => {
    await assertSucceeds(save('kaleb', 'kaleb-mart'));
    await assertFails(save('kaleb', 'steezi'));
  });
  it('lets the admin save both', async () => {
    await assertSucceeds(save('ian', 'steezi'));
    await assertSucceeds(save('ian', 'kaleb-mart'));
  });
  it('refuses an owner who is no longer a member', async () => {
    await env.withSecurityRulesDisabled(c => deleteDoc(doc(c.firestore() as unknown as Firestore, 'members/kaleb')));
    await assertFails(save('kaleb', 'kaleb-mart'));
  });
  it('refuses a character that does not exist', () => assertFails(save('ian', 'nobody')));
  it('never lets the app change members, ownership or pairs', async () => {
    const db = as('ian');
    await assertFails(setDoc(doc(db, 'members/stranger'), { name: 'X', role: 'player' }));
    await assertFails(updateDoc(doc(db, 'characters/steezi'), { ownerUid: 'kaleb' }));
    await assertFails(setDoc(doc(db, 'characters/new'), { ownerUid: 'ian' }));
    await assertFails(setDoc(doc(db, 'pairs/duo'), {}));
    await assertFails(setDoc(doc(as('kaleb'), 'members/kaleb'), { name: 'Kaleb', role: 'admin' }));
  });
});

describe('how a save must look', () => {
  it('raises the revision by exactly one', async () => {
    await assertFails(save('ian', 'steezi', { revision: 2 }));
    await assertSucceeds(save('ian', 'steezi'));
    await assertFails(save('ian', 'steezi', { id: 'update-0002', revision: 1 }));
    await assertFails(save('ian', 'steezi', { id: 'update-0002', revision: 3 }));
    await assertSucceeds(save('ian', 'steezi', { id: 'update-0002', revision: 2 }));
  });
  it('needs state and history together', async () => {
    await assertFails(save('ian', 'steezi', { update: null }));
    await assertFails(save('ian', 'steezi', { state: null }));
    await assertFails(save('ian', 'steezi', { sections: ['sheet', 'quests'] }));
    await assertFails(save('ian', 'steezi', { sections: ['quests'] }));
    await assertFails(save('ian', 'steezi', { sections: [] }));
  });
  it('cannot reuse an old history record', async () => {
    await assertSucceeds(save('ian', 'steezi'));
    await assertFails(save('ian', 'steezi', { revision: 2, update: null }));
    await assertFails(save('ian', 'steezi', { revision: 2 }));
  });
  it('records the real writer and the server time', async () => {
    await assertFails(save('ian', 'steezi', { update: { writerUid: 'kaleb' } }));
    await assertFails(save('ian', 'steezi', { update: { recordedAt: Timestamp.fromMillis(0) } }));
  });
  it('refuses future observations but allows small clock differences', async () => {
    await assertFails(save('ian', 'steezi', { update: { observedAt: Timestamp.fromMillis(Date.now() + 3_600_000) } }));
    await assertSucceeds(save('ian', 'steezi', { update: { observedAt: Timestamp.fromMillis(Date.now() + 60_000) } }));
  });
  it('refuses unexpected fields, sections and wrong types', async () => {
    await assertFails(save('ian', 'steezi', { state: { ownerUid: 'ian' } }));
    await assertFails(save('ian', 'steezi', { state: { facts: 'lots' } }));
    await assertFails(save('ian', 'steezi', { update: { extra: 1 } }));
    await assertFails(save('ian', 'steezi', { update: { source: 'rumour' } }));
    await assertFails(save('ian', 'steezi', { update: { note: 'x'.repeat(1001) } }));
    await assertFails(save('ian', 'steezi', { section: 'plan' }));
  });
  it('accepts a save that covers all three sections', async () => {
    const db = as('kaleb'), b = writeBatch(db), id = 'update-0001';
    for (const s of ['sheet', 'quests', 'goals']) b.set(doc(db, `characters/kaleb-mart/state/${s}`), { revision: 1, lastUpdateId: id, facts: { x: fact(id) } });
    b.set(doc(db, `characters/kaleb-mart/updates/${id}`), { writerUid: 'kaleb', writerName: 'Kaleb', source: 'import', recordedAt: serverTimestamp(),
      observedAt: null, sections: ['sheet', 'quests', 'goals'], before: { sheet: {}, quests: {}, goals: {} },
      after: { sheet: { x: fact(id) }, quests: { x: fact(id) }, goals: { x: fact(id) } }, preparedBy: 'Codex', note: 'n', undoes: 'update-0000' });
    await assertSucceeds(b.commit());
  });
  describe('history that disagrees with the saved facts', () => {
    const second = (update: object, state: object = {}) => save('ian', 'steezi', { id: 'update-0002', revision: 2, update, state });
    const old = fact('update-0001'), now = fact('update-0002');
    beforeEach(() => assertSucceeds(save('ian', 'steezi')));
    it('accepts a true record', () => assertSucceeds(second({})));
    it('refuses a wrong new value', () => assertFails(second({ after: { sheet: { level: { ...now, value: 60 } } } })));
    it('refuses a wrong earlier value', () => assertFails(second({ before: { sheet: { level: { ...old, value: 3 } } } })));
    it('refuses to call a changed fact new', () => assertFails(second({ before: { sheet: {} } })));
    it('refuses to leave out a change', () => assertFails(second({}, { facts: { level: now, location: now } })));
    it('refuses to hide a removed fact', () => assertFails(second({ before: { sheet: {} }, after: { sheet: { location: now } } }, { facts: { location: now } })));
    it('refuses to list a change that did not happen', () => assertFails(second({ after: { sheet: { level: now, location: now } } })));
    it('refuses a save that changes nothing', () => assertFails(second({ before: { sheet: {} }, after: { sheet: {} } }, { facts: { level: old } })));
    it('refuses records for sections that were not saved', () => assertFails(second({ after: { sheet: { level: now }, goals: { note: now } } })));
    it('accepts a removal only with a record of it', async () => {
      const gone = { facts: {}, removed: { level: 'update-0002' } };
      await assertFails(second({}, gone));
      await assertSucceeds(second({ after: { sheet: {} } }, gone));
    });
    it('refuses a fact that is both saved and removed', () => assertFails(second({}, { removed: { level: 'update-0002' } })));
  });
  it('keeps history and state permanent', async () => {
    await assertSucceeds(save('ian', 'steezi'));
    const db = as('ian');
    await assertFails(updateDoc(doc(db, 'characters/steezi/updates/update-0001'), { note: 'changed' }));
    await assertFails(deleteDoc(doc(db, 'characters/steezi/updates/update-0001')));
    await assertFails(deleteDoc(doc(db, 'characters/steezi/state/sheet')));
  });
});
