import { describe, expect, it } from 'vitest';
import atlas from '../../data/game/zones.json';
import data from '../../data/game/zone-guide.json';
import type { Zone } from '../src/atlas.ts';
import { fillZones, findZones, suits, type ZoneGuide } from '../src/zone-guide.ts';

const guide = data as unknown as ZoneGuide, zones = fillZones(guide, atlas as Zone[]);

describe('zone guide', () => {
  it('has every outdoor zone of the atlas, with the same levels', () => {
    for (const a of (atlas as Zone[]).filter(x => !x.dungeon)) expect(zones.find(z => z.id === a.id), a.name).toMatchObject({ minLevel: a.minLevel, maxLevel: a.maxLevel, getThere: a.getThere });
  });
  it('does not keep a second copy of what the atlas knows', () => {
    const known = new Set((atlas as Zone[]).flatMap(a => (a.dungeon ? a.name : a.id)));
    const twice = guide.zones.flatMap(z => [...(known.has(z.id) && (z.minLevel ?? z.getThere ?? z.watch) ? [z.name] : []), ...z.dungeons.filter(d => known.has(d.name) && d.minLevel).map(d => d.name)]);
    expect(twice).toEqual([]);
  });
  it('has something for every level from 1 to 60', () => {
    for (let level = 1; level <= 60; level++) expect(zones.filter(z => z.side !== 'Horde' && suits(z, level)).length, `level ${level}`).toBeGreaterThan(0);
  });
  it('starts every zone where characters begin at level 1', () => {
    const homes = zones.filter(z => z.getThere.includes('start here'));
    expect(homes.map(z => z.minLevel)).toEqual(Array(7).fill(1));
  });
  it('names each zone once, with sane levels, links and map positions', () => {
    expect(new Set(zones.map(z => z.id)).size).toBe(zones.length);
    for (const z of zones) {
      expect(z.minLevel, z.name).toBeLessThanOrEqual(z.maxLevel);
      expect(z.links.length, z.name).toBeGreaterThan(0);
      expect(z.starts.length || z.unsure, z.name).toBeTruthy();
      for (const s of z.starts) if (s.at) expect(s.at, s.name).toMatch(/^\d{1,2}(\.\d)?, \d{1,2}(\.\d)?$/);
      for (const l of [...z.links, ...z.starts.flatMap(s => (s.url ? [{ url: s.url }] : []))]) expect(l.url).toMatch(/^https:\/\/[^\s’]+$/);
    }
  });
  it('fits a zone by level, and keeps the last zones at 60', () => {
    expect([9, 10, 19, 20].map(l => suits({ minLevel: 10, maxLevel: 20 }, l))).toEqual([false, true, true, false]);
    expect(suits({ minLevel: 55, maxLevel: 60 }, 60)).toBe(true);
  });
  it('finds a zone by its dungeon, quest or quest giver', () => {
    const names = (q: string) => findZones(zones, q).map(z => z.name);
    expect(names('uldaman')).toContain('Badlands');
    expect(names('chromie')).toEqual(['Western Plaguelands']);
    expect(names("shen'dralas")).toContain('Shen’dralas');
  });
  it('says which zone is missing its levels', () => {
    expect(() => fillZones({ ...guide, zones: [{ ...guide.zones[0]!, id: 'x', name: 'Nowhere', minLevel: undefined }] }, [])).toThrow('Nowhere has no levels');
  });
});
