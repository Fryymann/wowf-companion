import { beforeEach, describe, expect, it } from 'vitest';
import { SaveQueue, type Approval, type SaveResult } from './queue.ts';
import type { Patch } from '../../shared/src/types.ts';

const patch = (id: string): Patch => ({ schema: 1, id, characterId: 'steezi', source: 'player', observedAt: null, changes: [{ section: 'sheet', key: 'level', value: 16 }] });
let store: Map<string, string>, online: boolean, sent: string[], approvals: (Approval | undefined)[], reply: (p: Patch) => Promise<SaveResult>;
const storage = () => ({ getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
const make = (uid = 'ian', timeoutMs = 50) => new SaveQueue({
  uid, storage: storage(), online: () => online, timeoutMs, changed: () => {},
  send: (p, approval) => { sent.push(p.id); approvals.push(approval); return reply(p); },
});
beforeEach(() => { store = new Map(); online = true; sent = []; approvals = []; reply = async () => ({ status: 'saved' }); });

describe('SaveQueue', () => {
  it('clears a change once it is saved', async () => {
    const q = make();
    expect(await q.add(patch('aaaaaaaa'))).toBe('saved');
    expect(q.items).toEqual([]);
  });
  it('holds changes while offline, survives a reload, then sends them in order', async () => {
    online = false;
    const q = make();
    await q.add(patch('aaaaaaaa')); await q.add(patch('bbbbbbbb'));
    expect(sent).toEqual([]);
    const reloaded = make();
    expect(reloaded.items.map(i => i.status)).toEqual(['pending', 'pending']);
    online = true;
    await reloaded.flush();
    expect(sent).toEqual(['aaaaaaaa', 'bbbbbbbb']);
    expect(reloaded.items).toEqual([]);
  });
  it('keeps a change pending when the server is unreachable or too slow', async () => {
    reply = async () => { throw Object.assign(new Error('down'), { code: 'unavailable' }); };
    const q = make();
    expect(await q.add(patch('aaaaaaaa'))).toBe('pending');
    reply = () => new Promise(() => {});
    await q.flush();
    expect(q.items[0]!.status).toBe('pending');
  });
  it('marks a refused change failed, and retries only when asked', async () => {
    reply = async () => { throw Object.assign(new Error('no'), { code: 'permission-denied' }); };
    const q = make();
    expect(await q.add(patch('aaaaaaaa'))).toBe('failed');
    await q.flush();
    expect(sent).toHaveLength(1);
    reply = async () => ({ status: 'saved' });
    await q.retry('aaaaaaaa');
    expect(q.items).toEqual([]);
  });
  it('sets aside a change that needs a decision', async () => {
    reply = async () => ({ status: 'review' });
    const q = make();
    expect(await q.add(patch('aaaaaaaa'))).toBe('review');
    await q.flush();
    expect(sent).toHaveLength(1);
    q.discard('aaaaaaaa');
    expect(q.items).toEqual([]);
  });
  describe('an approved update', () => {
    const approval: Approval = { plan: [['apply', null, 17]], original: { ...patch('aaaaaaaa'), note: 'as pasted' } };
    it('is still checked against what was approved after reconnecting and reloading', async () => {
      online = false;
      await make().add(patch('aaaaaaaa'), approval);
      online = true;
      await make().flush();
      expect(approvals).toEqual([approval]);
    });
    it('is still checked against what was approved on Retry', async () => {
      reply = async () => { throw Object.assign(new Error('no'), { code: 'permission-denied' }); };
      const q = make();
      await q.add(patch('aaaaaaaa'), approval);
      await q.retry('aaaaaaaa');
      expect(approvals).toEqual([approval, approval]);
    });
    it('keeps the original patch for a fresh review', async () => {
      reply = async () => ({ status: 'review' });
      await make().add(patch('aaaaaaaa'), approval);
      expect(make().items[0]).toMatchObject({ status: 'review', approval: { original: { note: 'as pasted' } } });
    });
  });
  it('skips stored entries that are not changes, and keeps the rest', async () => {
    online = false;
    await make().add(patch('aaaaaaaa'));
    const good = JSON.parse(store.get('wowf-queue-ian')!) as unknown[];
    store.set('wowf-queue-ian', JSON.stringify([null, {}, { status: 'pending', patch: { id: 'bbbbbbbb', characterId: 'steezi', changes: [null] } }, ...good]));
    expect(make().items.map(i => i.patch.id)).toEqual(['aaaaaaaa']);
    store.set('wowf-queue-ian', '{}');
    expect(make().items).toEqual([]);
  });
  it('keeps each person’s changes apart on a shared computer', async () => {
    online = false;
    await make('ian').add(patch('aaaaaaaa'));
    expect(make('kaleb').items).toEqual([]);
  });
  it('does not lose a change added from another tab', async () => {
    online = false;
    const a = make(), b = make();
    await a.add(patch('aaaaaaaa')); await b.add(patch('bbbbbbbb'));
    expect(make().items.map(i => i.patch.id)).toEqual(['aaaaaaaa', 'bbbbbbbb']);
  });
});
