import { changed, state } from './store.ts';

// Who is being played is a choice for this browser only, so it is not saved with the characters.
const KEY = 'wowf-playing';
let chosen = read();
function read() { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } }

/** The character this browser is playing: the one last chosen, or else the player's own first one. */
export const playing = () => state.characters.get(chosen) ?? [...state.characters.values()].find(c => c.ownerUid === state.user?.uid) ?? [...state.characters.values()][0];
export function play(id: string) {
  chosen = id;
  try { localStorage.setItem(KEY, id); } catch { /* Storage is full or blocked: the choice lasts until the page is reloaded. */ }
  changed();
}
/** The other character of the pair this one belongs to. */
export const partnerOf = (id: string) => {
  const other = [...state.pairs.values()].find(p => p.characterIds.includes(id))?.characterIds.find(x => x !== id);
  return other ? state.characters.get(other) : undefined;
};
