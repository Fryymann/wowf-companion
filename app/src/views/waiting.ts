import { merge } from '../../../shared/src/merge.ts';
import { h } from '../dom.ts';
import { PLANS } from '../guides.ts';
import { canEdit, newId, sections, state } from '../store.ts';
import { signIn, signInProblem } from './settings.ts';
import { review } from './updates.ts';

/** Facts from screenshots that nobody has saved yet, on every page where a player would look for them. */
export function waitingUpdate(id: string) {
  const c = state.characters.get(id), snapshot = PLANS.get(id)?.snapshot;
  if (!c || !snapshot || !state.signInKnown) return null;
  if (state.user && !canEdit(id)) return null;
  // A fact the player chose to keep stays a conflict, so conflicts alone do not bring the offer back.
  const news = merge(sections(id), snapshot).applied.length;
  if (!news) return null;
  const facts = `${news} ${news === 1 ? 'fact' : 'facts'} from screenshots ${news === 1 ? 'is' : 'are'} ready for ${c.name}, but not saved yet.`;
  return h('div', { class: 'message filters', 'data-testid': 'snapshot' }, h('p', null, `${facts} ${state.user ? 'Check them, then save them all at once.' : 'You are not signed in, so sign in to check and save them.'}`),
    // A new ID each time, so facts that were undone can be saved again.
    state.user ? h('button', { id: 'snapshot', class: 'primary', onclick: () => review({ ...snapshot, id: newId() }) }, 'Check and save')
      : h('button', { id: 'snapshot-sign-in', class: 'primary', onclick: () => signIn() }, 'Sign in with Google'),
    !state.user && signInProblem() && h('p', { role: 'alert' }, signInProblem()));
}
