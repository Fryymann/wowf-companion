import { GoogleAuthProvider, onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { collection, doc, getDocs, limit, onSnapshot, orderBy, query, type QueryDocumentSnapshot, type Timestamp } from 'firebase/firestore';
import { eachFact, loadFact, type ChangedKeys, type StoredFact } from '../../shared/src/history.ts';
import { blockers, merge, tapTime } from '../../shared/src/merge.ts';
import { splitPatch, type Reviewed } from '../../shared/src/split.ts';
import { SECTIONS, type AppliedChange, type Change, type Patch, type Removed, type Sections } from '../../shared/src/types.ts';
import { auth, db } from './firebase.ts';
import { SaveQueue, type ItemStatus, type QueueItem, type SaveResult } from './queue.ts';
import { savePatch } from './save.ts';
import { slipReader } from './slips.ts';

export interface Character { id: string; ownerUid: string; name: string; race: string; class: string }
export interface Pair { id: string; name: string; characterIds: string[] }
export interface Update {
  id: string; writerName: string; source: string; preparedBy?: string; note?: string; undoes?: string; part?: number; parts?: number;
  recordedAt: Timestamp | null; observedAt: Timestamp | null; changed: ChangedKeys; changes: AppliedChange[];
  /** False while some of `changes` could not be read. */
  complete: boolean;
}
interface User { uid: string; name: string; role: 'admin' | 'player' | null }

export const state = {
  user: null as User | null,
  /** False until Firebase has said whether this browser is signed in. */
  signInKnown: false,
  characters: new Map<string, Character>(),
  pairs: new Map<string, Pair>(),
  saved: new Map<string, Sections>(),
  history: [] as Update[],
  ready: false,
  error: '',
};
let queue: SaveQueue | null = null;
let listener = () => {};
let scheduled = false;
/** Several documents often change together, so draw once for all of them. */
export function changed() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => { scheduled = false; listener(); });
}
export const onChange = (f: () => void) => { listener = f; };
const fail = (e: Error) => { state.error = `Could not load live data: ${e.message}`; changed(); };

export const queued = (): QueueItem[] => queue?.items ?? [];
export const canEdit = (id: string) => {
  const { user } = state, c = state.characters.get(id);
  return !!user?.role && !!c && (user.role === 'admin' || c.ownerUid === user.uid);
};
/** What is saved, plus this browser's unsent changes. */
export function sections(id: string): Sections {
  let s = state.saved.get(id) ?? {};
  for (const { patch, status } of queued()) {
    if (patch.characterId !== id || status !== 'pending') continue;
    const m = merge(s, patch);
    if (!blockers(m).length) s = m.next;
  }
  return s;
}
/**
 * A save can finish just before the page hears the new value. Until then the change stays in the queue, or the old value
 * would show for a moment and a tap would count from it. Gives up after two seconds, because the change is already saved.
 */
const landing = new Set<() => void>();
const heard = (patch: Patch) => new Promise<void>(done => {
  const check = () => {
    if (merge(state.saved.get(patch.characterId) ?? {}, patch).changed.length) return;
    finish();
  };
  const finish = () => { clearTimeout(timer); landing.delete(check); done(); };
  const timer = setTimeout(finish, 2000);
  landing.add(check);
  check();
});
export const isPending = (id: string, section: string, key: string) => queued().some(i =>
  i.status === 'pending' && i.patch.characterId === id && i.patch.changes.some(c => c.section === section && c.key === key));

export const newId = () => crypto.randomUUID();
export type SubmitStatus = SaveResult['status'] | ItemStatus;
/** The one that matters most to the player comes first. */
const WORST: SubmitStatus[] = ['failed', 'review', 'pending', 'saved', 'duplicate', 'nothing'];
/** Every part is kept in this browser before the first is sent. A part that fails leaves the others saved. */
export async function submit(patch: Patch, reviewed?: Reviewed): Promise<SubmitStatus> {
  const q = queue;
  if (!q || !canEdit(patch.characterId)) throw new Error('You can only change your own characters.');
  const parts = splitPatch(patch, reviewed);
  const results = await Promise.all(parts.map(p => q.add(p.patch, p.approval)));
  return WORST.find(s => results.includes(s))!;
}
/** A tap on the screen: the player says this is true right now. */
export const tap = (characterId: string, ...changes: Change[]) =>
  submit({ schema: 1, id: newId(), characterId, source: 'player', observedAt: tapTime(sections(characterId), changes, Date.now()), changes });
export const retry = (id: string) => queue?.retry(id);
export const discard = (id: string) => queue?.discard(id);

export const signOut = () => firebaseSignOut(auth);
/** False when the player closed the Google window without choosing an account. */
export async function googleSignIn(): Promise<boolean> {
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, google);
    return true;
  } catch (e) {
    const { code } = e as { code?: string };
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return false;
    if (code === 'auth/popup-blocked') throw new Error('Your browser blocked the Google window. Allow pop-ups for this page and try again.');
    throw e;
  }
}
/** Emulator accounts only. */
export const testSignIn = (uid: string) => signInWithEmailAndPassword(auth, `${uid}@example.com`, 'emulator-only');

const readSlips = slipReader(async path => {
  const load = (f: StoredFact<Timestamp> | null) => f && loadFact(f);
  return (await getDocs(collection(db, `${path}/changes`))).docs.map(d => {
    const { section, key, before, after } = d.data() as Omit<AppliedChange, 'before' | 'after'> & Record<'before' | 'after', StoredFact<Timestamp> | null>;
    return { section, key, before: load(before), after: load(after) };
  });
});
let stopHistory = () => {}, historyFor = '', historyTurn = 0, historyDocs: QueryDocumentSnapshot[] = [];
async function showHistory() {
  const turn = ++historyTurn;
  const found = await Promise.all(historyDocs.map(async d => {
    const data = d.data() as Omit<Update, 'id' | 'changes' | 'complete'>;
    return { ...data, id: d.id, ...await readSlips(d.ref.path, data.changed) };
  }));
  if (turn !== historyTurn) return;
  state.history = found;
  changed();
}
/** Reads again what a bad connection left out. */
const completeHistory = () => { if (navigator.onLine && state.history.some(u => !u.complete)) showHistory().catch(fail); };
export function watchHistory(id: string) {
  if (id === historyFor) return;
  stopHistory(); historyFor = id; historyTurn++; historyDocs = []; state.history = [];
  if (!id) return;
  stopHistory = onSnapshot(query(collection(db, `characters/${id}/updates`), orderBy('recordedAt', 'desc'), limit(20)), snap => {
    historyDocs = snap.docs;
    showHistory().catch(fail);
  }, fail);
}

export function start() {
  const watched = new Map<string, () => void>();
  onSnapshot(collection(db, 'characters'), snap => {
    state.characters = new Map(snap.docs.map(d => [d.id, { id: d.id, ...d.data() } as Character]));
    for (const id of state.characters.keys()) {
      if (watched.has(id)) continue;
      watched.set(id, onSnapshot(collection(db, `characters/${id}/state`), s => {
        const field = (section: string, name: string) => s.docs.find(d => d.id === section)?.data()[name] ?? {};
        state.saved.set(id, {
          ...Object.fromEntries(SECTIONS.map(n => [n, eachFact(field(n, 'facts') as Record<string, StoredFact<Timestamp>>, loadFact)])),
          removed: Object.fromEntries(SECTIONS.map(n => [n, field(n, 'removed')])) as Removed,
        });
        for (const check of landing) check();
        changed();
      }, fail));
    }
    for (const [id, stop] of watched) if (!state.characters.has(id)) { stop(); watched.delete(id); state.saved.delete(id); }
    state.ready = true;
    changed();
  }, fail);
  onSnapshot(collection(db, 'pairs'), snap => {
    state.pairs = new Map(snap.docs.map(d => [d.id, { id: d.id, ...d.data() } as Pair]));
    changed();
  }, fail);

  let stopMember = () => {};
  onAuthStateChanged(auth, user => {
    stopMember(); queue = null; state.user = null; state.signInKnown = true;
    if (user) {
      const me: User = state.user = { uid: user.uid, name: user.displayName ?? 'Player', role: null };
      stopMember = onSnapshot(doc(db, 'members', user.uid), d => {
        const m = d.data() as { name: string; role: User['role'] } | undefined;
        me.role = m?.role ?? null;
        if (m) me.name = m.name;
        if (m && !queue) {
          queue = new SaveQueue({ uid: user.uid, storage: localStorage, online: () => navigator.onLine, changed, send: async (p, approval) => {
            const result = await savePatch(db, me, p, approval);
            if (result.status === 'saved') await heard(p);
            return result;
          } });
          void queue.flush();
        }
        if (!m) queue = null;
        changed();
      }, fail);
    }
    changed();
  });
  addEventListener('online', () => { changed(); void queue?.flush(); completeHistory(); });
  addEventListener('offline', changed);
  addEventListener('storage', changed);
  // Covers a server that was unreachable while the browser still believed it was online.
  setInterval(() => { completeHistory(); if (queued().some(i => i.status === 'pending')) void queue?.flush(); }, 30_000);
}
