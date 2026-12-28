import { gearReadiness } from '../../shared/src/atlas.ts';
import type { GearPick } from '../../shared/src/guides.ts';
import { pieces, planKey, planned, slug, targets, type Piece, type PlanKind, type PlanStatus } from '../../shared/src/plan.ts';
import type { Sections } from '../../shared/src/types.ts';
import { h } from './dom.ts';
import { ANYWHERE, planNames, QUESTS, ZONES } from './format.ts';
import { canEdit, isPending, sections, tap, type Character } from './store.ts';

type Suggested = (GearPick & { slot: string })[];
/** Suggestions by character. Empty until the guides have loaded, so the Atlas can open without them. */
const suggested = new Map<string, Suggested>();
export function addSuggested(from: { gear: Map<string, Suggested>; talents: string[]; directions: (readonly [id: string, name: string])[] }) {
  for (const [id, list] of from.gear) suggested.set(id, list);
  for (const name of [...from.talents, ...[...from.gear.values()].flat().map(p => p.name)]) planNames.set(slug(name), name);
  for (const [id, name] of from.directions) planNames.set(id, name);
}
export const piecesFor = (c: Pick<Character, 'id' | 'class'>) => pieces(c.class, ZONES, ANYWHERE, suggested.get(c.id) ?? []);
export const setPlan = (id: string, kind: PlanKind, what: string, status: PlanStatus | null) => void tap(id, { section: 'goals', key: planKey(kind, what), value: status });
export const planPending = (id: string, kind: PlanKind, what: string) => isPending(id, 'goals', planKey(kind, what));

/** A checkbox that puts one thing in a character's plan or takes it out. Someone who cannot change it only sees what is in it. `who` is for lists about more than one character. */
export function planTick(c: { id: string; name: string }, kind: PlanKind, name: string, where: string, o: { who?: string; id?: string } = {}) {
  const what = o.id ?? slug(name), status = planned(sections(c.id), kind).get(what);
  const text = planPending(c.id, kind, what) ? 'Waiting to save' : status === 'got' ? 'Got it' : status ? 'In the plan' : 'Add to plan';
  if (!canEdit(c.id)) return status && h('span', { class: 'tag home' }, o.who && `${o.who}: `, text);
  return h('label', { class: `tick plan${status ? ' on' : ''}` },
    h('input', { type: 'checkbox', id: `${where}-plan-${kind}-${c.id}-${what}`, checked: !!status, 'aria-label': `${name} in ${c.name}’s plan`,
      onchange: (e: Event) => {
        const box = e.target as HTMLInputElement;
        box.focus({ preventScroll: true }); // Safari does not do this for a tap, and redraw keeps what has focus in place.
        setPlan(c.id, kind, what, box.checked ? 'wanted' : null);
      } }),
    h('span', null, o.who, h('small', null, text)));
}

export type Ready = ReturnType<typeof gearReadiness>;
export interface Target extends Piece { ready: Ready }
/** What a character still wants, grouped by where it comes from. Pass a list of places to look only there. */
export function targetsByPlace(p: Pick<Character, 'id' | 'class'> & { s: Sections }): { place: Piece['place']; list: Target[] }[] {
  const want = targets(p.s);
  if (!want.size) return [];
  const list = piecesFor(p).filter(x => want.has(x.id)).map(x => ({ ...x, ready: gearReadiness(x.g, QUESTS, p, x.place) }));
  const rank = (r: Ready) => (r === null ? 0 : { now: 0, hard: 1, unknown: 2, later: 3 }[r]);
  const best = (l: Target[]) => Math.min(...l.map(x => rank(x.ready)));
  return [...Map.groupBy(list, x => x.place)].map(([place, l]) => ({ place, list: l.sort((a, b) => rank(a.ready) - rank(b.ready) || a.g.name.localeCompare(b.g.name, 'en')) }))
    .sort((a, b) => best(a.list) - best(b.list) || b.list.length - a.list.length || (a.place?.minLevel ?? 99) - (b.place?.minLevel ?? 99));
}
/** Says on a place's title how many planned pieces come from it. */
export function plannedHere(place: string, people: (Pick<Character, 'id' | 'class'> & { s: Sections })[]) {
  const n = people.reduce((sum, p) => { const want = targets(p.s); return sum + (want.size ? piecesFor(p).filter(x => x.place?.id === place && want.has(x.id)).length : 0); }, 0);
  return n > 0 && h('span', { class: 'tag home' }, `${n} planned`);
}
