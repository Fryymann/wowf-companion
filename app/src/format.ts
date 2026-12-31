import anywhere from '../../data/game/gear-anywhere.json';
import quests from '../../data/game/quests.json';
import zones from '../../data/game/zones.json';
import { BASE_KEY } from '../../shared/src/base.ts';
import { planPart, slug } from '../../shared/src/plan.ts';
import type { Gear, Quest, Zone } from '../../shared/src/atlas.ts';
import type { Food } from '../../shared/src/guides.ts';
import type { Profession } from '../../shared/src/professions.ts';
import type { Fact, Json } from '../../shared/src/types.ts';

export const QUESTS = quests as Quest[];
export const ZONES = zones as Zone[];
/** Gear that is made, bought or collected, so it belongs to no one place. */
export const ANYWHERE = anywhere as Gear[];
/** Empty until the guides have loaded. Until then a recipe shows its number. */
const recipeName = new Map<string, string>();
export const nameRecipes = (all: Profession[], foods: Food[]) => {
  for (const p of all) for (const r of p.recipes) recipeName.set(String(r.id), `${p.name}: ${r.name}`);
  for (const f of foods) recipeName.set(String(f.recipe), `Cooking: ${f.name}`);
};
/** Names behind the IDs in a plan. The guides add theirs once they have loaded. */
export const planNames = new Map([...ZONES.flatMap(z => z.gear), ...ANYWHERE].map(g => [slug(g.name), g.name]));
const PLAN_TITLE = { gear: 'Gear plan', talent: 'Talent plan', build: 'Build plan' };
const questName = new Map(QUESTS.map(q => [q.id, q.name]));
/** Adds quests that only the guides know, once they have loaded. */
export const nameQuests = (all: (readonly [string, string])[]) => { for (const [id, name] of all) if (!questName.has(id)) questName.set(id, name); };

/** The guide knows more zones than the atlas, but loads later, so a zone it alone knows is named after its ID. */
export const zoneName = (id: string) => ZONES.find(z => z.id === id)?.name ?? id.split('-').map((w, i) => (i && ['of', 'the'].includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');

export function factName(key: string): string {
  const [kind = '', ...rest] = key.split('.');
  const name = rest.join('.');
  const quest = () => questName.get(name) ?? (name.startsWith('legacy:') ? name.slice(7).replaceAll('-', ' ') : `Quest ${name}`);
  switch (kind) {
    case 'level': return 'Level';
    case 'location': return 'Location';
    case 'note': return 'Notes';
    case 'done': return `Completed: ${quest()}`;
    case 'log': return `Quest log: ${quest()}`;
    case 'recipe': return recipeName.get(name) ?? `Recipe ${name}`;
    case 'zone': return `Zone finished: ${ZONES.find(z => z.id === name)?.name ?? name}`;
    case 'session': {
      if (name === 'base') return 'Operating out of';
      const part = planPart(key);
      if (part) return `${PLAN_TITLE[part.kind]}: ${planNames.get(part.id) ?? part.id.replaceAll('-', ' ')}`;
    }
    // falls through
    case 'route': return name.replaceAll('-', ' ');
    default: return name;
  }
}
export function valueText(v: Json | undefined): string {
  if (v === undefined) return 'Unknown';
  if (v === null) return 'Empty';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v[1] === 0 ? 'Given up' : v.join(' / ');
  if (typeof v === 'object') {
    if ('title' in v) return Array.isArray(v.objectives) && v.objectives.length ? v.objectives.join('; ') : 'In the log';
    return [v.name, v.suffix && `(${valueText(v.suffix)})`, v.note && `– ${valueText(v.note)}`].filter(Boolean).join(' ');
  }
  return v === '' ? 'Known' : String(v);
}
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
export const when = (iso: string | null) => (iso ? date.format(new Date(iso)) : 'time unknown');
const goalText = (key: string, v: Json) => (key === BASE_KEY && typeof v === 'string' ? zoneName(v) : planPart(key) ? (v === 'got' ? 'Got it' : v ? 'In the plan' : 'Not in the plan') : valueText(v));
export const factText = (f: Fact | null, key = '') => (f ? `${goalText(key, f.value)}${f.confidence === 'uncertain' ? ' (uncertain)' : ''}` : 'Unknown');
