/**
 * Measures three ways of checking facts on the server, in the emulator. Run from the repo root:
 *   npm run emulate -- "node firebase/spikes/fact-checks/measure.ts"
 */
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, serverTimestamp, setDoc, setLogLevel, Timestamp, writeBatch, type Firestore } from 'firebase/firestore';
import { limited, separate, slips } from './rules.ts';

setLogLevel('silent');
type Fact = Record<string, unknown>;
type Facts = Record<string, Fact>;
type Save = (env: RulesTestEnvironment, id: string, character: string, revision: number, before: Facts, after: Facts) => Promise<void>;

const hoursAgo = (h: number) => Timestamp.fromMillis(Date.now() - h * 3_600_000);
const fact = (value: unknown, updateId: string, more: Fact = {}): Fact => ({ value, observedAt: hoursAgo(2), source: 'player', confidence: 'confirmed', updateId, ...more });
const asKaleb = (env: RulesTestEnvironment) => env.authenticatedContext('kaleb').firestore() as unknown as Firestore;
const history = (more: object) => ({ writerUid: 'kaleb', source: 'player', recordedAt: serverTimestamp(), ...more });

const SLOTS = ['Head', 'Neck', 'Shoulders', 'Back', 'Chest', 'Wrists', 'Hands', 'Waist', 'Legs', 'Feet', 'Ring 1', 'Ring 2', 'Trinket 1', 'Trinket 2', 'Main hand', 'Off-hand', 'Wand', 'Relic'];
/** The largest facts of each kind, so the result is the worst case. */
const KINDS: Record<string, { section: string; most: number; make: (i: number) => [string, unknown] }> = {
  'finished quests': { section: 'quests', most: 200, make: i => [`done.${i + 1}`, true] },
  'full gear': { section: 'sheet', most: SLOTS.length, make: i => [`gear.${SLOTS[i]}`, { name: 'Some Item', itemId: 5, suffix: 'of the Owl', note: 'n' }] },
  spells: { section: 'sheet', most: 200, make: i => [`spell.Spell ${i}`, 'Rank 1'] },
  'quest log': { section: 'quests', most: 200, make: i => [`log.${i + 1}`, { title: 'A quest', level: 20, objectives: ['One', 'Two'] }] },
};

const saveTogether = (section: string): Save => async (env, id, character, revision, before, after) => {
  const db = asKaleb(env), b = writeBatch(db);
  const changedBefore = Object.fromEntries(Object.entries(before).filter(([k]) => k in after));
  b.set(doc(db, `characters/${character}/state/${section}`), { revision, lastUpdateId: id, facts: { ...before, ...after } });
  b.set(doc(db, `characters/${character}/updates/${id}`), history({ sections: [section], before: { [section]: changedBefore }, after: { [section]: after } }));
  await b.commit();
};
const saveApart = (section: string): Save => async (env, id, character, _revision, before, after) => {
  const db = asKaleb(env), b = writeBatch(db);
  const named = (f: Facts) => Object.fromEntries(Object.entries(f).map(([k, v]) => [`${section}|${k}`, v]));
  for (const [name, f] of Object.entries(named(after))) b.set(doc(db, `characters/${character}/facts/${name}`), f);
  b.set(doc(db, `characters/${character}/updates/${id}`), history({ before: named(Object.fromEntries(Object.entries(before).filter(([k]) => k in after))), after: named(after) }));
  await b.commit();
};
const saveSlips = (section: string): Save => async (env, id, character, revision, before, after) => {
  const db = asKaleb(env), b = writeBatch(db);
  b.set(doc(db, `characters/${character}/state/${section}`), { revision, lastUpdateId: id, facts: { ...before, ...after }, changed: Object.keys(after) });
  b.set(doc(db, `characters/${character}/updates/${id}`), history({ sections: [section] }));
  for (const [k, f] of Object.entries(after)) b.set(doc(db, `characters/${character}/updates/${id}/changes/${section}|${k}`), { before: before[k] ?? null, after: f });
  await b.commit();
};

let made = 0;
async function withRules<T>(rules: string, run: (env: RulesTestEnvironment) => Promise<T>): Promise<T> {
  const env = await initializeTestEnvironment({ projectId: 'demo-wowf', firestore: { host: '127.0.0.1', port: 8180, rules } });
  try {
    await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore() as unknown as Firestore, 'members/kaleb'), { role: 'player' }));
    return await run(env);
  } finally { await env.cleanup(); }
}
/** Each trial uses its own character, so nothing is left over from the last one. */
async function character(env: RulesTestEnvironment): Promise<string> {
  const id = `trial-${++made}`;
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore() as unknown as Firestore, `characters/${id}`), { ownerUid: 'kaleb' }));
  return id;
}
const reason = (e: unknown) => {
  const m = String((e as Error).message);
  return /maximum of \d+ expressions/i.test(m) ? 'too many expressions' : /access call|too many.*(get|document)|maximum.*(get|access)/i.test(m) ? 'too many lookups' : m.replace(/\s+/g, ' ').slice(0, 160);
};
const passes = (p: Promise<void>) => p.then(() => null, reason);

/** The most facts one save can change, when each one replaces an older value. That costs more than adding. */
async function most(rules: (limit: number) => string, saver: (section: string) => Save, kind: (typeof KINDS)[string], limit: number) {
  return withRules(rules(limit), async env => {
    const attempt = async (n: number) => {
      const c = await character(env), make = (id: string, h: number): Facts => Object.fromEntries(Array.from({ length: n }, (_, i) => kind.make(i)).map(([k, v]) => [k, fact(v, id, { observedAt: hoursAgo(h) })]));
      const old = make('update-0001', 9);
      await env.withSecurityRulesDisabled(async ctx => {
        const db = ctx.firestore() as unknown as Firestore, b = writeBatch(db);
        b.set(doc(db, `characters/${c}/state/${kind.section}`), { revision: 1, lastUpdateId: 'update-0001', facts: old });
        for (const [k, f] of Object.entries(old)) b.set(doc(db, `characters/${c}/facts/${kind.section}|${k}`), f);
        await b.commit();
      });
      return passes(saver(kind.section)(env, 'update-0002', c, 2, old, make('update-0002', 1)));
    };
    let low = 0, high = Math.min(limit, kind.most) + 1, why = '';
    while (high - low > 1) {
      const mid = Math.floor((low + high) / 2), failed = await attempt(mid);
      if (failed) { high = mid; why = failed; } else low = mid;
    }
    return { low, why: why || 'as many as exist' };
  });
}

/** Things a player could try by skipping the app. Every one must be refused. */
async function refusals(rules: string, saver: (section: string) => Save) {
  const future = Timestamp.fromMillis(Date.now() + 3_600_000);
  const cases: [string, string, string, Fact][] = [
    ['a level of 99', 'sheet', 'level', { value: 99 }],
    ['a level as text', 'sheet', 'level', { value: '20' }],
    ['an unknown fact', 'sheet', 'gold', { value: 1 }],
    ['an unknown gear slot', 'sheet', 'gear.Tail', { value: null }],
    ['gear with an extra field', 'sheet', 'gear.Head', { value: { name: 'Hat', price: 1 } }],
    ['a skill above its cap', 'sheet', 'skill.Cooking', { value: [90, 75] }],
    ['a time in the future', 'sheet', 'level', { value: 20, observedAt: future }],
    ['a decision in the future', 'sheet', 'level', { value: 20, settledAt: future }],
    ['a time as text', 'sheet', 'level', { value: 20, observedAt: '2026-12-22T00:00:00Z' }],
    ['a missing time', 'sheet', 'level', { value: 20, observedAt: undefined }],
    ['a source that differs from the record', 'sheet', 'level', { value: 20, source: 'addon' }],
    ['another update’s ID', 'sheet', 'level', { value: 20, updateId: 'update-9999' }],
    ['an extra field on a fact', 'sheet', 'level', { value: 20, extra: 1 }],
  ];
  return withRules(rules, async env => {
    const wrong: string[] = [];
    const run = (section: string, c: string, id: string, rev: number, before: Facts, after: Facts) => passes(saver(section)(env, id, c, rev, before, after));
    for (const [name, section, key, more] of cases) {
      const f = fact(1, 'update-0001', more);
      for (const k of Object.keys(f)) if (f[k] === undefined) delete f[k];
      if (!(await run(section, await character(env), 'update-0001', 1, {}, { [key]: f }))) wrong.push(`accepted ${name}`);
    }
    const c = await character(env), old = { level: fact(20, 'update-0001') };
    const first = await run('sheet', c, 'update-0001', 1, {}, old);
    if (first) wrong.push(`refused a good first save: ${first}`);
    const next = (value: unknown, more: Fact) => ({ level: fact(value, 'update-0002', more) });
    if (!(await run('sheet', c, 'update-0002', 2, old, next(19, { observedAt: hoursAgo(5) })))) wrong.push('accepted an older value');
    if (!(await run('sheet', c, 'update-0002', 2, old, next(19, { observedAt: old.level.observedAt })))) wrong.push('accepted a tie without a decision');
    if (!(await run('sheet', c, 'update-0002', 2, old, next(19, { observedAt: null })))) wrong.push('accepted an unknown time without a decision');
    const settled = await run('sheet', c, 'update-0002', 2, old, next(19, { observedAt: null, settledAt: hoursAgo(1) }));
    if (settled) wrong.push(`refused a settled conflict: ${settled}`);
    return { tried: cases.length + 5, wrong };
  });
}

/** Ways to cheat that only method C has to refuse. Each one breaks a good second save in one place. */
async function cheats() {
  return withRules(slips(7), async env => {
    const wrong: string[] = [];
    const old = { level: fact(20, 'update-0001', { observedAt: hoursAgo(9) }), location: fact('Westfall', 'update-0001', { observedAt: hoursAgo(9) }) };
    const level = fact(21, 'update-0002'), slip = { before: old.level, after: level };
    const state = { revision: 2, lastUpdateId: 'update-0002', facts: { ...old, level }, changed: ['level'] };
    const header = history({ sections: ['sheet'] });
    const attempt = async (parts: { state?: object | null; header?: object | null; slips?: Record<string, object> }) => {
      const c = await character(env), db = asKaleb(env), b = writeBatch(db);
      const first = await passes(saveSlips('sheet')(env, 'update-0001', c, 1, {}, old));
      if (first) throw new Error(`first save: ${first}`);
      if (parts.state !== null) b.set(doc(db, `characters/${c}/state/sheet`), parts.state ?? state);
      if (parts.header !== null) b.set(doc(db, `characters/${c}/updates/update-0002`), parts.header ?? header);
      for (const [k, s] of Object.entries(parts.slips ?? { 'sheet|level': slip })) b.set(doc(db, `characters/${c}/updates/update-0002/changes/${k}`), s);
      return passes(b.commit());
    };
    const good = await attempt({});
    if (good) wrong.push(`refused a good save: ${good}`);
    const cases: [string, Parameters<typeof attempt>[0]][] = [
      ['a changed fact with no slip', { slips: {} }],
      ['a fact changed but not listed', { state: { ...state, facts: { ...state.facts, location: fact('Moon', 'update-0002') } } }],
      ['a fact removed quietly', { state: { ...state, facts: { level } } }],
      ['a slip with a false earlier value', { slips: { 'sheet|level': { ...slip, before: fact(5, 'update-0001') } } }],
      ['a slip that differs from the saved fact', { slips: { 'sheet|level': { ...slip, after: fact(30, 'update-0002') } } }],
      ['a slip for a fact that did not change', { slips: { 'sheet|level': slip, 'sheet|location': { before: old.location, after: old.location } } }],
      ['a slip with no saved fact', { state: null }],
      ['slips with no history record', { header: null }],
      ['an old update used again', { header: null, slips: {}, state: { ...state, lastUpdateId: 'update-0001' } }],
    ];
    for (const [name, parts] of cases) if (!(await attempt(parts))) wrong.push(`accepted ${name}`);
    return { tried: cases.length + 1, wrong };
  });
}
/** Firebase documents 10 lookups for one write, getAfter() included. This shows what the emulator enforces. */
async function lookupLimits() {
  const numbers = (n: number) => Array.from({ length: n }, (_, i) => i);
  const rules = `rules_version = '2';
service cloud.firestore { match /databases/{database}/documents {
  match /n/{k} { allow create: if true; }
  match /old/{y} { allow create: if ${numbers(11).map(i => `!exists(/databases/$(database)/documents/none/n${i})`).join(' && ')}; }
  match /new/{y} { allow create: if ${numbers(21).map(i => `getAfter(/databases/$(database)/documents/n/n${i}).data.a == 1`).join(' && ')}; }
} }`;
  return withRules(rules, async env => {
    const db = asKaleb(env), b = writeBatch(db);
    for (const i of numbers(21)) b.set(doc(db, `n/n${i}`), { a: 1 });
    b.set(doc(db, 'new/y'), { a: 1 });
    return { stored: await passes(setDoc(doc(db, 'old/y'), { a: 1 })), sameBatch: await passes(b.commit()) };
  });
}

const lookups = await lookupLimits();
console.log(`11 lookups of stored documents in one write: ${lookups.stored ? 'refused' : 'allowed'}`);
console.log(`21 lookups of documents saved in the same batch: ${lookups.sameBatch ? 'refused' : 'allowed, though Firebase documents a limit of 10'}`);
const variants = [['A, limited facts per save', limited, saveTogether], ['B, one document per fact', separate, saveApart], ['C, one slip per changed fact', slips, saveSlips]] as const;
let failed = false;
for (const [name, rules, saver] of variants) {
  const r = await refusals(rules(10), saver);
  failed ||= r.wrong.length > 0;
  console.log(`\n${name}\n  checks: ${r.tried - r.wrong.length} of ${r.tried} right${r.wrong.map(w => `\n    ${w}`).join('')}`);
  for (const [label, kind] of Object.entries(KINDS)) {
    const { low, why } = await most(rules, saver, kind, 60);
    console.log(`  ${label}: ${low} in one save (${why})`);
  }
}
const c = await cheats();
failed ||= c.wrong.length > 0;
console.log(`\nC, extra checks: ${c.tried - c.wrong.length} of ${c.tried} right${c.wrong.map(w => `\n    ${w}`).join('')}`);
process.exit(failed ? 1 : 0);
