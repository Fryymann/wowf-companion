import { MAX_FACTS_PER_SAVE } from '../../../shared/src/history.ts';
import { blockers, madeAbout, merge, settle, type Choices, type Outcome } from '../../../shared/src/merge.ts';
import { updateOf } from '../../../shared/src/split.ts';
import { undoPatch } from '../../../shared/src/undo.ts';
import { patchFromText } from '../../../shared/src/validate.ts';
import type { Patch } from '../../../shared/src/types.ts';
import { dialog, h } from '../dom.ts';
import { section } from '../fold.ts';
import { factName, factText, when } from '../format.ts';
import { handoffText } from '../handoff.ts';
import { canEdit, changed, discard, newId, queued, retry, sections, state, submit, watchHistory, type SubmitStatus, type Update } from '../store.ts';

const SAYS: Record<Outcome, string> = { apply: 'Will change', refresh: 'Seen again, later', same: 'Already saved', stale: 'Older than what is saved, so ignored', conflict: 'Unclear which is newer' };
const DONE = { saved: 'Saved.', duplicate: 'This update was already saved. Nothing changed.', nothing: 'Nothing to change.', pending: 'Waiting to save. It will be sent when you are back online.',
  failed: 'The server refused this update. See the message at the top.', review: 'The character changed since this preview. Please check it again.',
  someReview: 'The character changed since this preview. These changes still need your decision.' };

let text = '', errors: string[] = [], patch: Patch | null = null, message = '', busy = false;
const settled: Choices = new Map();

/** The waiting copy stays in this browser until the new decision replaces it, so closing the tab loses nothing. */
export function review(p: Patch) { patch = p; settled.clear(); errors = []; message = ''; location.hash = `#/updates/${p.characterId}`; changed(); }

/** True while the Updates page shows a preview. */
export const reviewing = () => !!patch;

export function updatesView(id: string) {
  const c = state.characters.get(id);
  watchHistory(id);
  if (!c) return [h('p', { class: 'empty' }, 'Choose a character.')];
  return [
    h('header', { class: 'hero' }, h('div', null, h('h1', null, 'Updates'), h('p', null, c.name)),
      h('button', { onclick: () => copy(id) }, 'Copy for chat')),
    h('div', { class: 'columns' },
      section('updates.review', 'Review an update', () => (patch ? preview(patch) : pasteBox()),
        { open: true, during: patch?.id, class: 'wide', always: message && h('p', { role: 'status', class: 'message' }, message) }),
      section('updates.history', 'History', () => history(id), { open: true, class: 'wide' })),
  ];
}

function pasteBox() {
  if (!state.user?.role) return h('p', { class: 'empty' }, 'Sign in as a player to add updates.');
  return [
    h('label', { for: 'patch-text' }, 'Paste the reply from your chat, or an import file'),
    h('textarea', { id: 'patch-text', rows: 8, value: text, oninput: (e: Event) => { text = (e.target as HTMLTextAreaElement).value; } }),
    errors.length > 0 && h('ul', { class: 'errors', role: 'alert' }, errors.map(e => h('li', null, e))),
    h('button', { class: 'primary', onclick: () => {
      const r = patchFromText(text);
      errors = r.errors; message = '';
      if (r.patch && !state.characters.has(r.patch.characterId)) errors = [`There is no character called "${r.patch.characterId}".`];
      else if (r.patch && !canEdit(r.patch.characterId)) errors = [`This update is for ${state.characters.get(r.patch.characterId)!.name}. You can only change your own characters.`];
      else if (r.patch) { patch = r.patch; settled.clear(); location.hash = `#/updates/${patch.characterId}`; }
      changed();
    } }, 'Review'),
  ];
}

function preview(p: Patch) {
  const now = new Date().toISOString();
  const s = sections(p.characterId), first = merge(s, p);
  const chosen = settle(s, p, settled, now);
  const m = merge(s, chosen), open = blockers(m).length;
  const finish = (note: string) => { patch = null; text = ''; settled.clear(); message = note; busy = false; changed(); };
  const parts = Math.ceil(p.changes.length / MAX_FACTS_PER_SAVE);
  const waiting = queued().some(i => i.patch.id === p.id && i.status === 'review');
  const apply = async () => {
    busy = true; changed();
    let status: SubmitStatus = 'nothing';
    if (m.changed.length) status = await submit(chosen, { original: p, seen: s });
    else discard(p.id); // The owner kept everything, so nothing is left to send.
    // Saved parts are done. The others are asked about one at a time, each with only its own rows.
    const left = queued().find(i => i.status === 'review' && updateOf(i.patch.id) === updateOf(p.id) && i.patch.characterId === p.characterId);
    finish(left ? (left.patch.id === p.id ? DONE.review : DONE.someReview) : DONE[status]);
    if (left) { patch = left.approval?.original ?? left.patch; changed(); }
  };
  return [
    h('p', null, `For ${state.characters.get(p.characterId)?.name ?? p.characterId}`, p.preparedBy && `, prepared by ${p.preparedBy}`, ` · ${p.source}, ${when(p.observedAt)}`),
    p.note && h('p', { class: 'note' }, p.note),
    h('div', { class: 'scroll' }, h('table', null, h('thead', null, h('tr', null, ['Fact', 'Now', 'New', ''].map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', null, first.results.map(r => {
        const key = `${r.change.section}/${r.change.key}`, choice = madeAbout(settled, r);
        const choose = (v: 'use' | 'keep', label: string) => h('button', { id: `${v}-${key}`, 'aria-pressed': String(choice === v), onclick: () => { settled.set(key, { choice: v, before: r.before }); changed(); } }, label);
        const incoming = 'value' in r.change ? factText({ value: r.change.value, observedAt: null, source: p.source, confidence: r.change.confidence ?? 'confirmed', updateId: p.id }, r.change.key) : factText(r.after, r.change.key);
        return h('tr', { class: r.outcome, 'data-fact': key }, h('th', { scope: 'row' }, factName(r.change.key)),
          h('td', null, factText(r.before, r.change.key), r.before && h('small', null, when(r.before.observedAt))), h('td', null, incoming),
          h('td', null, SAYS[r.outcome], r.outcome === 'conflict' && h('div', { class: 'choice' }, choose('keep', 'Keep current'), choose('use', 'Use new'))));
      })))),
    parts > 1 && h('p', { class: 'note' }, `This saves in ${parts} parts. History shows each part.`),
    h('div', { class: 'actions' },
      h('button', { onclick: () => { if (waiting) discard(p.id); finish('Update discarded.'); } }, 'Discard'),
      h('button', { class: 'primary', disabled: busy || open > 0 || (!m.changed.length && !waiting), onclick: () => void apply() },
        open ? `Settle ${open} first` : m.changed.length ? 'Apply' : waiting ? 'Finish' : 'Nothing to apply')),
  ];
}

function history(id: string) {
  if (!state.history.length) return h('p', { class: 'empty' }, 'No updates yet.');
  return h('ul', { class: 'history' }, state.history.map(u => {
    const total = Object.values(u.changed).flat().length, name = u.complete && total === 1 ? factName(u.changes[0]!.key) : `${total} facts`;
    return h('li', null,
      h('div', null, h('b', null, u.undoes ? 'Undo' : name),
        h('small', null, `${u.writerName}${u.preparedBy ? `, prepared by ${u.preparedBy}` : ''}${u.part ? ` · part ${u.part} of ${u.parts}` : ''} · ${u.source} · ${u.recordedAt ? when(u.recordedAt.toDate().toISOString()) : 'saving'}`),
        u.note && h('small', null, u.note),
        u.complete ? total <= 5 && u.changes.map(x => h('small', null, `${factName(x.key)}: ${factText(x.before, x.key)} → ${factText(x.after, x.key)}`))
          : h('small', null, 'Not everything in this update has loaded yet. It will be tried again.')),
      // Undoing half an update would look like undoing all of it.
      canEdit(id) && u.complete && h('button', { onclick: () => undo(id, u), 'aria-label': `Undo ${name}` }, 'Undo'));
  }));
}

function undo(id: string, u: Update) {
  const { patch: p, skipped } = undoPatch({ ...u, characterId: id }, sections(id), newId());
  const note = skipped.length ? ` ${skipped.length} changed again since, so ${skipped.length === 1 ? 'it was' : 'they were'} left alone.` : '';
  if (!p.changes.length) { message = 'Nothing to undo. Everything in that update has changed since.'; changed(); return; }
  void submit(p).then(s => { message = (s === 'saved' ? 'Undone.' : DONE[s]) + note; changed(); });
}

function copy(id: string) {
  const area = h('textarea', { rows: 14, readonly: true, id: 'handoff', 'aria-label': 'Text for chat', value: handoffText(state.characters.get(id)!, sections(id), new Date().toISOString(), newId()) });
  const status = h('p', { role: 'status' });
  dialog('Copy for chat', [h('p', null, 'Paste this into your chat, along with what changed or a screenshot.'), area, status], close => [
    h('button', { onclick: close }, 'Close'),
    h('button', { class: 'primary', onclick: () => {
      navigator.clipboard.writeText(area.value).then(() => { status.textContent = 'Copied.'; }, () => { area.select(); status.textContent = 'Could not copy. The text is selected, so press Ctrl+C.'; });
    } }, 'Copy')]);
}

/** Changes from this browser that are not on the server yet. */
export function queueBar() {
  const items = queued();
  const offline = !navigator.onLine;
  if (!items.length && !offline) return null;
  return h('aside', { class: 'queue', role: 'status' }, offline && h('p', null, 'You are offline. Changes are kept in this browser and sent when you reconnect.'),
    items.map(i => h('div', { class: i.status, 'data-status': i.status },
      h('span', null, `${state.characters.get(i.patch.characterId)?.name ?? i.patch.characterId}: ${i.patch.changes.map(c => factName(c.key)).slice(0, 3).join(', ')}${i.patch.changes.length > 3 ? '…' : ''} · `,
        i.status === 'pending' ? 'waiting to save' : i.status === 'review' ? 'needs your decision' : `not saved (${i.error ?? 'unknown error'})`),
      i.status === 'review' && h('button', { onclick: () => review(i.approval?.original ?? i.patch) }, 'Review'),
      i.status !== 'review' && !offline && h('button', { onclick: () => void retry(i.patch.id) }, 'Retry'),
      i.status !== 'pending' && h('button', { onclick: () => discard(i.patch.id) }, 'Discard'))));
}
