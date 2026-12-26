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
  const write = async (some: [string, unknown][]) => {
    // Every result is collected, because flush() does not report a write that failed.
    const results = Promise.allSettled(some.map(async ([path, data]) => writer.create(db.doc(path), decode(data, (s, n) => new Timestamp(s, n)) as object)));
    await writer.flush();
    const failed = (await results).flatMap((r, i) => (r.status === 'rejected' ? [`${some[i]![0]}: ${(r.reason as Error).message}`] : []));
    if (failed.length) throw new Error(`${failed.length} document${failed.length === 1 ? '' : 's'} could not be restored, so the restore stopped. Clear the emulator and try again.\n${failed.slice(0, 5).join('\n')}`);
  };
  // Characters go last, so everything in them is saved first. An open page starts to follow a character's facts when
  // it appears, and in our tests the emulator sometimes lost a fact written at that same moment.
  const isCharacter = ([path]: [string, unknown]) => /^characters\/[^/]+$/.test(path);
  try {
    await write(entries.filter(e => !isCharacter(e)));
    await write(entries.filter(isCharacter));
  } finally { await writer.close(); }
  return entries.length;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const file = process.argv[2];
  if (!file) { console.error('Usage: npm run restore -- <backup.json>'); process.exit(2); }
  console.log(`Restored ${await restoreInto(emulatorAdmin().db, JSON.parse(readFileSync(file, 'utf8')) as Backup)} documents.`);
}
