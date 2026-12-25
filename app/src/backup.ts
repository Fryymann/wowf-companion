import { collection, getDocsFromServer, type Firestore } from 'firebase/firestore';
import { encode, type Backup } from '../../shared/src/backup.ts';

/** Reads everything. Needs a member, because the member list is included. */
export async function readBackup(db: Firestore): Promise<Backup> {
  const docs: Backup['docs'] = {};
  const read = async (path: string) => {
    const found = await getDocsFromServer(collection(db, path));
    for (const d of found.docs) docs[d.ref.path] = encode(d.data());
    return found.docs.map(d => d.ref.path);
  };
  const [characters] = await Promise.all([read('characters'), read('pairs'), read('members')]);
  await Promise.all(characters.flatMap(c => [read(`${c}/state`), read(`${c}/updates`)]));
  return { schema: 1, exportedAt: new Date().toISOString(), docs };
}
