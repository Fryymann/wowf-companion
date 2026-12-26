import { MAX_FACTS_PER_SAVE } from './history.ts';
import { merge, planOf } from './merge.ts';
import type { Json, Patch, Sections } from './types.ts';

/** What the owner looked at: the update as it arrived, and the facts it was compared with. */
export interface Reviewed { original: Patch; seen: Sections }
export interface Part { patch: Patch; approval?: { plan: Json; original: Patch } }

/** Only a part's ID has "~", so no other update can share it. The access rules check this too. */
export const partId = (id: string, part: number) => `${id}~${part}`;
/** The update that a part was cut from. Any other ID is returned as it is. */
export const updateOf = (id: string) => id.split('~')[0]!;

/**
 * Cuts a large update into parts the server can check. Each part is a complete update with its own ID and approval.
 * The same update always gives the same parts, so sending it twice still changes nothing the second time.
 */
export function splitPatch(patch: Patch, reviewed?: Reviewed): Part[] {
  const rows = (reviewed?.original ?? patch).changes;
  const approve = (original: Patch) => reviewed && { plan: planOf(merge(reviewed.seen, original)), original };
  if (rows.length <= MAX_FACTS_PER_SAVE) {
    const approval = reviewed && approve(reviewed.original);
    return [{ patch, ...(approval && { approval }) }];
  }
  const name = (c: { section: string; key: string }) => `${c.section}/${c.key}`;
  const parts = Math.ceil(rows.length / MAX_FACTS_PER_SAVE);
  return Array.from({ length: parts }, (_, i): Part => {
    const mine = rows.slice(i * MAX_FACTS_PER_SAVE, (i + 1) * MAX_FACTS_PER_SAVE), names = new Set(mine.map(name));
    const numbered = { id: partId(patch.id, i + 1), part: i + 1, parts };
    const approval = reviewed && approve({ ...reviewed.original, ...numbered, changes: mine });
    return { patch: { ...patch, ...numbered, changes: patch.changes.filter(c => names.has(name(c))) }, ...(approval && { approval }) };
    // A part can end up empty when the owner kept every current value in it.
  }).filter(p => p.patch.changes.length);
}
