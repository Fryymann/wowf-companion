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

/** One step of a chain whose steps share a title, told apart by text found in its objectives. */
export interface QuestStep { id: string; title: string; objectives: string[] }
export type QuestFinder = (title: string, objectives?: string[]) => { key: string; certain: boolean };

/** Finds a quest's ID by its step where a title covers several, and never guesses between them. */
export function questFinder(catalog: { id: string; name: string }[], steps: QuestStep[]): QuestFinder {
  return (title, objectives = []) => {
    const chain = steps.filter(s => s.title === title);
    const step = chain.filter(s => s.objectives.every(text => objectives.some(o => o.includes(text))));
    if (step.length === 1) return { key: step[0]!.id, certain: true };
    const named = catalog.filter(q => q.name === title);
    if (!chain.length && named.length === 1) return { key: named[0]!.id, certain: true };
    return { key: `legacy:${slug(title)}`, certain: !chain.length && !named.length };
  };
}

type LogEntry = { name: string; level: number; objectives: string[] };
/** Names a step by what it asks for, ignoring progress, so the key stays the same between imports. */
function stepKey(q: LogEntry): string {
  const asks = q.objectives.map(o => o.replace(/^\s*\d+\/\d+\s*/, ''));
  const hash = createHash('sha256').update(JSON.stringify([q.level, asks])).digest('hex').slice(0, 8);
  return `legacy:${slug(q.name).slice(0, 70)}-${hash}`;
}

/** `toCheck` lists quests whose step is not certain. They keep their own key until the owner confirms the ID. */
export function profileChanges(p: OldProfile, find: QuestFinder): { changes: Change[]; toCheck: string[] } {
  const toCheck: string[] = [];
  const log = Object.values(p.questLog ?? {}).flat().map(q => ({ q, ...find(q.name, q.objectives) }));
  const logKey = ({ q, key, certain }: (typeof log)[number]) => {
    if (certain && log.filter(x => x.key === key).length === 1) return key;
    toCheck.push(`${q.name}, in the log: ${q.objectives.join('; ') || 'no objectives'}`);
    return stepKey(q);
  };
  const done = Map.groupBy((p.completedQuests ?? []).map(name => ({ name, ...find(name) })), q => q.key);
  for (const same of done.values()) {
    const { name, certain } = same[0]!;
    if (same.length > 1) toCheck.push(`${name}, completed ${same.length} times: the old page did not say which steps, so it is saved once`);
    else if (!certain) toCheck.push(`${name}, completed: the old page did not say which step`);
  }
  const changes = [
    change('sheet', 'level', p.level),
    ...(p.location ? [change('sheet', 'location', p.location)] : []),
    ...Object.entries(p.equipment).map(([slot, name]) =>
      change('sheet', `gear.${slot}`, gear(name, p.equipmentNotes?.[slot]), UNCERTAIN.test(`${name} ${p.equipmentNotes?.[slot] ?? ''}`))),
    ...Object.entries(p.skills).map(([name, ranks]) => change('sheet', `skill.${name}`, ranks)),
    ...Object.values(p.spellbook ?? {}).flatMap(tab => Object.entries(tab).map(([name, rank]) => change('sheet', `spell.${name}`, rank))),
    // Entries that look exactly alike share a key, so only one is saved. logKey has already listed them to check.
    ...[...new Map(log.map(x => [logKey(x), x.q]))].map(([key, q]) => change('quests', `log.${key}`, { title: q.name, level: q.level, objectives: q.objectives })),
    ...[...done.keys()].map(key => change('quests', `done.${key}`, true)),
    ...(p.craftingProgress?.learnedRecipes ?? []).map(id => change('goals', `recipe.${id}`, 'learned')),
    ...(p.note ? [change('goals', 'note', p.note)] : []),
  ];
  return { changes, toCheck };
}

/** Browser saves hold only what the player changed on the page, never a full snapshot. */
export function browserSaveChanges(input: unknown): { changes: Change[]; notImported: string[] } {
  const s = input as Record<string, never> & {
    version?: number; level?: number; location?: string; note?: string; gear?: Record<string, string>; itemIds?: Record<string, number | string>;
    skills?: Record<string, [number, number]>; recipeTargets?: Record<string, string>; checked?: unknown[]; soloSteps?: unknown[];
    recipeEdits?: Record<string, string | null>; checkedEdits?: Record<string, boolean | null>;
  };
  if (s?.version !== 2) throw new Error('This save is not in the version 2 format. Open the old page, change and save any field, then export again.');
  const notImported: string[] = [];
  if (s.checked?.length || Object.keys(s.checkedEdits ?? {}).length) notImported.push('Ticked crafting materials: the old page saved positions in a list, not names.');
  const isStage = (id: unknown): id is string => typeof id === 'string' && /^[a-z0-9-]{1,80}$/.test(id);
  const stages = [...new Set(s.soloSteps ?? [])];
  const oddStages = stages.filter(id => !isStage(id));
  if (oddStages.length) notImported.push(`Route stages with an unexpected ID: ${oddStages.join(', ')}.`);
  const orphanIds = Object.keys(s.itemIds ?? {}).filter(slot => s.gear?.[slot] === undefined);
  if (orphanIds.length) notImported.push(`Item IDs without a gear name: ${orphanIds.join(', ')}.`);
  const known = ['version', 'level', 'location', 'note', 'gear', 'itemIds', 'skills', 'recipeTargets', 'checked', 'soloSteps', 'recipeEdits', 'checkedEdits'];
  for (const key of Object.keys(s).filter(k => !known.includes(k))) notImported.push(`Unknown field: ${key}.`);
  return {
    notImported,
    changes: [
      ...(s.level !== undefined ? [change('sheet', 'level', Number(s.level))] : []),
      ...(s.location !== undefined ? [change('sheet', 'location', s.location)] : []),
      ...Object.entries(s.gear ?? {}).map(([slot, name]) => change('sheet', `gear.${slot}`, gear(name, undefined, Number(s.itemIds?.[slot]) || undefined))),
      ...Object.entries(s.skills ?? {}).map(([name, ranks]) => change('sheet', `skill.${name}`, ranks.map(Number))),
      // Older saves hold the whole list as recipeTargets. Newer ones hold only the edits, with null for a removed target.
      ...Object.entries({ ...s.recipeTargets, ...s.recipeEdits }).map(([id, goal]) => change('goals', `recipe.${id}`, goal)),
      // The page lists only ticked stages, so a missing one is unknown, not unticked.
      ...stages.filter(isStage).map(id => change('goals', `route.${id}`, true)),
      ...(s.note !== undefined ? [change('goals', 'note', s.note)] : []),
    ],
  };
}
