import { onAuthStateChanged, signInWithEmailAndPassword, signOut as firebaseSignOut } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, orderBy, query, type Timestamp } from 'firebase/firestore';
import { fromHistory, type StoredHistory } from '../../shared/src/history.ts';
import { blockers, merge } from '../../shared/src/merge.ts';
import { SECTIONS, type AppliedChange, type Change, type Facts, type Patch, type Removed, type Sections } from '../../shared/src/types.ts';
import { auth, db } from './firebase.ts';
import { SaveQueue, type Approval, type QueueItem } from './queue.ts';
import { savePatch } from './save.ts';

export interface Character { id: string; ownerUid: string; name: string; race: string; class: string }
export interface Pair { id: string; name: string; characterIds: string[] }
export interface Update {
  id: string; writerName: string; source: string; preparedBy?: string; note?: string; undoes?: string;
  recordedAt: Timestamp | null; observedAt: Timestamp | null; changes: AppliedChange[];
}
interface User { uid: string; name: string; role: 'admin' | 'player' | null }

export const state = {
  user: null as User | null,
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
export const isPending = (id: string, section: string, key: string) => queued().some(i =>
  i.status === 'pending' && i.patch.characterId === id && i.patch.changes.some(c => c.section === section && c.key === key));

export const newId = () => crypto.randomUUID();
export function submit(patch: Patch, approval?: Approval) {
  if (!queue || !canEdit(patch.characterId)) throw new Error('You can only change your own characters.');
  return queue.add(patch, approval);
}
/** A tap on the screen: the player says this is true right now. */
export const tap = (characterId: string, ...changes: Change[]) =>
  submit({ schema: 1, id: newId(), characterId, source: 'player', observedAt: new Date().toISOString(), changes });
export const retry = (id: string) => queue?.retry(id);
export const discard = (id: string) => queue?.discard(id);

export const signOut = () => firebaseSignOut(auth);
/** Emulator accounts only. Google sign-in arrives with release 2. */
export const testSignIn = (uid: string) => signInWithEmailAndPassword(auth, `${uid}@example.com`, 'emulator-only');

let stopHistory = () => {}, historyFor = '';
export function watchHistory(id: string) {
  if (id === historyFor) return;
  stopHistory(); historyFor = id; state.history = [];
  if (!id) return;
  stopHistory = onSnapshot(query(collection(db, `characters/${id}/updates`), orderBy('recordedAt', 'desc'), limit(20)), snap => {
    state.history = snap.docs.map(d => ({ id: d.id, ...d.data(), changes: fromHistory(d.data() as StoredHistory) }) as Update);
    changed();
  }, fail);
}

export function start() {
  const watched = new Map<string, () => void>();
  onSnapshot(collection(db, 'characters'), snap => {
    state.characters = new Map(snap.docs.map(d => [d.id, { id: d.id, ...d.data() } as Character]));
    for (const id of state.characters.keys()) {
      if (watched.has(id)) continue;
      watched.set(id, onSnapshot(collection(db, `characters/${id}/state`), s => {
        const field = (name: string) => Object.fromEntries(SECTIONS.map(n => [n, s.docs.find(d => d.id === n)?.data()[name] ?? {}]));
        state.saved.set(id, { ...field('facts') as Record<string, Facts>, removed: field('removed') as Removed });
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
    stopMember(); queue = null; state.user = null;
    if (user) {
      const me: User = state.user = { uid: user.uid, name: user.displayName ?? 'Player', role: null };
      stopMember = onSnapshot(doc(db, 'members', user.uid), d => {
        const m = d.data() as { name: string; role: User['role'] } | undefined;
        me.role = m?.role ?? null;
        if (m) me.name = m.name;
        if (m && !queue) {
          queue = new SaveQueue({ uid: user.uid, storage: localStorage, online: () => navigator.onLine, changed, send: (p, approval) => savePatch(db, me, p, approval) });
          void queue.flush();
        }
        if (!m) queue = null;
        changed();
      }, fail);
    }
    changed();
  });
  addEventListener('online', () => { changed(); void queue?.flush(); });
  addEventListener('offline', changed);
  addEventListener('storage', changed);
  // Covers a server that was unreachable while the browser still believed it was online.
  setInterval(() => { if (queued().some(i => i.status === 'pending')) void queue?.flush(); }, 30_000);
}
