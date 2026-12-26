/** Loads a backup into the local emulator: npm run emulate -- "npm run restore -- <file>" */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { decode, type Backup } from '../shared/src/backup.ts';
import { upgradeDocs } from '../shared/src/upgrade.ts';
import { emulatorAdmin } from './emulator.ts';

export async function restoreInto(db: Firestore, backup: Backup): Promise<number> {
  if (backup.schema !== 1) throw new Error('This backup format is not supported.');
  const writer = db.bulkWriter();
  const entries = Object.entries(upgradeDocs(backup.docs));
  const write = ([path, data]: [string, unknown]) => void writer.create(db.doc(path), decode(data, (s, n) => new Timestamp(s, n)) as object);
  // Characters go last. An open page starts to follow a character's facts when it appears, and the emulator can lose
  // facts written at that same moment until the next change.
  const isCharacter = ([path]: [string, unknown]) => /^characters\/[^/]+$/.test(path);
  entries.filter(e => !isCharacter(e)).forEach(write);
  await writer.flush();
  entries.filter(isCharacter).forEach(write);
  await writer.close();
  return entries.length;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const file = process.argv[2];
  if (!file) { console.error('Usage: npm run restore -- <backup.json>'); process.exit(2); }
  console.log(`Restored ${await restoreInto(emulatorAdmin().db, JSON.parse(readFileSync(file, 'utf8')) as Backup)} documents.`);
}
