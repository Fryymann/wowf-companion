import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { merge } from '../shared/src/merge.ts';
import { parsePatch } from '../shared/src/validate.ts';
import { browserSaveChanges, importPatch, profileChanges, readProfile } from './legacy.ts';

const profile = (id: string) => readProfile(readFileSync(`companion/characters/${id}/profile.js`, 'utf8'));
const save = () => JSON.parse(readFileSync('fixtures/old-browser-save.json', 'utf8')) as Record<string, unknown>;
const ids = new Map([['Red Leather Bandanas', '153']]);

describe('old profiles', () => {
  it.each(['steezi', 'kaleb-mart', 'wil-jones', 'ciri-beezi'])('%s becomes a valid patch', id => {
    expect(parsePatch(importPatch(id, null, 'n', profileChanges(profile(id), ids))).errors).toEqual([]);
  });
  it('keeps uncertain, empty and unknown apart', () => {
    const { sheet, quests } = merge({}, importPatch('steezi', null, 'n', profileChanges(profile('steezi'), ids))).next;
    expect(sheet!['gear.Hands']!.confidence).toBe('uncertain');
    expect(sheet!['gear.Head']!.value).toBeNull();
    expect(sheet!['gear.Wand']).toBeUndefined();
    expect(quests!['log.153']!.value).toMatchObject({ title: 'Red Leather Bandanas' });
    expect(quests!['done.153']).toBeUndefined();
    expect(quests!['done.legacy:the-killing-fields']!.value).toBe(true);
  });
});

describe('old browser saves', () => {
  it('imports every field it can and names the ones it cannot', () => {
    const { changes, notImported } = browserSaveChanges(save());
    expect(changes).toHaveLength(6);
    expect(changes).toContainEqual({ section: 'sheet', key: 'gear.Hands', value: { name: 'Gardening Gloves', itemId: 6000 } });
    expect(changes).toContainEqual({ section: 'sheet', key: 'gear.Waist', value: null });
    expect(notImported).toEqual([expect.stringMatching(/Ticked crafting/)]);
  });
  it('gives the same patch, and changes nothing, the second time', () => {
    const make = () => importPatch('steezi', '2026-12-21T00:00:00Z', 'n', browserSaveChanges(save()).changes);
    expect(make().id).toBe(make().id);
    expect(merge(merge({}, make()).next, make()).changed).toEqual([]);
  });
  it('refuses the older format', () => expect(() => browserSaveChanges({ level: 5 })).toThrow(/version 2/));
});
