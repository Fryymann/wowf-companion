import { describe, expect, it } from 'vitest';
import { parsePatch, patchFromText } from '../src/validate.ts';

const NOW = Date.parse('2026-12-22T12:00:00Z');
const good = { schema: 1, id: 'patch-0001', characterId: 'steezi', source: 'screenshot', observedAt: '2026-12-22T10:00:00Z',
  changes: [{ section: 'sheet', key: 'level', value: 16 }] };
const bad = (more: object) => parsePatch({ ...good, ...more }, NOW).errors;
const change = (section: string, key: string, value: unknown, more = {}) => bad({ ...more, changes: [{ section, key, value }] });

describe('parsePatch', () => {
  it('accepts a good patch', () => expect(parsePatch(good, NOW)).toMatchObject({ errors: [], patch: { id: 'patch-0001' } }));
  it('accepts every kind of fact', () => {
    for (const [s, k, v] of [
      ['sheet', 'location', 'Westfall'], ['sheet', 'gear.Main hand', { name: 'Gritroot Staff', itemId: 1, suffix: 'x', note: 'y' }],
      ['sheet', 'gear.Head', null], ['sheet', 'skill.First Aid', [67, 150]], ['sheet', 'talent.Furor', 5], ['sheet', 'spell.Bash', 'Rank 1'],
      ['sheet', 'spell.Growl', ''], ['quests', 'done.153', true], ['quests', 'log.legacy:some-quest', { title: 'Some Quest', objectives: ['1/2 Things'] }],
      ['quests', 'log.13', null], ['goals', 'zone.westfall', true], ['goals', 'recipe.2331', 'wanted'], ['goals', 'session.next', 'Train Swipe'], ['goals', 'note', 'hi'],
    ] as const) expect(change(s, k, v), `${s}/${k}`).toEqual([]);
  });
  it('refuses unknown fields, sections, keys and wrong value types', () => {
    expect(bad({ owner: 'me' })).not.toEqual([]);
    expect(change('plan', 'x', 1)).not.toEqual([]);
    expect(change('sheet', 'gear.Tail', null)).not.toEqual([]);
    expect(change('sheet', 'level', '16')).not.toEqual([]);
    expect(change('sheet', 'level', 61)).not.toEqual([]);
    expect(change('sheet', 'skill.Cooking', [80, 75])).not.toEqual([]);
    expect(change('quests', 'done.bandanas', true)).not.toEqual([]);
    expect(change('sheet', 'gear.Back', { name: 'Cloak', owner: 'x' })).not.toEqual([]);
    expect(change('sheet', '__proto__', 1)).not.toEqual([]);
  });
  it('refuses a future or malformed time', () => {
    expect(bad({ observedAt: '2026-12-23T10:00:00Z' })).not.toEqual([]);
    expect(bad({ observedAt: 'yesterday' })).not.toEqual([]);
  });
  it('requires the time to be stated, even when it is unknown', () => {
    expect(bad({ observedAt: undefined })).not.toEqual([]);
    expect(bad({ observedAt: null })).toEqual([]);
  });
  it('refuses the same fact twice, or no changes', () => {
    expect(bad({ changes: [good.changes[0], good.changes[0]] })).not.toEqual([]);
    expect(bad({ changes: [] })).not.toEqual([]);
  });
  it('only lets a player un-complete a quest', () => {
    expect(change('quests', 'done.153', false, { source: 'player' })).toEqual([]);
    expect(change('quests', 'done.153', false, { source: 'addon' })).not.toEqual([]);
  });
  it('does not accept app-only fields from pasted text', () => {
    expect(bad({ changes: [{ section: 'sheet', key: 'level', restore: null }] })).not.toEqual([]);
  });
});

describe('patchFromText', () => {
  it('finds the patch inside a chat reply', () => {
    const text = 'Here you go!\n```json\n' + JSON.stringify(good) + '\n```\nPaste that in.';
    expect(patchFromText(text, NOW).patch?.id).toBe('patch-0001');
  });
  it('accepts plain JSON and explains junk', () => {
    expect(patchFromText(JSON.stringify(good), NOW).errors).toEqual([]);
    expect(patchFromText('hello', NOW).errors[0]).toMatch(/No patch found/);
  });
});
