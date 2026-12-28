import alchemy from '../../data/game/alchemy.json';
import builds from '../../data/game/builds.json';
import cooking from '../../data/game/cooking.json';
import engineering from '../../data/game/engineering.json';
import leatherworking from '../../data/game/leatherworking.json';
import macros from '../../data/game/macros.json';
import stats from '../../data/game/stats.json';
import tailoring from '../../data/game/tailoring.json';
import ciri from '../../data/plans/ciri-beezi.json';
import steeziKaleb from '../../data/plans/duo-steezi-kaleb.json';
import tokiPhilip from '../../data/plans/duo-toki-philip.json';
import kaleb from '../../data/plans/kaleb-mart.json';
import philip from '../../data/plans/philip-fore.json';
import steezi from '../../data/plans/steezi.json';
import toki from '../../data/plans/toki-ironlung.json';
import wil from '../../data/plans/wil-jones.json';
import type { Builds, Duo } from '../../shared/src/builds.ts';
import type { Cooking, Link, Macros, Plan } from '../../shared/src/guides.ts';
import type { Profession } from '../../shared/src/professions.ts';
import type { Stats } from '../../shared/src/stats.ts';
import { h } from './dom.ts';

export const BUILDS = builds as unknown as Builds;
/** Every guide for two characters. Adding one here is all it takes to show it. */
export const DUOS = [steeziKaleb, tokiPhilip] as unknown as Duo[];
export const COOKING = cooking as unknown as Cooking;
export const MACROS = macros as unknown as Macros;
export const STATS = stats as unknown as Stats;
/** Every profession guide. Adding one here is all it takes to show it. */
export const PROFESSIONS = [alchemy, engineering, leatherworking, tailoring] as unknown as Profession[];
export const PLANS = new Map(([ciri, kaleb, philip, steezi, toki, wil] as unknown as Plan[]).map(p => [p.character, p]));

export const links = (list: Link[]) => list.flatMap((l, i) => [i ? ', ' : '', h('a', { href: l.url, target: '_blank', rel: 'noopener' }, l.name)]);
/** Kept outside the page, because every keystroke redraws it. */
export const search = (id: string, label: string, hint: string, value: string, oninput: (text: string) => void) => [
  h('label', { for: id }, label),
  h('input', { id, type: 'search', class: 'search', autocomplete: 'off', placeholder: hint, value, oninput: (e: Event) => oninput((e.target as HTMLInputElement).value) })];
