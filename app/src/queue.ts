import type { Merge } from '../../shared/src/merge.ts';
import type { Patch } from '../../shared/src/types.ts';

export interface SaveResult { status: 'saved' | 'duplicate' | 'nothing' | 'review' }
export type ItemStatus = 'pending' | 'failed' | 'review';
export interface QueueItem { patch: Patch; status: ItemStatus; error?: string }

interface Options {
  uid: string;
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  online: () => boolean;
  send: (patch: Patch, preview?: Merge) => Promise<SaveResult>;
  changed: () => void;
  timeoutMs?: number;
}

const TRY_LATER = new Set(['unavailable', 'deadline-exceeded', 'aborted', 'cancelled', 'timeout']);

/**
 * Every change is written to this browser before it is sent, so closing the tab cannot lose it.
 * Sending again is always safe, because a patch ID can only be saved once.
 */
export class SaveQueue {
  private o: Options;
  private key: string;
  private running: Promise<unknown> = Promise.resolve();
  constructor(o: Options) { this.o = o; this.key = `wowf-queue-${o.uid}`; }

  /** Read fresh each time, because another tab may have changed it. */
  get items(): QueueItem[] {
    try { return JSON.parse(this.o.storage.getItem(this.key) ?? '[]') as QueueItem[]; } catch { return []; }
  }
  private write(items: QueueItem[]) { this.o.storage.setItem(this.key, JSON.stringify(items)); this.o.changed(); }
  private set(id: string, next: Partial<QueueItem> | null) {
    this.write(this.items.flatMap(i => (i.patch.id !== id ? [i] : next ? [{ ...i, ...next }] : [])));
  }

  async add(patch: Patch, preview?: Merge): Promise<SaveResult['status'] | ItemStatus> {
    this.write([...this.items.filter(i => i.patch.id !== patch.id), { patch, status: 'pending' }]);
    return this.inTurn(() => this.send(patch.id, preview));
  }
  flush(): Promise<void> {
    return this.inTurn(async () => {
      for (const i of this.items) if (i.status === 'pending' && (await this.send(i.patch.id)) === 'pending') break;
    });
  }
  retry(id: string) { this.set(id, { status: 'pending' }); return this.inTurn(() => this.send(id)); }
  discard(id: string) { this.set(id, null); }

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const next = this.running.then(work, work);
    this.running = next.catch(() => {});
    return next;
  }
  private async send(id: string, preview?: Merge): Promise<SaveResult['status'] | ItemStatus> {
    const item = this.items.find(i => i.patch.id === id);
    if (!item) return 'duplicate';
    if (!this.o.online()) return 'pending';
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, no) => {
        timer = setTimeout(() => no(Object.assign(new Error('No answer yet'), { code: 'timeout' })), this.o.timeoutMs ?? 10_000);
      });
      const { status } = await Promise.race([this.o.send(item.patch, preview), timeout]);
      this.set(id, status === 'review' ? { status: 'review' } : null);
      return status;
    } catch (e) {
      const { code = '', message = String(e) } = e as { code?: string; message?: string };
      const status = TRY_LATER.has(code) ? 'pending' : 'failed';
      this.set(id, { status, error: message });
      return status;
    } finally { clearTimeout(timer); }
  }
}
