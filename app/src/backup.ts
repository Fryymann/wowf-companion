import { collection, collectionGroup, getDocsFromServer, type Firestore, type Query } from 'firebase/firestore';
import { encode, type Backup } from '../../shared/src/backup.ts';

/** Reads everything. Needs a member, because the member list is included. */
export async function readBackup(db: Firestore): Promise<Backup> {
  const docs: Backup['docs'] = {};
  const read = async (from: string | Query) => {
    const found = await getDocsFromServer(typeof from === 'string' ? collection(db, from) : from);
    for (const d of found.docs) docs[d.ref.path] = encode(d.data());
    return found.docs.map(d => d.ref.path);
  };
  const [characters] = await Promise.all([read('characters'), read('pairs'), read('members'), read(collectionGroup(db, 'changes'))]);
  await Promise.all(characters.flatMap(c => [read(`${c}/state`), read(`${c}/updates`)]));
  return { schema: 1, exportedAt: new Date().toISOString(), docs };
}
