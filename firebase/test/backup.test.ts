import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, type Firestore } from 'firebase/firestore';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { readBackup } from '../../app/src/backup.ts';
import { fromHistory, type StoredHistory } from '../../shared/src/history.ts';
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
  await env.clearFirestore();
  await restoreInto(emulatorAdmin().db, before);
  expect((await readBackup(db)).docs).toEqual(before.docs);
});
it('restores a backup made before history used maps, and can still read its history', async () => {
  const backup = JSON.parse(readFileSync('fixtures/old-history-backup.json', 'utf8')) as Backup;
  const db = env.authenticatedContext('ian').firestore() as unknown as Firestore;
  await env.clearFirestore();
  await restoreInto(emulatorAdmin().db, backup);
  const record = await getDoc(doc(db, 'characters/steezi/updates/old-update-0001'));
  expect(fromHistory(record.data() as StoredHistory)).toMatchObject([{ section: 'sheet', key: 'level', before: null, after: { value: 16 } }]);
});
it('refuses to run its admin tools outside the emulator', () => {
  const { FIRESTORE_EMULATOR_HOST: _, ...rest } = process.env;
  expect(() => execFileSync('node', ['fixtures/seed.ts'], { env: rest, stdio: 'pipe' })).toThrow(/only runs inside the local emulator/);
});
