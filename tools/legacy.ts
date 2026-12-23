import { createHash } from 'node:crypto';
import vm from 'node:vm';
import type { Change, Json, Patch, SectionName } from '../shared/src/types.ts';
import { slug } from './slug.ts';

/** The old pages' profile.js shape, as far as the importer needs it. */
export interface OldProfile {
  id: string; name: string; race: string; class: string; level: number; location: string;
  equipment: Record<string, string>; equipmentNotes?: Record<string, string>;
  skills: Record<string, [number, number]>; note?: string;
  craftingProgress?: { learnedRecipes: number[] };
  spellbook?: Record<string, Record<string, string>>;
  questLog?: Record<string, { name: string; level: number; objectives: string[] }[]>;
  completedQuests?: string[];
}

export function readProfile(js: string): OldProfile {
  const box: { wowCharacterProfile?: OldProfile } = {};
  vm.runInNewContext(js, box, { timeout: 1000 });
  return JSON.parse(JSON.stringify(box.wowCharacterProfile)) as OldProfile;
}

const UNCERTAIN = /unconfirmed|uncertain/i;
const gear = (name: string, note?: string, itemId?: number): Json => (name ? { name, ...(itemId && { itemId }), ...(note && { note }) } : null);
const change = (section: SectionName, key: string, value: Json, uncertain = false): Change =>
  ({ section, key, value, ...(uncertain && { confidence: 'uncertain' as const }) });

/** The patch ID comes from its content, so importing the same thing twice is recognised. */
export function importPatch(characterId: string, observedAt: string | null, note: string, changes: Change[]): Patch {
  const body = { characterId, observedAt, changes };
  return { schema: 1, id: `import-${createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 32)}`, source: 'import', note, ...body };
}

export function profileChanges(p: OldProfile, questIds: Map<string, string>): Change[] {
  const quest = (name: string) => questIds.get(name) ?? `legacy:${slug(name)}`;
  return [
    change('sheet', 'level', p.level),
    ...(p.location ? [change('sheet', 'location', p.location)] : []),
    ...Object.entries(p.equipment).map(([slot, name]) =>
      change('sheet', `gear.${slot}`, gear(name, p.equipmentNotes?.[slot]), UNCERTAIN.test(`${name} ${p.equipmentNotes?.[slot] ?? ''}`))),
    ...Object.entries(p.skills).map(([name, ranks]) => change('sheet', `skill.${name}`, ranks)),
    ...Object.values(p.spellbook ?? {}).flatMap(tab => Object.entries(tab).map(([name, rank]) => change('sheet', `spell.${name}`, rank))),
    ...Object.values(p.questLog ?? {}).flat().map(q =>
      change('quests', `log.${quest(q.name)}`, { title: q.name, level: q.level, objectives: q.objectives })),
    ...(p.completedQuests ?? []).map(name => change('quests', `done.${quest(name)}`, true)),
    ...(p.craftingProgress?.learnedRecipes ?? []).map(id => change('goals', `recipe.${id}`, 'learned')),
    ...(p.note ? [change('goals', 'note', p.note)] : []),
  ];
}

/** Browser saves hold only what the player changed on the page, never a full snapshot. */
export function browserSaveChanges(input: unknown): { changes: Change[]; notImported: string[] } {
  const s = input as Record<string, never> & {
    version?: number; level?: number; location?: string; note?: string; gear?: Record<string, string>; itemIds?: Record<string, number | string>;
    skills?: Record<string, [number, number]>; recipeTargets?: Record<string, string>; checked?: unknown[];
  };
  if (s?.version !== 2) throw new Error('This save is not in the version 2 format. Open the old page, change and save any field, then export again.');
  const notImported: string[] = [];
  if (s.checked?.length) notImported.push('Ticked crafting materials: the old page saved positions in a list, not names.');
  const orphanIds = Object.keys(s.itemIds ?? {}).filter(slot => s.gear?.[slot] === undefined);
  if (orphanIds.length) notImported.push(`Item IDs without a gear name: ${orphanIds.join(', ')}.`);
  const known = ['version', 'level', 'location', 'note', 'gear', 'itemIds', 'skills', 'recipeTargets', 'checked'];
  for (const key of Object.keys(s).filter(k => !known.includes(k))) notImported.push(`Unknown field: ${key}.`);
  return {
    notImported,
    changes: [
      ...(s.level !== undefined ? [change('sheet', 'level', Number(s.level))] : []),
      ...(s.location !== undefined ? [change('sheet', 'location', s.location)] : []),
      ...Object.entries(s.gear ?? {}).map(([slot, name]) => change('sheet', `gear.${slot}`, gear(name, undefined, Number(s.itemIds?.[slot]) || undefined))),
      ...Object.entries(s.skills ?? {}).map(([name, ranks]) => change('sheet', `skill.${name}`, ranks.map(Number))),
      ...Object.entries(s.recipeTargets ?? {}).map(([id, goal]) => change('goals', `recipe.${id}`, goal)),
      ...(s.note !== undefined ? [change('goals', 'note', s.note)] : []),
    ],
  };
}
