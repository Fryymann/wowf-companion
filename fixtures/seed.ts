/** Fills the local emulator with test copies of Steezi and Kaleb Mart, and fake sign-ins. */
import { readFileSync } from 'node:fs';
import { Timestamp } from 'firebase-admin/firestore';
import quests from '../data/game/quests.json' with { type: 'json' };
import { merge } from '../shared/src/merge.ts';
import { emulatorAdmin } from '../tools/emulator.ts';
import { importPatch, profileChanges, readProfile } from '../tools/legacy.ts';

const { db, auth } = emulatorAdmin();
const users = [['ian', 'Ian', 'admin'], ['kaleb', 'Kaleb', 'player'], ['stranger', 'Stranger', null]] as const;
for (const [uid, name, role] of users) {
  await auth.createUser({ uid, displayName: name, email: `${uid}@example.com`, password: 'emulator-only' }).catch((e: { code?: string }) => {
    if (e.code !== 'auth/uid-already-exists') throw e;
  });
  if (role) await db.doc(`members/${uid}`).set({ name, role });
}

const ids = new Map(quests.map(q => [q.name, q.id]));
for (const [id, ownerUid] of [['steezi', 'ian'], ['kaleb-mart', 'kaleb']] as const) {
  const p = readProfile(readFileSync(new URL(`../companion/characters/${id}/profile.js`, import.meta.url), 'utf8'));
  await db.doc(`characters/${id}`).set({ ownerUid, name: p.name, race: p.race, class: p.class, edition: 'forever', realm: null, gameId: null });
  const patch = importPatch(id, '2026-12-18T00:00:00.000Z', 'Test copy of the old profile', profileChanges(p, ids));
  const m = merge({}, patch);
  for (const s of m.changed) await db.doc(`characters/${id}/state/${s}`).set({ revision: 1, lastUpdateId: patch.id, facts: m.next[s] });
  await db.doc(`characters/${id}/updates/${patch.id}`).set({
    writerUid: 'ian', writerName: 'Ian', source: 'import', observedAt: Timestamp.fromDate(new Date(patch.observedAt!)), recordedAt: Timestamp.now(),
    sections: m.changed, changes: m.applied, note: patch.note,
  });
}
await db.doc('pairs/steezi-kaleb').set({ name: 'Steezi and Kaleb', characterIds: ['steezi', 'kaleb-mart'] });
console.log('Seeded test characters.');
process.exit(0);
