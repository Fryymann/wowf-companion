import { describe, expect, it } from 'vitest';
import quests from '../../data/game/quests.json';
import zones from '../../data/game/zones.json';
import { atLeast, gearReadiness, isDone, levelOf, questsLeft, readiness, zoneFit, type Gear, type Quest, type Zone } from '../src/atlas.ts';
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
  it('keeps places that end at 60 open at the highest level', () => {
    expect(zoneFit({ minLevel: 58, maxLevel: 60 }, [at(60)])).toBe('fits');
    expect(zoneFit({ minLevel: 50, maxLevel: 59 }, [at(60)])).toBe('outgrown');
  });
  it('looks ahead without lowering or guessing a level', () => {
    const s = at(22, { quests: { 'done.153': f(true) } });
    expect(levelOf(atLeast(25, s))).toBe(25);
    expect(isDone(atLeast(25, s), '153')).toBe(true);
    expect(levelOf(s)).toBe(22);
    expect(levelOf(atLeast(20, s))).toBe(22);
    expect(levelOf(atLeast(25, {}))).toBe(null);
  });
  it('counts the quests a group has left, and keeps elites apart', () => {
    const druid = (level: number, extra?: Sections) => ({ class: 'Druid', s: at(level, extra) }), mage = (level: number) => ({ class: 'Mage', s: at(level) });
    const easy = { id: '1', level: 22, opensAt: 20 } as Quest, elite = { ...easy, id: '2', elite: true }, high = { ...easy, id: '3', level: 30 }, forMage = { ...easy, id: '4', class: 'Mage' };
    expect(questsLeft([easy, elite, high], [druid(22), mage(22)])).toEqual({ suits: 1, some: 0, tough: 2 });
    expect(questsLeft([easy], [druid(22, { quests: { 'done.1': f(true) } })])).toEqual({ suits: 0, some: 0, tough: 0 });
    // Done by one, it is counted apart.
    expect(questsLeft([easy], [druid(22, { quests: { 'done.1': f(true) } }), mage(22)])).toEqual({ suits: 0, some: 1, tough: 0 });
    // Open to one and not the other, it does not suit both.
    expect(questsLeft([easy], [druid(22), mage(19)])).toEqual({ suits: 0, some: 0, tough: 0 });
    expect(questsLeft([forMage], [druid(22)])).toEqual({ suits: 0, some: 0, tough: 0 });
  });
  it('says when a piece of gear is within reach', () => {
    const who = (level: number, extra?: Sections) => ({ class: 'Druid', s: at(level, extra) });
    const drop = { classes: ['Druid'], opensAt: 21 } as Gear, reward = { ...drop, opensAt: 20, quest: '1' };
    const q = (level: number, elite = false) => [{ id: '1', level, opensAt: 20, elite } as Quest];
    expect(gearReadiness(drop, [], who(22))).toBe('now');
    expect(gearReadiness(drop, [], who(20))).toBe('later');
    expect(gearReadiness({ ...drop, opensAt: null }, [], who(22))).toBe('unknown');
    expect(gearReadiness({ ...drop, classes: ['Mage'] }, [], who(22))).toBe(null);
    const cave = { minLevel: 24, dungeon: 'Ashenvale' } as Zone;
    expect(gearReadiness(drop, [], who(22), cave)).toBe('later');
    expect(gearReadiness(drop, [], who(24), cave)).toBe('now');
    expect(gearReadiness(reward, q(23), who(22))).toBe('now');
    expect(gearReadiness(reward, q(25), who(22))).toBe('hard');
    expect(gearReadiness(reward, q(23, true), who(22))).toBe('hard');
    expect(gearReadiness(reward, q(30), who(22))).toBe('later');
    // Nothing is known about what the quest needs, so it cannot be called ready.
    expect(gearReadiness(reward, [{ id: '1', level: null, opensAt: null } as Quest], who(29))).toBe('unknown');
    expect(gearReadiness(reward, q(23), who(22, { quests: { 'done.1': f(true) } }))).toBe(null);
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
    expect(new Set(zones.map(z => z.id)).size).toBe(zones.length);
    for (const z of zones as Zone[]) {
      expect(z.minLevel, z.name).toBeLessThan(z.maxLevel);
      expect(z.why && z.getThere && z.sources.length, z.name).toBeTruthy();
      for (const g of z.gear) {
        expect(g.classes.length && g.slot && g.stats && g.from, g.name).toBeTruthy();
        if (g.quest) expect(quests.some(q => q.id === g.quest), g.name).toBe(true);
      }
    }
  });
  it('has somewhere to go at every level from 10 to 35', () => {
    for (let level = 10; level <= 35; level++) {
      const fit = (zones as Zone[]).filter(z => zoneFit(z, [at(level)]) === 'fits');
      expect(fit.filter(z => !z.dungeon).length, `zones at ${level}`).toBeGreaterThan(1);
      if (level >= 13) expect(fit.filter(z => z.dungeon).length, `dungeons at ${level}`).toBeGreaterThan(0);
    }
  });
});
