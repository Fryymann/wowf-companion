import { BASE_KEY, baseOf } from '../../shared/src/base.ts';
import { h } from './dom.ts';
import { zoneName } from './format.ts';
import { canEdit, isPending, sections, state, tap, type Character } from './store.ts';
import { signIn, signInProblem } from './views/settings.ts';

/** One character, or both in a pair. */
export const group = (id: string): Character[] => (state.pairs.get(id)?.characterIds ?? [id]).flatMap(i => state.characters.get(i) ?? []);
export const firstName = (p: { name: string }) => p.name.split(' ')[0]!;
export const base = (id: string) => baseOf(sections(id));
export const setBase = (id: string, zone: string | null) => void tap(id, { section: 'goals', key: BASE_KEY, value: zone });
type Who = Pick<Character, 'id' | 'name'>;

/** Stands where a base would be chosen while nobody is signed in. Nothing shows until Firebase has said so. */
export const signInToChoose = (where: string, what = 'choose a base') => state.signInKnown && !state.user && h('div', { class: 'message', 'data-testid': 'base-sign-in' }, h('p', null, `Sign in to ${what}.`),
  h('button', { id: `${where}-sign-in`, class: 'primary', onclick: () => signIn() }, 'Sign in with Google'), signInProblem() && h('p', { role: 'alert' }, signInProblem()));

/** Buttons that make a zone the base of each character, for the ones this player can change. Signed out, it offers to sign in. */
export function baseButtons(zone: string, people: Who[], where: string) {
  if (!state.user) return signInToChoose(`${where}-${zone}`);
  const own = people.filter(p => canEdit(p.id));
  return own.length > 0 && h('div', { class: 'choice', role: 'group', 'aria-label': `Operate out of ${zoneName(zone)}` }, own.map(p => {
    const on = base(p.id) === zone;
    return h('button', { id: `${where}-base-${p.id}-${zone}`, 'aria-pressed': String(on), class: isPending(p.id, 'goals', BASE_KEY) && 'pending', onclick: () => setBase(p.id, on ? null : zone) }, on ? `${firstName(p)} is based here` : `Base ${firstName(p)} here`);
  }));
}
/** Says on a zone's title who is based there. */
export function basedHere(zone: string, people: Who[]) {
  const here = people.filter(p => base(p.id) === zone);
  return here.length > 0 && h('span', { class: 'tag home' }, `${here.map(firstName).join(' and ')} based here`);
}
