import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch, type Firestore } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let env: RulesTestEnvironment;
const as = (uid: string | null) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore() as unknown as Firestore;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-wowf',
    firestore: { host: '127.0.0.1', port: 8180, rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'members/ian'), { name: 'Ian', role: 'admin' });
    await setDoc(doc(db, 'members/kaleb'), { name: 'Kaleb', role: 'player' });
    await setDoc(doc(db, 'characters/steezi'), { ownerUid: 'ian', name: 'Steezi' });
    await setDoc(doc(db, 'characters/kaleb-mart'), { ownerUid: 'kaleb', name: 'Kaleb Mart' });
    await setDoc(doc(db, 'pairs/duo'), { characterIds: ['steezi', 'kaleb-mart'] });
  });
});

type Data = Record<string, unknown>;
const at = (hoursAgo: number) => Timestamp.fromMillis(Date.now() - hoursAgo * 3_600_000);
const FIRST = 'update-0001', SECOND = 'update-0002';
const fact = (id: string, value: unknown = 16, more: Data = {}): Data => ({ value, observedAt: at(id === FIRST ? 9 : 2), source: 'player', confidence: 'confirmed', updateId: id, ...more });
const slipId = (section: string, key: string) => `${section}|${key.replaceAll('/', '_')}`;

interface Opts {
  id?: string; revision?: number; section?: string;
  /** The facts before and after. Everything else follows from these unless a test breaks it. */
  was?: Record<string, Data>; now?: Record<string, Data>;
  state?: Data | null; update?: Data | null; slips?: Record<string, Data | null>;
}
/** One save the way the app does it, with pieces that each test can break. */
function save(uid: string | null, character: string, o: Opts = {}) {
  const db = as(uid), b = writeBatch(db);
  const id = o.id ?? FIRST, section = o.section ?? 'sheet';
  const was = o.was ?? {}, now = o.now ?? { level: fact(id) };
  const keys = [...new Set([...Object.keys(was), ...Object.keys(now)])].filter(k => was[k] !== now[k]);
  if (o.state !== null) {
    b.set(doc(db, `characters/${character}/state/${section}`), { revision: o.revision ?? 1, lastUpdateId: id, facts: now, changed: keys, ...o.state });
  }
  if (o.update !== null) {
    b.set(doc(db, `characters/${character}/updates/${id}`), {
      writerUid: uid ?? 'nobody', writerName: 'Someone', source: 'player', recordedAt: serverTimestamp(), observedAt: null, changed: { [section]: keys }, ...o.update,
    });
  }
  const slips = { ...Object.fromEntries(keys.map(key => [slipId(section, key), { section, key, before: was[key] ?? null, after: now[key] ?? null }])), ...o.slips };
  for (const [name, slip] of Object.entries(slips)) if (slip) b.set(doc(db, `characters/${character}/updates/${id}/changes/${name}`), slip);
  return b.commit();
}

describe('viewing', () => {
  it('lets anyone read characters, state, history and pairs', async () => {
    await save('ian', 'steezi');
    for (const uid of [null, 'stranger', 'kaleb']) {
      const db = as(uid);
      await assertSucceeds(getDocs(collection(db, 'characters')));
      await assertSucceeds(getDocs(collection(db, 'characters/steezi/state')));
      await assertSucceeds(getDocs(collection(db, 'characters/steezi/updates')));
      await assertSucceeds(getDocs(collection(db, 'characters/steezi/updates/update-0001/changes')));
      await assertSucceeds(getDocs(collectionGroup(db, 'changes')));
      await assertSucceeds(getDocs(collection(db, 'pairs')));
    }
  });
  it('shows the member list only to members', async () => {
    await assertFails(getDocs(collection(as(null), 'members')));
    await assertFails(getDocs(collection(as('stranger'), 'members')));
    await assertFails(getDoc(doc(as('stranger'), 'members/ian')));
    await assertSucceeds(getDocs(collection(as('kaleb'), 'members')));
  });
  it('lets a newcomer check whether they have been added', () => assertSucceeds(getDoc(doc(as('stranger'), 'members/stranger'))));
});

describe('who can save', () => {
  it('refuses signed-out visitors and strangers', async () => {
    await assertFails(save(null, 'steezi'));
    await assertFails(save('stranger', 'steezi'));
  });
  it('lets each player save only their own character', async () => {
    await assertSucceeds(save('kaleb', 'kaleb-mart'));
    await assertFails(save('kaleb', 'steezi'));
  });
  it('lets the admin save both', async () => {
    await assertSucceeds(save('ian', 'steezi'));
    await assertSucceeds(save('ian', 'kaleb-mart'));
  });
  it('refuses an owner who is no longer a member', async () => {
    await env.withSecurityRulesDisabled(c => deleteDoc(doc(c.firestore() as unknown as Firestore, 'members/kaleb')));
    await assertFails(save('kaleb', 'kaleb-mart'));
  });
  it('refuses a character that does not exist', () => assertFails(save('ian', 'nobody')));
  it('never lets the app change members, ownership or pairs', async () => {
    const db = as('ian');
    await assertFails(setDoc(doc(db, 'members/stranger'), { name: 'X', role: 'player' }));
    await assertFails(updateDoc(doc(db, 'characters/steezi'), { ownerUid: 'kaleb' }));
    await assertFails(setDoc(doc(db, 'characters/new'), { ownerUid: 'ian' }));
    await assertFails(setDoc(doc(db, 'pairs/duo'), {}));
    await assertFails(setDoc(doc(as('kaleb'), 'members/kaleb'), { name: 'Kaleb', role: 'admin' }));
  });
});

describe('how a save must look', () => {
  const old = { level: fact(FIRST) };
  const second = (o: Opts = {}) => save('ian', 'steezi', { id: SECOND, revision: 2, was: old, now: { level: fact(SECOND, 17) }, ...o });

  it('raises the revision by exactly one', async () => {
    await assertFails(save('ian', 'steezi', { revision: 2 }));
    await assertSucceeds(save('ian', 'steezi', { now: old }));
    await assertFails(second({ revision: 1 }));
    await assertFails(second({ revision: 3 }));
    await assertSucceeds(second());
  });
  it('needs state, history and slips together', async () => {
    await assertFails(save('ian', 'steezi', { update: null }));
    await assertFails(save('ian', 'steezi', { state: null }));
    await assertFails(save('ian', 'steezi', { slips: { 'sheet|level': null } }));
    await assertFails(save('ian', 'steezi', { update: { changed: { sheet: ['level'], quests: ['done.1'] } } }));
    await assertFails(save('ian', 'steezi', { update: { changed: { quests: ['level'] } } }));
    await assertFails(save('ian', 'steezi', { update: { changed: {} } }));
    await assertSucceeds(save('ian', 'steezi'));
  });
  it('cannot reuse an old history record', async () => {
    await assertSucceeds(save('ian', 'steezi', { now: old }));
    await assertFails(second({ id: FIRST, now: { level: fact(FIRST, 17) }, update: null }));
    await assertFails(second({ id: FIRST, now: { level: fact(FIRST, 17) } }));
    // A slip cannot be added to an update that is already saved.
    await assertFails(setDoc(doc(as('ian'), 'characters/steezi/updates/update-0001/changes/sheet|location'), { section: 'sheet', key: 'location', before: null, after: null }));
  });
  it('records the real writer and the server time', async () => {
    await assertFails(save('ian', 'steezi', { update: { writerUid: 'kaleb' } }));
    await assertFails(save('ian', 'steezi', { update: { recordedAt: Timestamp.fromMillis(0) } }));
  });
  it('refuses future observations but allows small clock differences', async () => {
    await assertFails(save('ian', 'steezi', { update: { observedAt: at(-1) } }));
    await assertSucceeds(save('ian', 'steezi', { update: { observedAt: at(-1 / 60) } }));
  });
  it('refuses unexpected fields, sections and wrong types', async () => {
    await assertFails(save('ian', 'steezi', { state: { ownerUid: 'ian' } }));
    await assertFails(save('ian', 'steezi', { state: { facts: 'lots' } }));
    await assertFails(save('ian', 'steezi', { update: { extra: 1 } }));
    await assertFails(save('ian', 'steezi', { update: { source: 'rumour' } }));
    await assertFails(save('ian', 'steezi', { update: { note: 'x'.repeat(1001) } }));
    await assertFails(save('ian', 'steezi', { section: 'plan' }));
  });
  it('numbers the parts of a large update', async () => {
    for (const bad of [{ part: 1 }, { parts: 2 }, { part: 3, parts: 2 }, { part: 0, parts: 2 }, { part: 'one', parts: 2 }]) await assertFails(save('ian', 'steezi', { id: `${FIRST}~${'part' in bad ? bad.part : 1}`, update: bad }));
    await assertSucceeds(save('ian', 'steezi', { id: `${FIRST}~2`, update: { part: 2, parts: 2 } }));
  });
  it('keeps history and state permanent', async () => {
    await assertSucceeds(save('ian', 'steezi'));
    const db = as('ian'), update = 'characters/steezi/updates/update-0001', slip = `${update}/changes/sheet|level`;
    await assertFails(updateDoc(doc(db, update), { note: 'changed' }));
    await assertFails(deleteDoc(doc(db, update)));
    await assertFails(updateDoc(doc(db, slip), { before: fact(FIRST, 3) }));
    await assertFails(deleteDoc(doc(db, slip)));
    await assertFails(deleteDoc(doc(db, 'characters/steezi/state/sheet')));
  });

  describe('slips that disagree with the saved facts', () => {
    const now = fact(SECOND, 17), slip = { section: 'sheet', key: 'level', before: old.level, after: now };
    beforeEach(() => assertSucceeds(save('ian', 'steezi', { now: old })));
    const cases: [string, Opts][] = [
      ['a wrong new value', { slips: { 'sheet|level': { ...slip, after: fact(SECOND, 60) } } }],
      ['a wrong earlier value', { slips: { 'sheet|level': { ...slip, before: fact(FIRST, 3) } } }],
      ['a changed fact called new', { slips: { 'sheet|level': { ...slip, before: null } } }],
      ['a change left out', { state: { facts: { level: now, location: fact(SECOND, 'Westfall') } } }],
      ['a slip for a fact that did not change', { slips: { 'sheet|location': { section: 'sheet', key: 'location', before: null, after: null } } }],
      ['a slip under the wrong name', { slips: { 'sheet|location': slip } }],
      ['an extra field on a slip', { slips: { 'sheet|level': { ...slip, extra: 1 } } }],
      ['a save that changes nothing', { now: old }],
      ['a fact removed without an undo', { now: {}, state: { removed: { level: SECOND } } }],
      ['a removal marker for a fact that is saved', { state: { removed: { level: SECOND } } }],
      ['a removal marker for a fact that did not change', { state: { removed: { location: SECOND } } }],
    ];
    // The same `now` in the state and the slips, so each case is wrong in one way only.
    it.each(cases)('refuses %s', (_, o) => assertFails(second({ now: { level: now }, ...o })));
    it('accepts the same save when it is true', () => assertSucceeds(second({ now: { level: now }, slips: { 'sheet|level': slip } })));
  });
});

describe('what a fact may hold', () => {
  const one = (section: string, key: string, value: unknown, more: Data = {}) => save('ian', 'steezi', { section, now: { [key]: fact(FIRST, value, more) } });
  const LONG = Array.from({ length: 20 }, () => 'x'.repeat(300));
  const good: [string, string, unknown][] = [
    ['sheet', 'level', 60], ['sheet', 'location', 'Westfall'], ['sheet', 'gear.Main hand', { name: 'Staff', itemId: 2042, suffix: 'of the Owl', note: 'n' }], ['sheet', 'gear.Head', null], ['sheet', 'gear.Ranged', { name: 'Fine Shortbow' }],
    ['sheet', 'skill.Cooking', [95, 150]], ['sheet', 'talent.Nature’s Grasp', 5], ['sheet', 'spell.Mark of the Wild', 'Rank 1'], ['sheet', 'spell.Bear/Cat Form', 'learned'],
    ['quests', 'done.153', true], ['quests', 'done.legacy:some-quest', false], ['quests', 'log.13', { title: 'A quest', level: 20, objectives: LONG }], ['quests', 'log.13', null],
    ['goals', 'zone.westfall', true], ['goals', 'route.farm-loop', false], ['goals', 'recipe.733', 'learned'], ['goals', 'session.next', 'Cook'], ['goals', 'session.base', 'duskwood'], ['goals', 'session.base', null], ['goals', 'session.plan-gear-smites-mighty-hammer', 'wanted'], ['goals', 'session.plan-talent-heart-of-the-wild', null], ['goals', 'note', 'n'],
  ];
  it.each(good)('accepts %s %s', (section, key, value) => assertSucceeds(one(section, key, value)));

  const bad: [string, string, unknown][] = [
    ['sheet', 'level', 99], ['sheet', 'level', '20'], ['sheet', 'level', 20.5], ['sheet', 'gold', 1], ['sheet', 'location', 'x'.repeat(121)],
    ['sheet', 'gear.Tail', null], ['sheet', 'gear.Head', { name: '' }], ['sheet', 'gear.Head', { name: 'Hat', price: 1 }], ['sheet', 'gear.Head', 'Hat'],
    ['sheet', 'skill.Cooking', [90, 75]], ['sheet', 'skill.Cooking', [90]], ['sheet', 'skill.<b>', [1, 2]], ['sheet', 'talent.X', 6],
    ['quests', 'done.153', 'yes'], ['quests', 'done.abc', true], ['quests', 'log.13', { title: 'A', extra: 1 }], ['quests', 'log.13', { title: 'A', objectives: ['x'.repeat(301)] }], ['quests', 'log.13', { title: 'A', objectives: [...LONG, 'x'] }],
    ['goals', 'recipe.733', 'maybe'], ['goals', 'zone.westfall', 1], ['goals', 'note', 'x'.repeat(4001)], ['goals', 'level', 20],
  ];
  it.each(bad)('refuses %s %s: %j', (section, key, value) => assertFails(one(section, key, value)));

  const broken: [string, Data][] = [
    ['a time in the future', { observedAt: at(-1) }], ['a decision in the future', { settledAt: at(-1) }], ['a time as text', { observedAt: '2026-12-22T00:00:00Z' }],
    ['a source that differs from the record', { source: 'import' }], ['an unknown confidence', { confidence: 'sure' }], ['the ID of another update', { updateId: 'update-9999' }], ['an extra field', { extra: 1 }],
  ];
  it.each(broken)('refuses %s', (_, more) => assertFails(one('sheet', 'level', 20, more)));
  it('refuses a fact with no time', () => { const { observedAt: _, ...f } = fact(FIRST); return assertFails(save('ian', 'steezi', { now: { level: f } })); });
  it('lets only a player say a quest is not done', async () => {
    const now = { 'done.153': fact(FIRST, false, { source: 'import' }) };
    await assertFails(save('ian', 'steezi', { section: 'quests', now, update: { source: 'import' } }));
  });
  it('accepts seven of the largest facts in one save, and refuses eight', async () => {
    const entry = { title: 'x'.repeat(200), level: 60, objectives: LONG };
    const make = (n: number, id: string) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`log.${i + 1}`, fact(id, entry)]));
    await assertFails(save('ian', 'steezi', { section: 'quests', now: make(8, FIRST) }));
    const was = make(7, FIRST);
    await assertSucceeds(save('ian', 'steezi', { section: 'quests', now: was }));
    await assertSucceeds(save('ian', 'steezi', { section: 'quests', id: SECOND, revision: 2, was, now: make(7, SECOND) }));
  });
  /** One save across sections, the way the app does it. */
  const across = (facts: Record<string, Record<string, unknown>>, id = FIRST, update: Data = {}) => {
    const db = as('kaleb'), b = writeBatch(db), base = 'characters/kaleb-mart';
    for (const [section, values] of Object.entries(facts)) {
      const now = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, fact(id, value, { source: 'import' })]));
      b.set(doc(db, `${base}/state/${section}`), { revision: 1, lastUpdateId: id, facts: now, changed: Object.keys(now) });
      for (const [key, after] of Object.entries(now)) b.set(doc(db, `${base}/updates/${id}/changes/${slipId(section, key)}`), { section, key, before: null, after });
    }
    b.set(doc(db, `${base}/updates/${id}`), { writerUid: 'kaleb', writerName: 'Kaleb', source: 'import', recordedAt: serverTimestamp(), observedAt: null,
      changed: Object.fromEntries(Object.entries(facts).map(([s, v]) => [s, Object.keys(v)])), preparedBy: 'Codex', note: 'n', ...update });
    return b.commit();
  };
  const done = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`done.${i + 1}`, true]));
  const zones = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`zone.z${i + 1}`, true]));
  it('accepts seven facts across all three sections', () => assertSucceeds(across({ sheet: { level: 20, location: 'Westfall' }, quests: done(3), goals: zones(2) })));
  it('counts facts across sections, so eight are refused however they are spread', async () => {
    await assertFails(across({ sheet: { level: 20, location: 'Westfall' }, quests: done(3), goals: zones(3) }));
    await assertFails(across({ quests: done(7), goals: zones(1) }));
    await assertFails(across({ quests: done(4), goals: zones(4) }));
  });
  it('refuses a save that changes more than its history record says', async () => {
    const facts = { quests: done(7), goals: zones(1) }, quests = Object.keys(done(7));
    await assertFails(across(facts, FIRST, { changed: { quests } }));
    await assertFails(across({ quests: done(2), goals: zones(1) }, FIRST, { changed: { quests: ['done.1', 'done.2'] } }));
  });
  it('keeps the ID format of a part for parts, with the right number', async () => {
    const one = { sheet: { level: 20 } };
    await assertFails(across(one, 'update-0001~1'));
    await assertFails(across(one, 'update-0001~2', { part: 1, parts: 2 }));
    await assertFails(across(one, 'update-0001-1', { part: 1, parts: 2 }));
    await assertSucceeds(across(one, 'update-0001~1', { part: 1, parts: 2 }));
  });
});

describe('newest wins', () => {
  const second = (was: Data, now: Data, update: Data = {}) => save('ian', 'steezi', { id: SECOND, revision: 2, was: { level: was }, now: { level: now }, update });
  const cases: [string, boolean, Data, Data][] = [
    ['a newer value', true, { observedAt: at(5) }, { observedAt: at(1) }],
    ['an older value', false, { observedAt: at(5) }, { observedAt: at(6) }],
    ['an older value the owner chose', true, { observedAt: at(5) }, { observedAt: at(6), settledAt: at(1) }],
    ['an unknown time', false, { observedAt: at(5) }, { observedAt: null }],
    ['an unknown time the owner settled', true, { observedAt: at(5) }, { observedAt: null, settledAt: at(1) }],
    ['a value over one with no time', false, { observedAt: null }, { observedAt: at(1) }],
    ['a value seen before the last decision', false, { observedAt: at(8), settledAt: at(3) }, { observedAt: at(5) }],
  ];
  it.each(cases)('%s: %s', async (_, allowed, was, now) => {
    const old = fact(FIRST, 16, was);
    await assertSucceeds(save('ian', 'steezi', { now: { level: old } }));
    await (allowed ? assertSucceeds : assertFails)(second(old, fact(SECOND, 17, now)));
  });
  it('an equal time needs a decision', async () => {
    const old = fact(FIRST);
    await assertSucceeds(save('ian', 'steezi', { now: { level: old } }));
    await assertFails(second(old, fact(SECOND, 17, { observedAt: old.observedAt })));
  });
  it('the same value can gain a time', async () => {
    const old = fact(FIRST, 16, { observedAt: null });
    await assertSucceeds(save('ian', 'steezi', { now: { level: old } }));
    await assertSucceeds(second(old, fact(SECOND, 16)));
  });
});

describe('undo', () => {
  const THIRD = 'update-0003', one = fact(FIRST, 16), two = fact(SECOND, 17), back = { ...one, updateId: THIRD };
  const undo = (undoes: string, o: Opts) => save('ian', 'steezi', { id: THIRD, revision: 3, was: { level: two }, now: { level: back }, ...o, update: { undoes, ...o.update } });
  beforeEach(async () => {
    await assertSucceeds(save('ian', 'steezi', { now: { level: one } }));
    await assertSucceeds(save('ian', 'steezi', { id: SECOND, revision: 2, was: { level: one }, now: { level: two } }));
  });
  it('puts back the older value', () => assertSucceeds(undo(SECOND, {})));
  it('refuses the older value without saying it is an undo', () => assertFails(save('ian', 'steezi', { id: THIRD, revision: 3, was: { level: two }, now: { level: back } })));
  it('refuses to undo an update that does not exist', () => assertFails(undo('update-9999', {})));
  it('refuses a value that was never there', () => assertFails(undo(SECOND, { now: { level: { ...back, value: 60 } } })));
  it('refuses to change when the value was seen', () => assertFails(undo(SECOND, { now: { level: { ...back, observedAt: at(1) } } })));
  it('refuses to keep the ID of the first update', () => assertFails(undo(SECOND, { now: { level: one } })));
  it('refuses to undo an update that has been replaced', () => assertFails(undo(FIRST, { now: {}, state: { removed: { level: THIRD } } })));
  it('refuses to slip in another fact', () => assertFails(undo(SECOND, { now: { level: back, location: fact(THIRD, 'Westfall') } })));

  describe('of a fact that was new', () => {
    const FOURTH = 'update-0004', place = fact(THIRD, 'Westfall', { observedAt: at(1) });
    const removal = (o: Opts = {}) => save('ian', 'steezi', { id: FOURTH, revision: 4, was: { level: two, location: place }, now: { level: two }, state: { removed: { location: FOURTH } }, update: { undoes: THIRD }, ...o });
    beforeEach(() => assertSucceeds(save('ian', 'steezi', { id: THIRD, revision: 3, was: { level: two }, now: { level: two, location: place } })));
    it('makes it unknown again', () => assertSucceeds(removal()));
    it('needs the marker that says which update removed it', async () => {
      await assertFails(removal({ state: {} }));
      await assertFails(removal({ state: { removed: { location: THIRD } } }));
    });
    it('can itself be undone, but only once', async () => {
      await assertSucceeds(removal());
      const again = (id: string, revision: number, o: Opts = {}) => save('ian', 'steezi', { id, revision, was: { level: two }, now: { level: two, location: { ...place, updateId: id } }, update: { undoes: FOURTH }, ...o });
      await assertFails(again('update-0005', 5, { state: { removed: { location: FOURTH } } }));
      await assertSucceeds(again('update-0005', 5));
      await assertFails(again('update-0006', 6));
    });
    it('can only be undone by naming the latest removal', async () => {
      const add = (id: string, revision: number, undoes: string) => save('ian', 'steezi', { id, revision, was: { level: two }, now: { level: two, location: { ...place, updateId: id } }, update: { undoes } });
      await assertSucceeds(removal());
      await assertSucceeds(add('update-0005', 5, FOURTH));
      await assertSucceeds(save('ian', 'steezi', { id: 'update-0006', revision: 6, was: { level: two, location: { ...place, updateId: 'update-0005' } }, now: { level: two }, state: { removed: { location: 'update-0006' } }, update: { undoes: 'update-0005' } }));
      await assertFails(add('update-0007', 7, FOURTH));
      await assertSucceeds(add('update-0007', 7, 'update-0006'));
    });
    it('cannot be undone by the wrong update after it was removed', async () => {
      await assertSucceeds(removal());
      await assertFails(save('ian', 'steezi', { id: 'update-0005', revision: 5, was: { level: two }, now: { level: two, location: { ...place, updateId: 'update-0005' } }, update: { undoes: THIRD } }));
    });
  });
});
