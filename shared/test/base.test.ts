import { describe, expect, it } from 'vitest';
import atlas from '../../data/game/zones.json';
import data from '../../data/game/bases.json';
import guideData from '../../data/game/zone-guide.json';
import type { Quest, Zone } from '../src/atlas.ts';
import { around, BASE_KEY, baseOf, classQuests, storyFit, trainersNear, questTime, upcoming, type Bases } from '../src/base.ts';
import type { Fact, Json, Sections } from '../src/types.ts';
import { checkPatch } from '../src/validate.ts';
import { fillZones, type ZoneGuide } from '../src/zone-guide.ts';

const bases = data as unknown as Bases, places = atlas as Zone[], guide = fillZones(guideData as unknown as ZoneGuide, places);
const f = (value: Json): Fact => ({ value, observedAt: null, source: 'player', confidence: 'confirmed', updateId: 'x' });
const at = (level: number): Sections => ({ sheet: { level: f(level) } });

describe('base data', () => {
  it('has every zone the Alliance can stay in, and only zones the guide knows', () => {
    expect(Object.keys(bases.zones).sort()).toEqual(guide.filter(z => z.side !== 'Horde').map(z => z.id).sort());
    for (const z of [...Object.values(bases.zones).flatMap(b => b.near), ...Object.values(bases.trainers).flat().map(t => t.zone), ...bases.classQuests.flatMap(q => q.zones)]) expect(guide.some(g => g.id === z), z).toBe(true);
  });
  it('says where to bind and fly from in every zone, one way or the other', () => {
    for (const [id, b] of Object.entries(bases.zones)) {
      expect(!!b.inn !== !!b.noInn, id).toBe(true);
      expect(!!b.flight !== !!b.noFlight, id).toBe(true);
    }
  });
  it('lists neighbours both ways', () => {
    for (const [id, b] of Object.entries(bases.zones)) for (const n of b.near) if (bases.zones[n]) expect(bases.zones[n].near, `${n} and ${id}`).toContain(id);
  });
  it('gives class quests keys that can be saved, each once per race', () => {
    for (const q of bases.classQuests) {
      const { errors } = checkPatch({ schema: 1, id: 'test-patch', characterId: 'steezi', source: 'player', observedAt: null, changes: [{ section: 'quests', key: `done.${q.id}`, value: true }] });
      expect(errors, q.name).toEqual([]);
    }
    expect(new Set(bases.classQuests.map(q => q.id)).size).toBe(bases.classQuests.length);
  });
});

describe('base', () => {
  it('is saved as a session goal, and null means no base', () => {
    const save = (value: Json) => checkPatch({ schema: 1, id: 'test-patch', characterId: 'steezi', source: 'player', observedAt: null, changes: [{ section: 'goals', key: BASE_KEY, value }] }).errors;
    expect(save('duskwood')).toEqual([]); expect(save(null)).toEqual([]);
    expect(baseOf({ goals: { [BASE_KEY]: f('duskwood') } })).toBe('duskwood');
    expect(baseOf({ goals: { [BASE_KEY]: f(null) } })).toBe(null);
    expect(baseOf({})).toBe(null);
  });
  it('fits a story to a level', () => {
    expect([14, 15, 21, 22].map(l => storyFit({ level: '17–17' }, l))).toEqual(['later', 'now', 'now', 'past']);
    expect(storyFit({ level: '24–35' }, 22)).toBe('now');
    expect(storyFit({ level: '10' }, 10)).toBe('now');
    expect(storyFit({}, 10)).toBe('unknown');
    expect(storyFit({ level: '10' }, null)).toBe('unknown');
  });
  it('puts a quest first as soon as one of the group can go for it', () => {
    const q = { id: '1', level: 25, opensAt: 20 } as Quest, who = (level: number, done = false) => ({ class: 'Mage', s: { ...at(level), ...(done && { quests: { 'done.1': f(true) } }) } });
    expect(questTime(q, [who(22), who(20)])).toBe('now');
    expect(questTime(q, [who(20), who(19)])).toBe('later');
    expect(questTime(q, [who(22, true), who(20)])).toBe('later');
    expect(questTime(q, [who(22, true), who(30)])).toBe('past');
  });
  it('picks class quests by race', () => {
    const names = (race: string) => classQuests(bases, { class: 'Mage', race }).filter(q => q.level === 10).map(q => q.name);
    expect(names('Human')).toEqual(['Mirror Lake']);
    expect(names('Gnome')).toEqual(['Mage-tastic Gizmonitor']);
  });
  it('finds trainers next door, and falls back to the cities', () => {
    expect(trainersNear(bases, 'Mage', 'duskwood')).toMatchObject({ near: true, list: [{ town: 'Stormwind' }, { town: 'Goldshire' }] });
    const far = trainersNear(bases, 'Druid', 'wetlands');
    expect(far.near).toBe(false);
    expect(far.list.map(t => t.town)).toEqual(['Stormwind', 'Darnassus']);
  });
  it('covers the zone, its dungeons and the ones next door', () => {
    const ids = around('duskwood', bases.zones['duskwood']!, guide, places).map(z => z.id);
    expect(ids[0]).toBe('duskwood');
    expect(ids).toEqual(expect.arrayContaining(['westfall', 'the-deadmines', 'the-stockade', 'redridge-mountains']));
    expect(ids).not.toContain('ashenvale');
  });
  it('lists what each later level brings, and keeps dungeon gear until the dungeon opens', () => {
    const cave = { id: 'c', name: 'Cave', dungeon: 'X', minLevel: 24, maxLevel: 30, gear: [{ name: 'Hat', classes: ['Mage'], slot: 'Head', opensAt: 23 }, { name: 'Boots', classes: ['Druid'], slot: 'Feet', opensAt: 25 }] } as unknown as Zone;
    const who = { class: 'Mage', race: 'Human', s: at(22) };
    const list = upcoming(who, 26, bases, undefined, [cave]);
    expect(list.map(l => l.level)).toEqual([24, 26]);
    expect(list[0]).toMatchObject({ gear: [{ g: { name: 'Hat' }, where: 'Cave' }], places: [{ name: 'Cave', dungeon: true }] });
    expect(list[1]!.quests.map(q => q.name)).toEqual(['Astral Knot Garment']);
    expect(upcoming({ ...who, s: {} }, 26, bases, undefined, [cave])).toEqual([]);
    expect(upcoming({ ...who, s: at(60) }, 65, bases, undefined, [cave])).toEqual([]);
  });
});
