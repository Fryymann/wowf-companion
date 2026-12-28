import { describe, expect, it } from 'vitest';
import alchemy from '../../data/game/alchemy.json';
import baseData from '../../data/game/bases.json';
import data from '../../data/game/cities.json';
import quests from '../../data/game/quests.json';
import { doneChanges, readiness, savedId, type Quest } from '../src/atlas.ts';
import type { Bases } from '../src/base.ts';
import { cityClassQuests, cityQuests, cityTodo, type Cities } from '../src/cities.ts';
import type { Profession } from '../src/professions.ts';
import type { Fact, Json, Sections } from '../src/types.ts';
import { checkPatch } from '../src/validate.ts';

const cities = data as unknown as Cities, bases = baseData as unknown as Bases, atlas = quests as Quest[], crafts = [alchemy] as unknown as Profession[];
const f = (value: Json): Fact => ({ value, observedAt: null, source: 'player', confidence: 'confirmed', updateId: 'x' });
const at = (level: number, skills: Record<string, [number, number]> = {}): Sections => ({ sheet: { level: f(level), ...Object.fromEntries(Object.entries(skills).map(([k, v]) => [`skill.${k}`, f(v)])) } });
const city = (id: string) => cities.cities.find(c => c.id === id)!;
const todo = (id: string, who: { class: string; race: string; s: Sections }) => cityTodo(city(id), who, cities, bases, crafts).map(t => t.what);
const druid = (s: Sections) => ({ class: 'Druid', race: 'Night Elf', s }), mage = (s: Sections) => ({ class: 'Mage', race: 'Human', s });

describe('capital cities', () => {
  it('has a name, sane levels, a map position and a key that can be saved for every quest', () => {
    for (const c of cities.cities) for (const q of cityQuests(c, atlas)) {
      if (q.level !== null && q.opensAt !== null) expect(q.opensAt, q.name).toBeLessThanOrEqual(q.level);
      expect(checkPatch({ schema: 1, id: 'test-patch', characterId: 'steezi', source: 'player', observedAt: null, changes: [{ section: 'quests', key: `done.${q.id}`, value: true }] }).errors, q.name).toEqual([]);
    }
    for (const q of cities.cities.flatMap(c => c.quests)) if (q.at) expect(q.at, q.id).toMatch(/^\d{1,2}(\.\d)?, \d{1,2}(\.\d)?$/);
    expect(() => cityQuests({ ...city('stormwind'), quests: [{ id: '1', who: 'Nobody' }] }, atlas)).toThrow('1 has no name');
  });
  it('writes each quest once, and leaves levels to the atlas when it has them', () => {
    const all = cities.cities.flatMap(c => c.quests), names = new Set(atlas.map(q => q.name.toLowerCase().replaceAll('’', "'")));
    expect(new Set(all.map(q => q.id)).size).toBe(all.length);
    expect(all.filter(q => q.name && names.has(q.name.toLowerCase().replaceAll('’', "'"))).map(q => q.name)).toEqual([]);
  });
  it('offers the next rank only when it can be learned in that city', () => {
    const steezi = druid(at(23, { Alchemy: [157, 225], Herbalism: [135, 150], 'First Aid': [94, 150] }));
    expect(todo('stormwind', steezi)).toContain('Learn Expert Herbalism');
    expect(todo('stormwind', steezi).join()).not.toMatch(/Alchemy|First Aid/);
    expect(todo('stormwind', druid(at(23, { Herbalism: [110, 150] }))).join()).not.toContain('Herbalism');
    expect(todo('darnassus', steezi)).toContain('Check for new Alchemy recipes');
    expect(todo('darnassus', druid(at(20, { Alchemy: [125, 150] })))).toContain('Learn Expert Alchemy');
    expect(todo('darnassus', druid(at(19, { Alchemy: [125, 150] })))).toContain('Check for new Alchemy recipes');
    // First Aid trainers stop at 150. After that it takes a book from Arathi.
    expect(todo('stormwind', druid(at(23, { 'First Aid': [130, 150] }))).join()).not.toContain('First Aid');
  });
  it('lists weapons for the class, without the ones already known', () => {
    expect(todo('ironforge', druid(at(23, { 'Two-Handed Maces': [93, 115] })))).toContain('Learn a weapon: Fist Weapons, One-Handed Maces');
    const toki = { class: 'Shaman', race: 'Dwarf', s: at(10, { Axes: [1, 50], Maces: [1, 50], 'Two-Handed Axes': [1, 50] }) };
    expect(todo('ironforge', toki)).toContain('Learn a weapon: Fist Weapons, Two-Handed Maces');
    expect(todo('ironforge', druid(at(23, { Maces: [1, 115], 'Two-Handed Maces': [93, 115] })))).toContain('Learn a weapon: Fist Weapons');
    expect(todo('stormwind', mage(at(20, { Swords: [1, 100], Staves: [1, 100] })))).toContain('Learn a weapon: Daggers');
    expect(todo('stormwind', druid(at(19))).join()).not.toContain('Polearms');
    expect(todo('stormwind', druid(at(20))).join()).toContain('Polearms');
  });
  it('finds a quest an import saved under its title', () => {
    const q = cityQuests(city('stormwind'), atlas).find(x => x.name === 'Humble Beginnings')!, old = 'legacy:humble-beginnings';
    const s = (quests: Record<string, Json>): Sections => ({ ...at(19), quests: Object.fromEntries(Object.entries(quests).map(([k, v]) => [k, f(v)])) });
    expect(savedId(q, at(19))).toBe('399');
    expect(savedId(q, s({ [`log.${old}`]: { title: q.name } }))).toBe(old);
    expect(readiness(q, s({ [`done.${old}`]: true }))).toBe('done');
    expect(readiness(q, s({ 'done.399': true, [`log.${old}`]: { title: q.name } }))).toBe('done');
    expect(readiness(q, s({ 'done.399': false, [`done.${old}`]: true }))).toBe('done');
  });
  it('clears a quest done under both keys with one untick', () => {
    const q = cityQuests(city('stormwind'), atlas).find(x => x.name === 'Humble Beginnings')!, old = 'done.legacy:humble-beginnings';
    const s = (...done: string[]): Sections => ({ ...at(14), quests: Object.fromEntries(done.map(k => [k, f(true)])) });
    const after = (before: Sections, done: boolean): Sections => ({ ...before, quests: { ...before.quests, ...Object.fromEntries(doneChanges(q, before, done).map(c => [c.key, f(done)])) } });
    for (const before of [s('done.399', old), s('done.399'), s(old)]) expect(readiness(q, after(before, false)), Object.keys(before.quests!).join()).toBe('good');
    expect(doneChanges(q, s('done.399', old), false).map(c => c.key)).toEqual(['done.399', old]);
    expect(doneChanges(q, s(), true)).toEqual([{ section: 'quests', key: 'done.399', value: true }]);
    expect(readiness(q, after(after(s('done.399', old), false), true))).toBe('done');
  });
  it('adds teleports for mages and riding at 40 for the race', () => {
    expect(todo('stormwind', mage(at(21)))).toContain('Learn Teleport: Stormwind');
    expect(todo('darnassus', mage(at(21))).join()).not.toContain('Teleport');
    expect(todo('stormwind', mage(at(40)))).toEqual(expect.arrayContaining(['Learn Teleport: Stormwind and Portal: Stormwind', 'Learn to ride']));
    expect(todo('darnassus', mage(at(40)))).not.toContain('Learn to ride');
    expect(todo('ironforge', druid(at(23))).join()).not.toContain('spells');
  });
  it('lists class quests that start there, until they are ticked', () => {
    const names = (s: Sections) => cityClassQuests(city('stormwind'), mage(s), bases).map(q => q.name);
    expect(names(at(21))).toEqual(['Research Access', 'Mirror Lake', 'Manaweave Robe']);
    expect(names({ ...at(21), quests: { 'done.legacy:mirror-lake': f(true) } })).toEqual(['Research Access', 'Manaweave Robe']);
  });
});
