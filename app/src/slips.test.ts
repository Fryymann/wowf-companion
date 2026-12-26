import { describe, expect, it } from 'vitest';
import type { AppliedChange } from '../../shared/src/types.ts';
import { slipReader } from './slips.ts';

const slip = (section: 'sheet' | 'goals', key: string): AppliedChange => ({ section, key, before: null, after: null });
const all = [slip('sheet', 'level'), slip('sheet', 'spell.A/B'), slip('goals', 'note')];
const changed = { sheet: ['level', 'spell.A/B'], goals: ['note'] };

describe('slipReader', () => {
  it('reads a complete update once', async () => {
    let reads = 0;
    const read = slipReader(async () => { reads++; return [...all].reverse(); });
    expect(await read('u', changed)).toEqual({ changes: all, complete: true });
    expect(await read('u', changed)).toEqual({ changes: all, complete: true });
    expect(reads).toBe(1);
  });
  it('says when some are missing, and reads again until it has them all', async () => {
    const answers = [[], all.slice(0, 2), all];
    const read = slipReader(async () => answers.shift()!);
    expect(await read('u', changed)).toEqual({ changes: [], complete: false });
    expect(await read('u', changed)).toEqual({ changes: all.slice(0, 2), complete: false });
    expect(await read('u', changed)).toEqual({ changes: all, complete: true });
  });
});
