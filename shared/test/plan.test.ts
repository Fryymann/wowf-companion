import { describe, expect, it } from 'vitest';
import anywhereData from '../../data/game/gear-anywhere.json';
import buildData from '../../data/game/builds.json';
import zoneData from '../../data/game/zones.json';
import kaleb from '../../data/plans/kaleb-mart.json';
import steezi from '../../data/plans/steezi.json';
import ciri from '../../data/plans/ciri-beezi.json';
import wil from '../../data/plans/wil-jones.json';
import type { Gear, Zone } from '../src/atlas.ts';
import type { Builds } from '../src/builds.ts';
import type { Plan } from '../src/guides.ts';
import { bySlot, directionId, pieces, planKey, planned, planPart, slug, targets } from '../src/plan.ts';
import type { Fact, Json } from '../src/types.ts';
import { checkPatch } from '../src/validate.ts';

const zones = zoneData as Zone[], anywhere = anywhereData as Gear[], builds = buildData as unknown as Builds;
const f = (value: Json): Fact => ({ value, observedAt: null, source: 'player', confidence: 'confirmed', updateId: 'x' });
const errors = (key: string, value: Json) => checkPatch({ schema: 1, id: 'test-patch', characterId: 'steezi', source: 'player', observedAt: null, changes: [{ section: 'goals', key, value }] }).errors;
const picks = (p: unknown) => (p as Plan).gear.flatMap(g => [g, ...(g.second ? [{ ...g.second, slot: g.slot }] : [])]);

describe('what a plan can hold', () => {
  it('has a key that can be saved for every piece, talent and direction, and no two share one', () => {
    const atlas = [...zones.flatMap(z => z.gear), ...anywhere].map(g => g.name);
    expect(new Set(atlas.map(slug)).size).toBe(new Set(atlas).size);
    const keys = [...[...atlas, ...[kaleb, steezi, ciri, wil].flatMap(picks).map(p => p.name)].map(n => planKey('gear', slug(n))),
      ...builds.classes.flatMap(c => [...c.directions.map(d => planKey('build', directionId(c.id, d.id))), ...c.trees.flatMap(t => t.talents.map(x => planKey('talent', slug(x.name))))])];
    for (const key of keys) { expect(errors(key, 'wanted'), key).toEqual([]); expect(planPart(key), key).not.toBeNull(); }
    for (const c of builds.classes) { const names = c.trees.flatMap(t => t.talents.map(x => slug(x.name))); expect(new Set(names).size, c.name).toBe(names.length); }
    expect(errors(keys[0]!, null)).toEqual([]);
  });
  it('names a real place wherever a suggestion has one', () => {
    for (const p of [kaleb, steezi, ciri, wil].flatMap(picks)) if (p.zone) expect(zones.some(z => z.id === p.zone), p.name).toBe(true);
  });
});

describe('a plan', () => {
  it('starts empty, and holds only what was picked', () => {
    expect(targets({})).toEqual(new Set());
    const s = { goals: { 'session.base': f('westfall'), 'session.plan-gear-hat': f('wanted'), 'session.plan-gear-boots': f(null), 'session.plan-gear-ring': f('got'), 'session.plan-talent-furor': f('wanted'), 'session.plan-gear-odd': f('maybe') } };
    expect([...planned(s, 'gear')]).toEqual([['hat', 'wanted'], ['ring', 'got']]);
    expect([...planned(s, 'talent')]).toEqual([['furor', 'wanted']]);
    expect(targets(s)).toEqual(new Set(['hat']));
  });
  it('stops chasing a piece once it is worn', () => {
    const goals = { 'session.plan-gear-smites-mighty-hammer': f('wanted') };
    expect(targets({ goals, sheet: { 'gear.Main hand': f({ name: "Smite's Mighty Hammer" }) } }).size).toBe(0);
    expect(targets({ goals, sheet: { 'gear.Main hand': f(null) } }).size).toBe(1);
  });
  it('lists each piece once, with the place it comes from', () => {
    const all = pieces('Druid', zones, anywhere, picks(steezi));
    expect(new Set(all.map(x => x.id)).size).toBe(all.length);
    expect(all.find(x => x.g.name === 'Smite’s Mighty Hammer')!.place!.id).toBe('the-deadmines');
    // Not in the atlas, so the place comes from the suggestion itself.
    expect(all.find(x => x.g.name === 'Bear Bracers')!.place!.id).toBe('redridge-mountains');
    // The atlas lists this one only for a Mage, but it still drops in the same place.
    const ring = { itemId: 1156, name: 'Lavishly Jeweled Ring', level: 17, why: 'x', source: 'x', slot: 'Ring 2', links: [] };
    expect(pieces('Druid', zones, anywhere, [ring]).find(x => x.g.name === ring.name)!.place?.id).toBe('the-deadmines');
    expect(all.find(x => x.g.name === 'Dark Leather Shoulders')!.place).toBeUndefined();
    expect(all.some(x => x.g.name === 'Emberstone Staff')).toBe(false);
    const slots = bySlot(all).map(([s]) => s);
    expect(slots.slice(0, 3)).toEqual(['Weapon', 'Head', 'Neck']);
    expect(slots.filter(s => /ring|mace|staff/i.test(s))).toEqual(['Ring']);
    expect(pieces('Shaman', zones, anywhere, [])).toEqual([]);
  });
});
