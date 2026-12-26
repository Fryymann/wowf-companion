import { describe, expect, it } from 'vitest';
import data from '../../data/game/stats.json';
import kaleb from '../../data/plans/kaleb-mart.json';
import steezi from '../../data/plans/steezi.json';
import { effects, points, STAT_IDS, statsIn, type Stats } from '../src/stats.ts';

const stats = data as unknown as Stats;
const cls = (id: string) => stats.classes.find(c => c.id === id)!;

describe('stat data', () => {
  it('explains every stat once', () => { expect(stats.stats.map(s => s.id)).toEqual([...STAT_IDS]); });
  it('has a number for all 60 levels, and a critical hit never gets cheaper with levels', () => {
    for (const c of stats.classes) for (const list of [c.agilityPerCrit, c.intellectPerCrit]) {
      expect(list.length, c.name).toBe(60);
      list.forEach((n, i) => expect(n > 0 && n >= (list[i - 1] ?? 0), `${c.name} level ${i + 1}`).toBe(true));
    }
  });
  it('suggests only known stats, once for each build, with a reason', () => {
    for (const c of stats.classes) for (const b of c.builds) {
      expect(new Set(b.want.map(w => w.stat)).size, b.name).toBe(b.want.length);
      for (const w of b.want) expect(STAT_IDS.includes(w.stat) && !c.lowValue.includes(w.stat) && !!w.why, `${b.name}: ${w.stat}`).toBe(true);
    }
  });
  it('links its sources and does not name one of our characters', () => {
    for (const s of Object.values(stats.sources)) expect(s.url).toMatch(/^https:\/\//);
    expect(JSON.stringify(data)).not.toMatch(/Kaleb|Steezi|Ciri|Wil Jones|Toki|Philip/);
  });
});

describe('what points do', () => {
  it('depends on the class', () => {
    expect(effects(cls('shaman'), 10, 'strength', 7)).toEqual(['+14 melee attack power, +1 damage per second']);
    expect(effects(cls('mage'), 10, 'strength', 7)).toEqual(['+7 melee attack power, +0.5 damage per second']);
    expect(effects(cls('hunter'), 10, 'agility', 7)[0]).toBe('+14 ranged attack power, +1 damage per second');
    expect(effects(cls('druid'), 20, 'agility', 4)).toContain('+4 attack power in Cat Form');
    expect(effects(cls('shaman'), 10, 'strength', 20)).toContain('+1 damage blocked with a shield');
  });
  it('gives less critical strike at a higher level', () => {
    expect(effects(cls('hunter'), 10, 'agility', 10)).toContain('+1.5% critical strike with weapons');
    expect(effects(cls('hunter'), 60, 'agility', 10)).toContain('+0.2% critical strike with weapons');
  });
  it('uses the health and Spirit numbers from Forever, not Classic', () => {
    expect(effects(cls('mage'), 20, 'stamina', 10)).toEqual(['+150 health']);
    expect(effects(cls('mage'), 20, 'spirit', 10)[0]).toContain('+25 mana every 10 seconds');
  });
  it('shows losses, ignores zero, and never rounds a real change to nothing', () => {
    expect(effects(cls('druid'), 20, 'stamina', -4)).toEqual(['−60 health']);
    expect(effects(cls('druid'), 20, 'agility', -4)).toContain('less dodge');
    expect(effects(cls('druid'), 20, 'stamina', 0)).toEqual([]);
    expect(effects(cls('hunter'), 60, 'agility', 1)).toContain('gain of less than 0.1% critical strike with weapons');
    expect(effects(cls('hunter'), 60, 'agility', -1)).toContain('loss of less than 0.1% critical strike with weapons');
  });
});

describe('reading stats', () => {
  it('finds the stats in a gear suggestion', () => {
    expect(statsIn('69 armor, +5 Stamina and +4 Spirit.')).toEqual([['armor', 69], ['stamina', 5], ['spirit', 4]]);
    expect(statsIn('+7 Arcane spell damage, +4 Stamina')).toEqual([['stamina', 4]]);
    expect(statsIn('Shapeshifting costs 40 less mana.')).toEqual([]);
    for (const p of [kaleb, steezi]) expect(p.gear.filter(g => statsIn(g.why).length).length, p.character).toBeGreaterThan(5);
  });
  it('reads a typed number, and waits for one that is not finished', () => {
    expect(['', '5', '+5', '-5', '−5', '-', '1.5', 'x'].map(points)).toEqual([0, 5, 5, -5, -5, null, null, null]);
  });
});
