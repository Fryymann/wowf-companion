import { readBackup } from '../backup.ts';
import { h } from '../dom.ts';
import { section } from '../fold.ts';
import { db, onEmulator } from '../firebase.ts';
import { when } from '../format.ts';
import { changed, googleSignIn, signOut, state, testSignIn } from '../store.ts';
import { setTheme, theme, THEMES } from '../theme.ts';

const LAST = 'wowf-last-backup';
const FAILED = 'Sign-in failed: ';
let status = '';

export function settingsView() {
  const u = state.user;
  return [h('header', { class: 'hero' }, h('h1', null, 'Settings')), h('div', { class: 'columns' },
    section('settings.account', 'Account', () =>
      u ? [h('p', null, `Signed in as ${u.name}${u.role === 'admin' ? ' (admin)' : ''}.`),
        !u.role && h('p', { class: 'message' }, `You are waiting for access. You can still look around. Give Ian this ID: ${u.uid}`),
        h('button', { onclick: () => void signOut() }, 'Sign out')]
      : [h('p', null, 'Anyone can look around. Sign in to make changes.'),
        h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: () => signIn() }, 'Sign in with Google')),
        onEmulator && h('p', { class: 'note' }, 'Test accounts, for the local emulator only:'),
        onEmulator && h('div', { class: 'actions' }, [['ian', 'Ian'], ['kaleb', 'Kaleb'], ['stranger', 'Stranger']].map(([id, name]) =>
          h('button', { onclick: () => signIn(() => testSignIn(id!)) }, `Sign in as ${name}`)))], { open: true }),
    section('settings.colors', 'Color scheme', () => [
      h('p', null, 'Saved in this browser only.'),
      h('div', { class: 'actions', role: 'group', 'aria-label': 'Color scheme' }, THEMES.map(([id, name]) =>
        h('button', { id: `theme-${id}`, 'aria-pressed': String(theme() === id), onclick: () => { setTheme(id); changed(); } }, name)))], { open: true }),
    u?.role === 'admin' && section('settings.backup', 'Backup', () => [
      h('p', null, localStorage.getItem(LAST) ? `Last backup from this browser: ${when(localStorage.getItem(LAST))}.` : 'No backup from this browser yet.'),
      h('button', { class: 'primary', onclick: () => void backup() }, 'Download backup')], { open: true }),
    status && h('p', { role: 'status', class: 'message' }, status))];
}

export const signInProblem = () => (status.startsWith(FAILED) ? status : '');
export function signIn(method: () => Promise<unknown> = googleSignIn) {
  if (status) { status = ''; changed(); }
  method().catch((e: Error) => { status = FAILED + e.message; changed(); });
}

async function backup() {
  try {
    const b = await readBackup(db);
    const url = URL.createObjectURL(new Blob([JSON.stringify(b)], { type: 'application/json' }));
    h('a', { href: url, download: `wowf-${b.exportedAt.slice(0, 10)}.backup.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    localStorage.setItem(LAST, b.exportedAt);
    status = `Backed up ${Object.keys(b.docs).length} records.`;
  } catch (e) { status = `Backup failed: ${(e as Error).message}`; }
  changed();
}
