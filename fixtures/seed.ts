/** Fills the local emulator with test copies of Steezi and Kaleb Mart, two characters with nothing saved, and fake sign-ins. */
import { readFileSync } from 'node:fs';
import { Timestamp } from 'firebase-admin/firestore';
import quests from '../data/game/quests.json' with { type: 'json' };
import steps from '../data/game/quest-steps.json' with { type: 'json' };
import { changedKeys, eachFact, slipName, storeFact } from '../shared/src/history.ts';
import { merge } from '../shared/src/merge.ts';
import type { Fact } from '../shared/src/types.ts';
import { emulatorAdmin } from '../tools/emulator.ts';
import { importPatch, profileChanges, questFinder, readProfile } from '../tools/legacy.ts';

const { db, auth } = emulatorAdmin();
const toStore = (f: Fact) => storeFact(f, ms => Timestamp.fromMillis(ms));
const users = [['ian', 'Ian', 'admin'], ['kaleb', 'Kaleb', 'player'], ['stranger', 'Stranger', null]] as const;
for (const [uid, name, role] of users) {
  await auth.createUser({ uid, displayName: name, email: `${uid}@example.com`, password: 'emulator-only' }).catch((e: { code?: string }) => {
    if (e.code !== 'auth/uid-already-exists') throw e;
  });
  if (role) await db.doc(`members/${uid}`).set({ name, role });
}

const find = questFinder(quests, steps);
for (const [id, ownerUid] of [['steezi', 'ian'], ['kaleb-mart', 'kaleb']] as const) {
  const p = readProfile(readFileSync(new URL(`../companion/characters/${id}/profile.js`, import.meta.url), 'utf8'));
  await db.doc(`characters/${id}`).set({ ownerUid, name: p.name, race: p.race, class: p.class, edition: 'forever', realm: null, gameId: null });
  const { changes, toCheck } = profileChanges(p, find);
  for (const line of toCheck) console.log(`Quest ID to check for ${p.name}: ${line}`);
  const patch = importPatch(id, '2026-12-18T00:00:00.000Z', 'Test copy of the old profile', changes);
  const m = merge({}, patch);
  for (const s of m.changed) await db.doc(`characters/${id}/state/${s}`).set({ revision: 1, lastUpdateId: patch.id, facts: eachFact(m.next[s]!, toStore), changed: [] });
  await db.doc(`characters/${id}/updates/${patch.id}`).set({
    writerUid: 'ian', writerName: 'Ian', source: 'import', observedAt: Timestamp.fromDate(new Date(patch.observedAt!)), recordedAt: Timestamp.now(),
    changed: changedKeys(m.applied), note: patch.note,
  });
  for (const { section, key, before, after } of m.applied) {
    await db.doc(`characters/${id}/updates/${patch.id}/changes/${slipName(section, key)}`).set({ section, key, before: before && toStore(before), after: after && toStore(after) });
  }
}
for (const [id, ownerUid, name, cls] of [['toki-ironlung', 'ian', 'Toki Ironlung', 'Shaman'], ['philip-fore', 'kaleb', 'Philip Fore', 'Hunter']] as const) {
  await db.doc(`characters/${id}`).set({ ownerUid, name, race: 'Dwarf', class: cls, edition: 'forever', realm: null, gameId: null });
}
await db.doc('pairs/steezi-kaleb').set({ name: 'Steezi and Kaleb', characterIds: ['steezi', 'kaleb-mart'] });
console.log('Seeded test characters.');
process.exit(0);
