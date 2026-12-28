import { describe, expect, it } from 'vitest';
import alchemy from '../../data/game/alchemy.json';
import cooking from '../../data/game/cooking.json';
import engineering from '../../data/game/engineering.json';
import finds from '../../data/game/finds.json';
import data from '../../data/game/fishing.json';
import zoneGuide from '../../data/game/zone-guide.json';
import { bite, catchesAt, fishIn, fishingStep, lureFor, opensAt, spotsWith, usesOf, type Fishing } from '../src/fishing.ts';
import type { Cooking } from '../src/guides.ts';
import { findsIn, type Finds } from '../src/hud.ts';
import type { Profession } from '../src/professions.ts';
import type { Facts, Json, Sections } from '../src/types.ts';

const F = data as unknown as Fishing, COOKING = cooking as unknown as Cooking, ALL = [alchemy, engineering] as unknown as Profession[];
const zone = (id: string) => F.zones.find(z => z.id === id)!, wetlands = { id: 'wetlands', minLevel: 20, maxLevel: 30 };
const sheet = (o: Record<string, Json>): Sections => ({ sheet: Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value, observedAt: null, source: 'player', confidence: 'confirmed', updateId: 'x' }])) as Facts });

describe('fishing data', () => {
  it('covers every zone once, or says that it does not', () => {
    const ids = F.zones.map(z => z.id), all = zoneGuide.zones.map(z => z.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids.filter(i => all.includes(i)), ...F.missing].sort()).toEqual([...all].sort());
    for (const z of F.zones.filter(x => !all.includes(x.id))) expect(z.name && z.side, z.id).toBeTruthy();
  });
  it('names only fish, waters and pools it knows, and uses all of them', () => {
    const seen = new Set<string>();
    for (const z of F.zones) {
      expect(z.catch === undefined ? !!z.unsure : z.catch < z.sure!, z.id).toBe(true);
      for (const s of z.spots) {
        expect(!!s.water !== !!s.catches, s.name).toBe(true);
        const list = catchesAt(F, s);
        expect(list.reduce((n, c) => n + (c[1] ?? 0), 0), `${z.id}, ${s.name}`).toBeLessThanOrEqual(100);
        for (const [fish] of list) { expect(F.fish, fish).toHaveProperty([fish]); seen.add(fish); }
      }
      for (const p of z.pools ?? []) { const pool = F.pools.find(x => x.name === p); expect(pool, p).toBeDefined(); seen.add(pool!.gives); }
    }
    expect(Object.keys(F.fish).filter(f => !seen.has(f))).toEqual([]);
  });
  it('does not repeat a use that another guide has', () => {
    for (const f of Object.keys(F.fish)) { const names = usesOf(F, f, COOKING, ALL).map(u => u.name); expect(new Set(names).size, f).toBe(names.length); }
    expect(usesOf(F, 'Oily Blackmouth', COOKING, ALL)).toContainEqual({ name: 'Blackmouth Oil', profession: 'Alchemy', skill: 80 });
  });
});

describe('fishing at a skill', () => {
  it('counts the best easy lure', () => {
    expect([1, 49, 50, 100, 300].map(r => lureFor(F, r)!.name)).toEqual(['Shiny Bauble', 'Shiny Bauble', 'Nightcrawlers', 'Bright Baubles', 'Bright Baubles']);
    expect([1, 55, 130, 205, 330].map(n => opensAt(F, n))).toEqual([1, 30, 80, 130, 255]);
  });
  it('shows the skill of the spot a fish bites at, not the zone’s', () => {
    expect(spotsWith(F, zone('azshara'), 'Darkclaw Lobster').catch).toBe(330);
    expect(spotsWith(F, zone('azshara'), 'Raw Winter Squid').catch).toBe(205);
    expect(spotsWith(F, zone('stranglethorn-vale'), 'Raw Glossy Mightfish').catch).toBe(205);
    expect(spotsWith(F, zone('riverglades'), 'Oily Blackmouth').catch).toBeUndefined();
  });
  it('works for a saved skill of 0', () => {
    expect(lureFor(F, 0)!.name).toBe('Shiny Bauble');
    expect(fishingStep(F, [0, 75], 5)).toMatchObject({ reach: 25, sure: true, water: { sure: 25 } });
    expect(bite(F, 0, zone('wetlands'))).toBe('later');
  });
  it('says how a zone goes, and nothing when the skill or the zone is unknown', () => {
    expect([20, 30, 100].map(r => bite(F, r, zone('wetlands')))).toEqual(['later', 'some', 'sure']);
    expect(bite(F, null, zone('wetlands'))).toBeNull();
    expect(bite(F, 100, zone('riverglades'))).toBeNull();
  });
  it('gives a next step at every skill', () => {
    expect(fishingStep(F, [20, 75], 24)).toMatchObject({ reach: 45, sure: true, water: { sure: 25 }, next: { catch: 55, at: 30 } });
    expect(fishingStep(F, [75, 75], 24)).toMatchObject({ full: true, rank: { name: 'Journeyman' }, blocked: false });
    expect(fishingStep(F, [130, 150], 15)).toMatchObject({ rank: { name: 'Expert' }, blocked: true });
    for (const r of F.ranks) for (let n = Math.max(1, r.cap - 75); n <= r.cap; n++) expect(fishingStep(F, [n, r.cap], 60).water, String(n)).toBeDefined();
  });
});

describe('fish in the list of things to look for', () => {
  const list = (skills: Record<string, Json>) => findsIn(wetlands, sheet(skills), undefined, ALL, COOKING, finds as Finds, F);
  it('shows a fish that a food needs, and the Fishing it still takes', () => {
    expect(list({ 'skill.Cooking': [145, 150], 'skill.Fishing': [20, 75] }).find(x => x.name === 'Raw Bristle Whisker Catfish')).toMatchObject({ skill: 'Fishing', need: 30, have: 20 });
    expect(list({ 'skill.Cooking': [145, 150], 'skill.Fishing': [60, 75] }).find(x => x.name === 'Raw Bristle Whisker Catfish')!.need).toBeUndefined();
  });
  it('shows no fish to someone without Fishing, and leaves herbs to Herbalism', () => {
    expect(list({ 'skill.Cooking': [145, 150] }).some(x => x.where.startsWith('Fishing'))).toBe(false);
    expect(fishIn(F, wetlands)).not.toHaveProperty('Stranglekelp');
  });
});
