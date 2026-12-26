import cooking from '../../data/game/cooking.json';
import macros from '../../data/game/macros.json';
import ciri from '../../data/plans/ciri-beezi.json';
import kaleb from '../../data/plans/kaleb-mart.json';
import steezi from '../../data/plans/steezi.json';
import wil from '../../data/plans/wil-jones.json';
import type { Cooking, Link, Macros, Plan } from '../../shared/src/guides.ts';
import { h } from './dom.ts';

export const COOKING = cooking as unknown as Cooking;
export const MACROS = macros as unknown as Macros;
export const PLANS = new Map(([ciri, kaleb, steezi, wil] as unknown as Plan[]).map(p => [p.character, p]));

export const links = (list: Link[]) => list.flatMap((l, i) => [i ? ', ' : '', h('a', { href: l.url, target: '_blank', rel: 'noopener' }, l.name)]);
/** Kept outside the page, because every keystroke redraws it. */
export const search = (id: string, label: string, hint: string, value: string, oninput: (text: string) => void) => [
  h('label', { for: id }, label),
  h('input', { id, type: 'search', class: 'search', autocomplete: 'off', placeholder: hint, value, oninput: (e: Event) => oninput((e.target as HTMLInputElement).value) })];
