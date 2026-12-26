import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, type Firestore } from 'firebase/firestore';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { savePatch } from '../../app/src/save.ts';
import { readBackup } from '../../app/src/backup.ts';
import type { Backup } from '../../shared/src/backup.ts';
import { emulatorAdmin } from '../../tools/emulator.ts';
import { restoreInto } from '../../tools/restore.ts';

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-wowf',
    firestore: { host: '127.0.0.1', port: 8180, rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') } });
  await env.clearFirestore();
  execFileSync('node', ['fixtures/seed.ts']);
});
afterAll(async () => { await env.clearFirestore(); await env.cleanup(); });

it('restores a backup exactly, after a trip through a file', async () => {
  const db = env.authenticatedContext('ian').firestore() as unknown as Firestore;
  const before = JSON.parse(JSON.stringify(await readBackup(db))) as Backup;
  expect(Object.keys(before.docs).length).toBeGreaterThan(8);
  expect(Object.keys(before.docs).some(path => path.includes('/changes/'))).toBe(true);
  await env.clearFirestore();
  await restoreInto(emulatorAdmin().db, before);
  expect((await readBackup(db)).docs).toEqual(before.docs);
});
it('restores a backup made before history used slips', async () => {
  const backup = JSON.parse(readFileSync('fixtures/old-history-backup.json', 'utf8')) as Backup;
  const db = env.authenticatedContext('ian').firestore() as unknown as Firestore;
  await env.clearFirestore();
  await restoreInto(emulatorAdmin().db, { ...backup, docs: { ...backup.docs, 'members/ian': { name: 'Ian', role: 'admin' } } });
  const slip = await getDoc(doc(db, 'characters/steezi/updates/old-update-0001/changes/sheet|level'));
  expect(slip.data()).toMatchObject({ section: 'sheet', key: 'level', before: null, after: { value: 16 } });
  // Its facts now hold real timestamps, so the rules accept a newer value on top.
  const next = { schema: 1 as const, id: 'newer-0001', characterId: 'steezi', source: 'player' as const, observedAt: '2026-12-23T10:00:00.000Z', changes: [{ section: 'sheet' as const, key: 'level', value: 17 }] };
  expect((await savePatch(db, { uid: 'ian', name: 'Ian' }, next)).status).toBe('saved');
});
it('restores characters after everything in them', async () => {
  const backup = JSON.parse(JSON.stringify(await readBackup(env.authenticatedContext('ian').firestore() as unknown as Firestore))) as Backup, { db } = emulatorAdmin();
  const facts = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`characters/steezi/state/test-${i}`, { revision: 1, facts: {}, changed: [] }]));
  await env.clearFirestore();
  await restoreInto(db, { ...backup, docs: { ...backup.docs, ...facts } });
  const made = async (path: string) => { const t = (await db.doc(path).get()).createTime!; return t.seconds * 1e6 + t.nanoseconds / 1e3; };
  const last = Math.max(...await Promise.all(Object.keys(facts).map(made)));
  expect(await made('characters/steezi')).toBeGreaterThan(last);
});
it('stops, and does not add the character, when something in it cannot be restored', async () => {
  const { db } = emulatorAdmin(), state = { revision: 1, facts: {}, changed: [] };
  await env.clearFirestore();
  await db.doc('characters/steezi/state/sheet').set(state);
  const docs = { 'characters/steezi': { name: 'Steezi' }, 'characters/steezi/state/sheet': state, 'characters/steezi/state/goals': state };
  await expect(restoreInto(db, { schema: 1, exportedAt: '', docs })).rejects.toThrow(/1 document could not be restored.*state\/sheet/s);
  expect((await db.doc('characters/steezi').get()).exists).toBe(false);
});
it('reports a document that cannot even be sent along with the others', async () => {
  const { db } = emulatorAdmin(), state = { revision: 1, facts: {}, changed: [] };
  await env.clearFirestore();
  await db.doc('characters/steezi/state/sheet').set(state);
  const docs = { 'characters/steezi/state/sheet': state, 'characters/steezi/state': { odd: 'path' }, 'members/ian': { name: 'Ian' } };
  await expect(restoreInto(db, { schema: 1, exportedAt: '', docs })).rejects.toThrow(/2 documents could not be restored/);
});
it('refuses to run its admin tools outside the emulator', () => {
  const { FIRESTORE_EMULATOR_HOST: _, ...rest } = process.env;
  expect(() => execFileSync('node', ['fixtures/seed.ts'], { env: rest, stdio: 'pipe' })).toThrow(/only runs inside the local emulator/);
});
