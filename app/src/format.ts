import anywhere from '../../data/game/gear-anywhere.json';
import quests from '../../data/game/quests.json';
import zones from '../../data/game/zones.json';
import type { Gear, Quest, Zone } from '../../shared/src/atlas.ts';
import type { Profession } from '../../shared/src/professions.ts';
import type { Fact, Json } from '../../shared/src/types.ts';

export const QUESTS = quests as Quest[];
export const ZONES = zones as Zone[];
/** Gear that is made, bought or collected, so it belongs to no one place. */
export const ANYWHERE = anywhere as Gear[];
/** Empty until the guides have loaded. Until then a recipe shows its number. */
const recipeName = new Map<string, string>();
export const nameRecipes = (all: Profession[]) => { for (const p of all) for (const r of p.recipes) recipeName.set(String(r.id), `${p.name}: ${r.name}`); };
const questName = new Map(QUESTS.map(q => [q.id, q.name]));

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
    case 'route': case 'session': return name.replaceAll('-', ' ');
    default: return name;
  }
}
export function valueText(v: Json | undefined): string {
  if (v === undefined) return 'Unknown';
  if (v === null) return 'Empty';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v.join(' / ');
  if (typeof v === 'object') {
    if ('title' in v) return Array.isArray(v.objectives) && v.objectives.length ? v.objectives.join('; ') : 'In the log';
    return [v.name, v.suffix && `(${valueText(v.suffix)})`, v.note && `– ${valueText(v.note)}`].filter(Boolean).join(' ');
  }
  return v === '' ? 'Known' : String(v);
}
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
export const when = (iso: string | null) => (iso ? date.format(new Date(iso)) : 'time unknown');
export const factText = (f: Fact | null) => (f ? `${valueText(f.value)}${f.confidence === 'uncertain' ? ' (uncertain)' : ''}` : 'Unknown');
