import { describe, expect, it } from 'vitest';
import quests from '../../data/game/quests.json';
import zones from '../../data/game/zones.json';
import { isDone, readiness, zoneFit, type Quest, type Zone } from '../src/atlas.ts';
import type { Fact, Sections } from '../src/types.ts';

const f = (value: Fact['value']): Fact => ({ value, observedAt: null, source: 'player', confidence: 'confirmed', updateId: 'x' });
const at = (level: number, extra: Sections = {}): Sections => ({ sheet: { level: f(level) }, ...extra });
const quest = (level: number | null, opensAt: number | null) => ({ id: '153', level, opensAt }) as Quest;
const zone = { minLevel: 16, maxLevel: 25 } as Zone;

describe('atlas', () => {
  it('rates quests for one character', () => {
    expect(readiness(quest(15, 10), at(16))).toBe('good');
    expect(readiness(quest(15, 17), at(16))).toBe('locked');
    expect(readiness(quest(21, 10), at(16))).toBe('too-hard');
    expect(readiness(quest(19, 10), at(16))).toBe('hard');
    expect(readiness(quest(12, 10), at(16))).toBe('easy');
    expect(readiness(quest(10, 5), at(16))).toBe('low-xp');
    expect(readiness(quest(null, 10), at(16))).toBe('open');
    expect(readiness(quest(null, null), at(16))).toBe('unrated');
  });
  it('does not guess when the level is unknown', () => {
    expect(readiness(quest(15, 10), {})).toBe('unknown');
    expect(zoneFit(zone, [at(16), {}])).toBe('unknown');
  });
  it('does not treat a quest-log entry as completed', () => {
    const s = at(16, { quests: { 'log.153': f({ title: 'Red Leather Bandanas' }) } });
    expect(isDone(s, '153')).toBe(false);
    expect(readiness(quest(15, 10), at(16, { quests: { 'done.153': f(true) } }))).toBe('done');
  });
  it('fits a zone to the lower level of a pair', () => {
    expect(zoneFit(zone, [at(16), at(20)])).toBe('fits');
    expect(zoneFit(zone, [at(15), at(20)])).toBe('later');
    expect(zoneFit(zone, [at(25), at(30)])).toBe('outgrown');
  });
});

describe('game data', () => {
  it('has unique IDs, known zones and sensible levels', () => {
    expect(new Set(quests.map(q => q.id)).size).toBe(quests.length);
    for (const q of quests as Quest[]) {
      expect(zones.some(z => z.id === q.zone), q.name).toBe(true);
      expect(q.id).toMatch(/^(\d+|legacy:[a-z0-9-]{1,80})$/);
      for (const n of [q.level, q.opensAt]) expect(n === null || (n >= 1 && n <= 60), q.name).toBe(true);
      expect(q.source).toBeTruthy();
    }
    for (const z of zones) expect(z.minLevel).toBeLessThan(z.maxLevel);
  });
});
