import { doc, getDocFromServer, runTransaction, serverTimestamp, Timestamp, type Firestore } from 'firebase/firestore';
import { blockers, merge, sameValue, type Merge } from '../../shared/src/merge.ts';
import { isRestore, SECTIONS, type Facts, type Json, type Patch, type Sections } from '../../shared/src/types.ts';
import type { SaveResult } from './queue.ts';

interface StateDoc { revision: number; lastUpdateId: string; facts: Facts }

const latest = (patch: Patch) => {
  const times = patch.changes.flatMap(c => (isRestore(c) ? [] : [c.observedAt === undefined ? patch.observedAt : c.observedAt]))
    .filter(t => t !== null).map(t => Date.parse(t));
  return times.length ? Timestamp.fromMillis(Math.max(...times)) : null;
};
const plan = (m: Merge) => m.results.map(r => [r.outcome, r.before, r.after]) as unknown as Json;

/**
 * The only way the app saves. Facts and their history record go in together or not at all.
 * Pass the preview a person approved, and the save stops for another look if it would now differ.
 */
export async function savePatch(db: Firestore, writer: { uid: string; name: string }, patch: Patch, preview?: Merge): Promise<SaveResult> {
  try {
    return await attempt(db, writer, patch, preview);
  } catch (e) {
    // Losing a race looks like a refusal: the rules see the winner's record or revision before Firestore retries.
    if ((e as { code?: string }).code !== 'permission-denied') throw e;
    const saved = await getDocFromServer(doc(db, `characters/${patch.characterId}/updates/${patch.id}`));
    return saved.exists() ? { status: 'duplicate' } : attempt(db, writer, patch, preview);
  }
}

function attempt(db: Firestore, writer: { uid: string; name: string }, patch: Patch, preview?: Merge): Promise<SaveResult> {
  const base = `characters/${patch.characterId}`;
  return runTransaction(db, async tx => {
    const updateRef = doc(db, `${base}/updates/${patch.id}`);
    const [update, ...states] = await Promise.all([tx.get(updateRef), ...SECTIONS.map(s => tx.get(doc(db, `${base}/state/${s}`)))]);
    if (update.exists()) return { status: 'duplicate' };

    const stored = Object.fromEntries(SECTIONS.map((s, i) => [s, states[i]!.data() as StateDoc | undefined]));
    const current: Sections = Object.fromEntries(SECTIONS.map(s => [s, stored[s]?.facts ?? {}]));
    const m = merge(current, patch);
    if (blockers(m).length || (preview && !sameValue(plan(m), plan(preview)))) return { status: 'review' };
    if (!m.changed.length) return { status: 'nothing' };

    for (const s of m.changed) {
      tx.set(doc(db, `${base}/state/${s}`), { revision: (stored[s]?.revision ?? 0) + 1, lastUpdateId: patch.id, facts: m.next[s]! });
    }
    tx.set(updateRef, {
      writerUid: writer.uid, writerName: writer.name, source: patch.source,
      observedAt: latest(patch), recordedAt: serverTimestamp(), sections: m.changed, changes: m.applied,
      ...(patch.preparedBy && { preparedBy: patch.preparedBy }),
      ...(patch.note && { note: patch.note }),
      ...(patch.undoes && { undoes: patch.undoes }),
    });
    return { status: 'saved' };
  });
}
