import { lastUpdate } from './merge.ts';
import type { AppliedChange, Patch, Sections } from './types.ts';

/** Builds a new update that puts back what an earlier one replaced. History itself is never rewritten. */
export function undoPatch(
  update: { id: string; characterId: string; changes: AppliedChange[] }, current: Sections, newId: string,
): { patch: Patch; skipped: string[] } {
  const skipped: string[] = [];
  const changes = update.changes.flatMap(({ section, key, before }) => {
    if (lastUpdate(current, section, key) !== update.id) {
      skipped.push(`${section}/${key}`);
      return [];
    }
    return [{ section, key, restore: before, expect: update.id }];
  });
  return {
    skipped,
    patch: { schema: 1, id: newId, characterId: update.characterId, source: 'player', observedAt: null, undoes: update.id, changes },
  };
}
