import { SECTIONS, SOURCES, type Change, type Json, type Patch, type SectionName } from './types.ts';

export const GEAR_SLOTS = ['Head', 'Neck', 'Shoulders', 'Back', 'Chest', 'Shirt', 'Tabard', 'Wrists', 'Hands', 'Waist', 'Legs', 'Feet',
  'Ring 1', 'Ring 2', 'Trinket 1', 'Trinket 2', 'Main hand', 'Off-hand', 'Ranged', 'Wand', 'Relic'] as const;

const MAX_CHANGES = 1000, CLOCK_SLACK_MS = 5 * 60_000;
type Check = (v: Json) => boolean;
type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const only = (o: Obj, keys: string[]) => Object.keys(o).every(k => keys.includes(k));
const text = (max: number): Check => v => typeof v === 'string' && v.length <= max;
const int = (min: number, max: number): Check => v => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const optional = (v: unknown, check: Check) => v === undefined || check(v as Json);
const flag: Check = v => typeof v === 'boolean';

const gear: Check = v => v === null || (isObj(v) && only(v, ['name', 'itemId', 'suffix', 'note']) && !!v.name && text(120)(v.name as Json)
  && optional(v.itemId, int(1, 1e9)) && optional(v.suffix, text(120)) && optional(v.note, text(500)));
const skill: Check = v => Array.isArray(v) && v.length === 2 && int(0, 1000)(v[0]!) && int(0, 1000)(v[1]!) && v[0]! <= v[1]!;
const logEntry: Check = v => v === null || (isObj(v) && only(v, ['title', 'level', 'objectives']) && !!v.title && text(200)(v.title as Json)
  && optional(v.level, int(0, 100))
  && optional(v.objectives, o => Array.isArray(o) && o.length <= 20 && o.every(x => text(300)(x))));

/** `legacy:` keys mark quests whose game ID is not known yet. */
const QUEST = String.raw`(?:\d{1,9}|legacy:[a-z0-9-]{1,80})`;
const NAME = String.raw`[A-Za-z][A-Za-z0-9 :,'’()/-]{0,79}`;
const FACTS: Record<SectionName, [RegExp, Check][]> = {
  sheet: [
    [/^level$/, int(1, 60)],
    [/^location$/, text(120)],
    [new RegExp(`^gear\\.(?:${GEAR_SLOTS.join('|')})$`), gear],
    [new RegExp(`^skill\\.${NAME}$`), skill],
    [new RegExp(`^talent\\.${NAME}$`), int(0, 5)],
    [new RegExp(`^spell\\.${NAME}$`), text(60)],
  ],
  quests: [
    [new RegExp(`^done\\.${QUEST}$`), flag],
    [new RegExp(`^log\\.${QUEST}$`), logEntry],
  ],
  goals: [
    [/^zone\.[a-z0-9-]{1,60}$/, flag],
    [/^route\.[a-z0-9-]{1,80}$/, flag],
    [/^recipe\.\d{1,9}$/, v => v === null || v === 'wanted' || v === 'learned'],
    [/^session\.[a-z0-9-]{1,60}$/, v => v === null || text(1000)(v)],
    [/^note$/, text(4000)],
  ],
};

const factFor = (section: unknown, key: unknown) => (SECTIONS.includes(section as SectionName) && typeof key === 'string'
  ? FACTS[section as SectionName].find(([re]) => re.test(key)) : undefined);
const CONFIDENCE = ['confirmed', 'uncertain'];
const wholeId = (v: unknown) => typeof v === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(v);
/** A part of a large update has its number after "~". Nothing else may use that format. */
const partNumber = (v: unknown) => (typeof v === 'string' ? /^[A-Za-z0-9_-]{8,60}~([1-9]\d{0,3})$/.exec(v)?.[1] : undefined);
const updateId = (v: unknown) => wholeId(v) || partNumber(v) !== undefined;

function timeError(v: unknown, now: number): string | null {
  if (v === null) return null;
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(v) || Number.isNaN(Date.parse(v))) {
    return 'needs a full time such as 2026-12-22T18:30:00-08:00, or null if unknown';
  }
  return Date.parse(v) > now + CLOCK_SLACK_MS ? 'is in the future' : null;
}

function isFact(v: unknown, check: Check, now: number): boolean {
  return isObj(v) && only(v, ['value', 'observedAt', 'settledAt', 'source', 'confidence', 'updateId'])
    && v.value !== undefined && check(v.value as Json) && !timeError(v.observedAt, now)
    && (v.settledAt === undefined || (v.settledAt !== null && !timeError(v.settledAt, now)))
    && SOURCES.includes(v.source as never) && CONFIDENCE.includes(v.confidence as string) && updateId(v.updateId);
}

type Checked = { patch: Patch | null; errors: string[] };
/** Checks a patch from outside the app: pasted text, an import file or, later, the addon. */
export const parsePatch = (input: unknown, now = Date.now()): Checked => check(input, now, false);
/** Checks a patch at the moment it is saved. Also allows what only the app adds: undo and settled conflicts. */
export const checkPatch = (input: unknown, now = Date.now()): Checked => check(input, now, true);

function check(input: unknown, now: number, fromApp: boolean): Checked {
  const errors: string[] = [];
  const need = (ok: boolean, message: string) => { if (!ok) errors.push(message); };
  if (!isObj(input)) return { patch: null, errors: ['The patch is not an object.'] };

  need(only(input, ['schema', 'id', 'characterId', 'source', 'observedAt', 'preparedBy', 'note', 'changes', ...(fromApp ? ['undoes', 'part', 'parts'] : [])]), 'The patch has fields the app does not know.');
  need(input.schema === 1, 'schema must be 1.');
  // Shorter for updates from outside, because a large one is saved in parts and each adds its number to the ID.
  const longest = fromApp ? 64 : 60;
  if (fromApp && input.part !== undefined) need(partNumber(input.id) === String(input.part), 'id does not match the part number.');
  else need(wholeId(input.id) && (input.id as string).length <= longest, `id must be 8 to ${longest} letters, digits, - or _.`);
  need(typeof input.characterId === 'string' && /^[a-z0-9-]{1,60}$/.test(input.characterId), 'characterId is missing or malformed.');
  need(SOURCES.includes(input.source as never), `source must be one of ${SOURCES.join(', ')}.`);
  need(optional(input.preparedBy, text(60)), 'preparedBy is too long.');
  need(optional(input.note, text(1000)), 'note is too long.');
  need(input.undoes === undefined || updateId(input.undoes), 'undoes must be an update id.');
  need((input.part === undefined && input.parts === undefined)
    || (int(2, MAX_CHANGES)(input.parts as Json) && int(1, input.parts as number)(input.part as Json)), 'The part number does not fit.');
  const when = timeError(input.observedAt, now);
  if (when) errors.push(`observedAt ${when}.`);

  const changes = Array.isArray(input.changes) ? input.changes : [];
  need(changes.length > 0 && changes.length <= MAX_CHANGES, `changes must list 1 to ${MAX_CHANGES} facts.`);
  const seen = new Set<string>();
  for (const c of changes.slice(0, MAX_CHANGES)) {
    if (!isObj(c)) { errors.push('A change is not an object.'); continue; }
    const label = `${String(c.section)}/${String(c.key)}`;
    const restoring = fromApp && 'restore' in c;
    need(only(c, restoring ? ['section', 'key', 'restore', 'expect'] : ['section', 'key', 'value', 'observedAt', 'confidence', ...(fromApp ? ['settledAt'] : [])]), `${label} has fields the app does not know.`);
    need(!seen.has(label), `${label} appears twice.`);
    seen.add(label);
    const known = factFor(c.section, c.key);
    if (!known) { errors.push(`${label} is not a fact the app knows.`); continue; }
    if (restoring) {
      need(updateId(c.expect), `${label} does not say which update it undoes.`);
      need(c.restore === null || isFact(c.restore, known[1], now), `${label} would put back a fact that does not fit.`);
      continue;
    }
    need(c.value !== undefined && known[1](c.value as Json), `${label} has a value that does not fit.`);
    need(c.confidence === undefined || CONFIDENCE.includes(c.confidence as string), `${label} confidence must be confirmed or uncertain.`);
    if (c.observedAt !== undefined) {
      const e = timeError(c.observedAt, now);
      if (e) errors.push(`${label} observedAt ${e}.`);
    }
    if (c.settledAt !== undefined) {
      const e = c.settledAt === null ? 'is missing' : timeError(c.settledAt, now);
      if (e) errors.push(`${label} settledAt ${e}.`);
    }
    if (c.value === false && (c.key as string).startsWith('done.')) {
      need(input.source === 'player', `${label}: only a player correction can un-complete a quest.`);
    }
  }
  if (errors.length) return { patch: null, errors };
  const { schema, id, characterId, source, observedAt, preparedBy, note, undoes, part, parts } = input as unknown as Patch;
  return {
    errors,
    patch: {
      schema, id, characterId, source, observedAt,
      ...(preparedBy !== undefined && { preparedBy }), ...(note !== undefined && { note }), ...(undoes !== undefined && { undoes }), ...(part !== undefined && { part, parts }),
      changes: changes as unknown as Change[],
    },
  };
}

/** Finds the patch in a pasted chat reply. */
export function patchFromText(input: string, now = Date.now()): { patch: Patch | null; errors: string[] } {
  const fenced = [...input.matchAll(/```(?:json)?\s*\n([\s\S]*?)```/g)].map(m => m[1]!);
  for (const candidate of [...fenced, input]) {
    try { return parsePatch(JSON.parse(candidate), now); } catch { /* not JSON, so try the next one */ }
  }
  return { patch: null, errors: ['No patch found. Paste the whole reply, including the JSON block.'] };
}
