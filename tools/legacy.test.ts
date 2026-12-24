import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { merge } from '../shared/src/merge.ts';
import { parsePatch } from '../shared/src/validate.ts';
import quests from '../data/game/quests.json' with { type: 'json' };
import steps from '../data/game/quest-steps.json' with { type: 'json' };
import { browserSaveChanges, importPatch, profileChanges, questFinder, readProfile, type OldProfile } from './legacy.ts';

const profile = (id: string) => readProfile(readFileSync(`companion/characters/${id}/profile.js`, 'utf8'));
const save = () => JSON.parse(readFileSync('fixtures/old-browser-save.json', 'utf8')) as Record<string, unknown>;
const find = questFinder(quests, steps);

describe('old profiles', () => {
  it.each(['steezi', 'kaleb-mart', 'wil-jones', 'ciri-beezi'])('%s becomes a valid patch', id => {
    expect(parsePatch(importPatch(id, null, 'n', profileChanges(profile(id), find).changes)).errors).toEqual([]);
  });
  it('keeps uncertain, empty and unknown apart', () => {
    const { sheet, quests } = merge({}, importPatch('steezi', null, 'n', profileChanges(profile('steezi'), find).changes)).next;
    expect(sheet!['gear.Hands']!.confidence).toBe('uncertain');
    expect(sheet!['gear.Head']!.value).toBeNull();
    expect(sheet!['gear.Wand']).toBeUndefined();
    expect(quests!['log.153']!.value).toMatchObject({ title: 'Red Leather Bandanas' });
    expect(quests!['done.153']).toBeUndefined();
    expect(quests!['done.legacy:the-killing-fields']!.value).toBe(true);
  });
});

describe('quest IDs from old profiles', () => {
  const log = (...questLog: { name: string; level: number; objectives: string[] }[]) =>
    profileChanges({ ...profile('steezi'), questLog: { Westfall: questLog }, completedQuests: [] }, find);
  const keys = (r: ReturnType<typeof log>) => r.changes.filter(c => c.section === 'quests').map(c => c.key);
  const militia = (...objectives: string[]) => ({ name: "The People's Militia", level: 14, objectives });

  it('uses the step, so the log and the catalog agree', () => {
    const { changes, toCheck } = profileChanges(profile('steezi'), find);
    const found = changes.map(c => c.key);
    expect(found).toEqual(expect.arrayContaining(['log.13', 'log.65', 'log.153', 'log.272']));
    expect(toCheck.join()).not.toMatch(/Militia|Defias Brotherhood/);
  });
  it('does not give another step of the same chain that ID', () => {
    const r = log(militia('0/15 Defias Trapper slain', '0/15 Defias Smuggler slain'));
    expect(keys(r)[0]).toMatch(/^log\.legacy:the-peoples-militia-/);
    expect(r.toCheck).toEqual([expect.stringMatching(/The People's Militia/)]);
  });
  it('keeps two unknown steps with one name apart, whatever their progress', () => {
    const a = { name: 'Odd Jobs', level: 10, objectives: ['0/5 Nails'] }, b = { ...a, objectives: ['0/5 Boards'] };
    const both = keys(log(a, b));
    expect(new Set(both).size).toBe(2);
    expect(keys(log({ ...a, objectives: ['4/5 Nails'] }, b))).toEqual(both);
  });
  it('reports a finished quest whose step is not recorded', () => {
    const p: OldProfile = { ...profile('steezi'), questLog: {}, completedQuests: ["The People's Militia"] };
    const r = profileChanges(p, find);
    expect(keys(r as ReturnType<typeof log>)).toEqual(['done.legacy:the-peoples-militia']);
    expect(r.toCheck).toHaveLength(1);
  });
  it.each(["The People's Militia", 'Red Leather Bandanas', 'Odd Jobs'])('imports %s once and reports it when it was completed twice', name => {
    const r = profileChanges({ ...profile('steezi'), questLog: {}, completedQuests: [name, name] }, find);
    expect(parsePatch(importPatch('steezi', null, 'n', r.changes)).errors).toEqual([]);
    expect(r.changes.filter(c => c.key.startsWith('done.'))).toHaveLength(1);
    expect(r.toCheck).toEqual([expect.stringMatching(/completed 2 times/)]);
  });
  it('imports log entries it cannot tell apart once, and reports them', () => {
    const same = { name: 'Odd Jobs', level: 10, objectives: [] };
    const r = log(same, same);
    expect(keys(r)).toHaveLength(1);
    expect(r.toCheck).not.toEqual([]);
  });
});

describe('old browser saves', () => {
  it('imports every field it can and names the ones it cannot', () => {
    const { changes, notImported } = browserSaveChanges(save());
    expect(changes).toHaveLength(8);
    expect(changes).toContainEqual({ section: 'goals', key: 'route.farm-loop', value: true });
    expect(changes).toContainEqual({ section: 'goals', key: 'route.defias-outdoors', value: true });
    expect(changes).toContainEqual({ section: 'sheet', key: 'gear.Hands', value: { name: 'Gardening Gloves', itemId: 6000 } });
    expect(changes).toContainEqual({ section: 'sheet', key: 'gear.Waist', value: null });
    expect(notImported).toEqual([expect.stringMatching(/Ticked crafting/)]);
  });
  it('gives the same patch, and changes nothing, the second time', () => {
    const make = () => importPatch('steezi', '2026-12-21T00:00:00Z', 'n', browserSaveChanges(save()).changes);
    expect(make().id).toBe(make().id);
    expect(merge(merge({}, make()).next, make()).changed).toEqual([]);
  });
  it('says nothing about route stages that are not ticked, and names odd ones', () => {
    expect(browserSaveChanges({ version: 2, soloSteps: [] })).toEqual({ changes: [], notImported: [] });
    const odd = browserSaveChanges({ version: 2, soloSteps: ['redridge', 'redridge', 7, 'Not An Id'] });
    expect(odd.changes).toEqual([{ section: 'goals', key: 'route.redridge', value: true }]);
    expect(odd.notImported).toEqual([expect.stringMatching(/route/i)]);
  });
  it('reads recipe and material edits saved one by one, where null means removed', () => {
    const { changes, notImported } = browserSaveChanges({ version: 2, recipeEdits: { 2331: 'learned', 2332: null }, checkedEdits: { 0: true, 2: false } });
    expect(changes).toEqual([
      { section: 'goals', key: 'recipe.2331', value: 'learned' },
      { section: 'goals', key: 'recipe.2332', value: null },
    ]);
    expect(notImported).toEqual([expect.stringContaining('Ticked crafting materials')]);
  });

  it('refuses the older format', () => expect(() => browserSaveChanges({ level: 5 })).toThrow(/version 2/));
});
