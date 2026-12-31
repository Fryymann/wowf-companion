import alchemy from '../../data/game/alchemy.json';
import bases from '../../data/game/bases.json';
import builds from '../../data/game/builds.json';
import cities from '../../data/game/cities.json';
import cooking from '../../data/game/cooking.json';
import enchanting from '../../data/game/enchanting.json';
import engineering from '../../data/game/engineering.json';
import fishing from '../../data/game/fishing.json';
import leatherworking from '../../data/game/leatherworking.json';
import macros from '../../data/game/macros.json';
import stats from '../../data/game/stats.json';
import tailoring from '../../data/game/tailoring.json';
import zoneGuide from '../../data/game/zone-guide.json';
import ciri from '../../data/plans/ciri-beezi.json';
import steeziKaleb from '../../data/plans/duo-steezi-kaleb.json';
import tokiPhilip from '../../data/plans/duo-toki-philip.json';
import kaleb from '../../data/plans/kaleb-mart.json';
import philip from '../../data/plans/philip-fore.json';
import steezi from '../../data/plans/steezi.json';
import toki from '../../data/plans/toki-ironlung.json';
import wil from '../../data/plans/wil-jones.json';
import type { Bases } from '../../shared/src/base.ts';
import type { Builds, Duo } from '../../shared/src/builds.ts';
import { cityQuests, type Cities } from '../../shared/src/cities.ts';
import type { Fishing } from '../../shared/src/fishing.ts';
import type { Cooking, Macros, Plan } from '../../shared/src/guides.ts';
import { directionId } from '../../shared/src/plan.ts';
import type { Profession } from '../../shared/src/professions.ts';
import type { Stats } from '../../shared/src/stats.ts';
import { fillZones, type ZoneGuide } from '../../shared/src/zone-guide.ts';
import { h } from './dom.ts';
import { QUESTS, ZONES } from './format.ts';

export const BASES = bases as unknown as Bases;
export const BUILDS = builds as unknown as Builds;
/** Every guide for two characters. Adding one here is all it takes to show it. */
export const DUOS = [steeziKaleb, tokiPhilip] as unknown as Duo[];
export const CITIES = cities as unknown as Cities;
export const COOKING = cooking as unknown as Cooking;
export const FISHING = fishing as unknown as Fishing;
export const MACROS = macros as unknown as Macros;
export const STATS = stats as unknown as Stats;
export const ZONE_GUIDE = zoneGuide as unknown as ZoneGuide;
export const ZONE_LIST = fillZones(ZONE_GUIDE, ZONES);
/** Every profession guide. Adding one here is all it takes to show it. */
export const PROFESSIONS = [alchemy, enchanting, engineering, leatherworking, tailoring] as unknown as Profession[];
export const PLANS = new Map(([ciri, kaleb, philip, steezi, toki, wil] as unknown as Plan[]).map(p => [p.character, p]));

/** What a plan can hold from these files: each character's suggested gear, and the names of every talent and direction. */
export const suggestions = () => ({
  gear: new Map([...PLANS].map(([id, p]) => [id, p.gear.flatMap(g => [g, ...(g.second ? [{ ...g.second, slot: g.slot }] : [])])])),
  talents: BUILDS.classes.flatMap(c => c.trees.flatMap(t => t.talents.map(x => x.name))),
  directions: BUILDS.classes.flatMap(c => c.directions.map(d => [directionId(c.id, d.id), d.name] as const)),
});

/** Quests that only a guide has, so that saved ones show their name. */
export const guideQuests = () => [...CITIES.cities.flatMap(c => cityQuests(c, QUESTS)).flatMap(q => [q.id, q.alias ?? []].flat().map(id => [id, q.name] as const)), ...BASES.classQuests.map(q => [q.id, q.name] as const)];

export { links } from './links.ts';
/** Kept outside the page, because every keystroke redraws it. */
export const search = (id: string, label: string, hint: string, value: string, oninput: (text: string) => void) => [
  h('label', { for: id }, label),
  h('input', { id, type: 'search', class: 'search', autocomplete: 'off', placeholder: hint, value, oninput: (e: Event) => oninput((e.target as HTMLInputElement).value) })];
