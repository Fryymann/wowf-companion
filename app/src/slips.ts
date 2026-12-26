import { inOrder, slipName, type ChangedKeys } from '../../shared/src/history.ts';
import { SECTIONS, type AppliedChange } from '../../shared/src/types.ts';

export interface Slips { changes: AppliedChange[]; complete: boolean }

/**
 * Slips never change, so each update's are read once. During a bad connection Firestore can answer with only some of
 * them, so an answer is kept only when it has every fact the update lists.
 */
export function slipReader(read: (path: string) => Promise<AppliedChange[]>): (path: string, changed: ChangedKeys) => Promise<Slips> {
  const known = new Map<string, Slips>();
  return async (path, changed) => {
    const before = known.get(path);
    if (before) return before;
    const changes = inOrder(await read(path)), names = new Set(changes.map(c => slipName(c.section, c.key)));
    const found = { changes, complete: SECTIONS.every(s => (changed[s] ?? []).every(key => names.has(slipName(s, key)))) };
    if (found.complete) known.set(path, found);
    return found;
  };
}
