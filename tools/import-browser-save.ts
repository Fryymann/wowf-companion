/**
 * Turns one old companion browser save into a patch to paste into the app's Updates screen.
 *   npm run -s import:save -- <character-id> <export.json> [time it was true, ISO]
 * It only prints. Nothing is saved until the player reviews and applies the patch.
 */
import { readFileSync } from 'node:fs';
import { parsePatch } from '../shared/src/validate.ts';
import { browserSaveChanges, importPatch } from './legacy.ts';

const [characterId, file, when = null] = process.argv.slice(2);
if (!characterId || !file) {
  console.error('Usage: npm run -s import:save -- <character-id> <export.json> [ISO time]');
  process.exit(2);
}
try {
  const { changes, notImported } = browserSaveChanges(JSON.parse(readFileSync(file, 'utf8')));
  for (const line of notImported) console.error(`Not imported: ${line}`);
  if (!changes.length) {
    console.error('No importable changes in this file, so there is nothing to paste.');
    process.exit(0);
  }
  const { patch, errors } = parsePatch(importPatch(characterId, when, 'Old companion page, saved in the browser', changes));
  if (!patch) throw new Error(errors.join('\n'));
  if (!when) console.error('No time given, so anything that differs from the app will need your decision.');
  console.log(JSON.stringify(patch, null, 2));
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
