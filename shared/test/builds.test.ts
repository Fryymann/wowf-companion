import { describe, expect, it } from 'vitest';
import data from '../../data/game/builds.json';
import steeziKaleb from '../../data/plans/duo-steezi-kaleb.json';
import tokiPhilip from '../../data/plans/duo-toki-philip.json';
import { findTalent, opensAt, talentPoints, type Builds, type Duo } from '../src/builds.ts';

const builds = data as unknown as Builds, duos = [steeziKaleb, tokiPhilip] as unknown as Duo[];
const cls = (id: string) => builds.classes.find(c => c.id === id)!;

describe('talent rules', () => {
  it('counts one point from level 10', () => { expect([9, 10, 20, 60].map(talentPoints)).toEqual([0, 1, 11, 51]); });
  it('opens a row after 5 points in each row before it', () => {
    expect([1, 2, 4, 7].map(row => opensAt({ row }))).toEqual([10, 15, 25, 40]);
    // The point spent at that level is the one that takes the talent.
    for (let row = 1; row <= 7; row++) expect(talentPoints(opensAt({ row }))).toBe((row - 1) * 5 + 1);
  });
});

describe('class guides', () => {
  it.each(builds.classes)('$name: every tree has 7 rows, enough points to reach each one, and something at the end', c => {
    const names = c.trees.flatMap(t => t.talents.map(x => x.name));
    expect(new Set(names).size).toBe(names.length);
    for (const t of c.trees) {
      expect(t.talents.filter(x => x.row === 7).length, t.name).toBeGreaterThan(0);
      for (let row = 2; row <= 7; row++) expect(t.talents.filter(x => x.row < row).reduce((n, x) => n + x.ranks, 0), `${t.name} row ${row}`).toBeGreaterThanOrEqual((row - 1) * 5);
      for (const x of t.talents) {
        expect(x.row >= 1 && x.row <= 7 && x.ranks >= 1 && x.ranks <= 5 && !!x.text, x.name).toBe(true);
        if (x.needs) expect(t.talents.find(y => y.name === x.needs)?.row, `${x.name} needs ${x.needs}`).toBeLessThanOrEqual(x.row);
      }
    }
  });
  it.each(builds.classes)('$name: directions name real talents from their own tree, with gains and costs', c => {
    for (const d of c.directions) {
      expect(d.good.length > 0 && d.cost.length > 0, d.name).toBe(true);
      for (const k of d.key) expect(findTalent(c, k)?.tree.id, `${d.name}: ${k}`).toBe(d.tree);
    }
    for (const q of c.questions) expect(c.directions.map(d => d.name)).toContain(q.look);
    for (const k of c.keepOpen) expect(opensAt(findTalent(c, k.talent)!.talent), k.talent).toBeLessThanOrEqual(15);
    expect(c.learn.map(x => x.level)).toEqual([...c.learn.map(x => x.level)].sort((a, b) => a - b));
  });
  it('fits any player, so it does not name one of our characters', () => { expect(JSON.stringify(data)).not.toMatch(/Kaleb|Steezi|Ciri|Wil Jones|Toki|Philip/); });
});

describe('duo guides', () => {
  it.each(duos)('$name: uses directions and talents that exist', d => {
    for (const p of d.pairs) {
      p.picks.forEach((id, i) => expect(cls(d.classes[i]!).directions.map(x => x.id), p.name).toContain(id));
      expect(p.good.length > 0 && p.cost.length > 0, p.name).toBe(true);
    }
    for (const t of d.talents) {
      expect(d.names).toContain(t.who);
      expect(findTalent(cls(d.classes[d.names.indexOf(t.who)]!), t.name), t.name).toBeDefined();
    }
    expect(d.levels.map(x => x.level)).toEqual([...d.levels.map(x => x.level)].sort((a, b) => a - b));
  });
  it('links every source', () => { for (const s of [...duos.flatMap(d => d.sources), ...builds.classes.flatMap(c => c.sources)]) expect(s.url).toMatch(/^https:\/\//); });
});
