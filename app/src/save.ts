import { doc, getDocFromServer, runTransaction, serverTimestamp, Timestamp, type Firestore } from 'firebase/firestore';
import { changedKeys, eachFact, loadFact, MAX_FACTS_PER_SAVE, slipName, storeFact, type StoredFact } from '../../shared/src/history.ts';
import { blockers, merge, planOf, sameValue } from '../../shared/src/merge.ts';
import { checkPatch } from '../../shared/src/validate.ts';
import { isRestore, SECTIONS, type Fact, type Patch, type Sections } from '../../shared/src/types.ts';
import type { Approval, SaveResult } from './queue.ts';

interface StateDoc { revision: number; lastUpdateId: string; facts: Record<string, StoredFact<Timestamp>>; removed?: Record<string, string> }

const toStore = (f: Fact) => storeFact(f, Timestamp.fromMillis);
const latest = (patch: Patch) => {
  const times = patch.changes.flatMap(c => (isRestore(c) ? [] : [c.observedAt === undefined ? patch.observedAt : c.observedAt]))
    .filter(t => t !== null).map(t => Date.parse(t));
  return times.length ? Timestamp.fromMillis(Math.max(...times)) : null;
};

/**
 * The only way the app saves. Facts, the history record and one slip per changed fact go in together or not at all.
 * The access rules check every slip, so one save can change only a few facts. `splitPatch` cuts up larger updates.
 * Pass what a person approved, and the save stops for another look if anything they saw has changed.
 */
export async function savePatch(db: Firestore, writer: { uid: string; name: string }, input: Patch, approval?: Approval): Promise<SaveResult> {
  // A waiting change was read back from browser storage, so its type is only a promise until it is checked.
  const checked = (p: Patch) => {
    const { patch, errors } = checkPatch(p);
    if (!patch) throw Object.assign(new Error(errors.join(' ')), { code: 'invalid-argument' });
    return patch;
  };
  const patch = checked(input), approved = approval && { ...approval, original: checked(approval.original) };
  try {
    return await attempt(db, writer, patch, approved);
  } catch (e) {
    // Losing a race looks like a refusal: the rules see the winner's record or revision before Firestore retries.
    if ((e as { code?: string }).code !== 'permission-denied') throw e;
    const saved = await getDocFromServer(doc(db, `characters/${patch.characterId}/updates/${patch.id}`));
    return saved.exists() ? { status: 'duplicate' } : attempt(db, writer, patch, approved);
  }
}

function attempt(db: Firestore, writer: { uid: string; name: string }, patch: Patch, approved?: Approval): Promise<SaveResult> {
  const base = `characters/${patch.characterId}`;
  return runTransaction(db, async tx => {
    const updateRef = doc(db, `${base}/updates/${patch.id}`);
    const [update, ...states] = await Promise.all([tx.get(updateRef), ...SECTIONS.map(s => tx.get(doc(db, `${base}/state/${s}`)))]);
    if (update.exists()) return { status: 'duplicate' };

    const stored = Object.fromEntries(SECTIONS.map((s, i) => [s, states[i]!.data() as StateDoc | undefined]));
    const current: Sections = Object.fromEntries(SECTIONS.map(s => [s, eachFact(stored[s]?.facts ?? {}, loadFact)]));
    current.removed = Object.fromEntries(SECTIONS.map(s => [s, stored[s]?.removed ?? {}]));
    const m = merge(current, patch);
    if (blockers(m).length || (approved && !sameValue(planOf(merge(current, approved.original)), approved.plan))) return { status: 'review' };
    if (!m.changed.length) return { status: 'nothing' };

    if (m.applied.length > MAX_FACTS_PER_SAVE) {
      throw Object.assign(new Error(`One save can change at most ${MAX_FACTS_PER_SAVE} facts.`), { code: 'invalid-argument' });
    }

    const changed = changedKeys(m.applied);
    for (const s of m.changed) {
      const removed = m.next.removed?.[s] ?? {};
      tx.set(doc(db, `${base}/state/${s}`), {
        revision: (stored[s]?.revision ?? 0) + 1, lastUpdateId: patch.id, facts: eachFact(m.next[s]!, toStore), changed: changed[s]!, ...(Object.keys(removed).length && { removed }),
      });
    }
    tx.set(updateRef, {
      writerUid: writer.uid, writerName: writer.name, source: patch.source,
      observedAt: latest(patch), recordedAt: serverTimestamp(), changed,
      ...(patch.preparedBy && { preparedBy: patch.preparedBy }),
      ...(patch.note && { note: patch.note }),
      ...(patch.undoes && { undoes: patch.undoes }),
      ...(patch.part && { part: patch.part, parts: patch.parts }),
    });
    for (const { section, key, before, after } of m.applied) {
      tx.set(doc(updateRef, 'changes', slipName(section, key)), { section, key, before: before && toStore(before), after: after && toStore(after) });
    }
    return { status: 'saved' };
  });
}
