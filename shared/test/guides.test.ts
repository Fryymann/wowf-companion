import { describe, expect, it } from 'vitest';
import cookingData from '../../data/game/cooking.json';
import macroData from '../../data/game/macros.json';
import ciri from '../../data/plans/ciri-beezi.json';
import kaleb from '../../data/plans/kaleb-mart.json';
import philip from '../../data/plans/philip-fore.json';
import steezi from '../../data/plans/steezi.json';
import toki from '../../data/plans/toki-ironlung.json';
import wil from '../../data/plans/wil-jones.json';
import { cookingSkill, cookingStep, cookingSteps, fillMacro, macroSize, MACRO_LIMIT, matches, type Cooking, type Macros, type Plan } from '../src/guides.ts';
import { GEAR_SLOTS } from '../src/validate.ts';

const cooking = cookingData as unknown as Cooking, macros = macroData as unknown as Macros;
const plans = [ciri, kaleb, philip, steezi, toki, wil] as unknown as Plan[];
const foods = new Set(cooking.foods.map(f => f.id));
const unique = (list: unknown[]) => expect(new Set(list).size).toBe(list.length);

describe('cooking data', () => {
  it('has unique foods with sensible skills, and says where each comes from', () => {
    unique([...foods].concat()); expect(foods.size).toBe(cooking.foods.length); unique(cooking.foods.map(f => f.recipe));
    for (const f of cooking.foods) {
      expect(f.skill < f.yellow && f.yellow < f.grey, f.name).toBe(true);
      expect(f.level >= 1 && f.level <= 60 && !!f.learn && !!f.where && f.ingredients.length > 0, f.name).toBe(true);
      expect(!f.keep || !!f.buff, `${f.name} is worth keeping only for a buff`).toBe(true);
    }
  });
  it('has stages with no gaps, naming only foods that can be cooked and still give points', () => {
    cooking.stages.forEach((s, i) => {
      expect(s.from).toBe(i ? cooking.stages[i - 1]!.to : 0);
      for (const id of [...s.meat, ...s.fish]) {
        const f = cooking.foods.find(x => x.id === id);
        expect(f && f.skill < s.to && f.grey > s.from, `${id} at ${s.from}`).toBe(true);
      }
    });
  });
  it('always has something to cook, at every skill', () => {
    for (let rank = 1; rank < cooking.stages.at(-1)!.to; rank++) expect(cookingStep(cooking, [rank, 300]), String(rank)).toMatch(/cook (the fish )?[A-Z]/);
  });
});

describe('macro data', () => {
  it('fits the game: 255 bytes, plain characters, every line a command', () => {
    unique(macros.macros.map(m => m.id));
    for (const m of [...macros.macros, { ...macros.form, name: 'form' }]) {
      expect(macroSize(m.code), m.name).toBeLessThanOrEqual(MACRO_LIMIT);
      expect(m.code, m.name).toMatch(/^[\x20-\x7e\n]+$/);
      for (const line of m.code.split('\n')) expect(line, m.name).toMatch(/^[#/][a-z]/);
    }
  });
  it('says how sure we are, with a link for everything confirmed by a source', () => {
    for (const m of macros.macros) {
      expect(['source', 'tested', 'unverified']).toContain(m.status);
      expect(m.sources.length > 0 && m.sources.every(s => macros.sources[s]?.url.startsWith('https://')), m.name).toBe(true);
    }
    for (const g of [...macros.commands, ...macros.conditions]) for (const t of g.entries) expect(['source', 'tested', 'unverified'], t.syntax).toContain(t.status);
    for (const id of macros.tryFirst) expect(macros.macros.some(m => m.id === id), id).toBe(true);
  });
  it('has a box for every stand-in name, and no box that does nothing', () => {
    for (const m of macros.macros) {
      for (const b of m.blanks ?? []) expect(m.code, `${m.name}: ${b}`).toContain(b);
      expect(fillMacro(m, Object.fromEntries((m.blanks ?? []).map(b => [b, 'x']))), m.name).not.toContain('Your ');
    }
  });
  it('puts in the names typed so far, the way the game spells them', () => {
    const swap = macros.macros.find(m => m.id === 'gear-two-hander-shield')!;
    expect(fillMacro(swap, {})).toBe(swap.code);
    expect(fillMacro(swap, { 'Your One-Hander': ' Carpenter’s Mallet ', 'Your Shield': '[Worn Large Shield]', 'Your Two-Hander': '  ' }))
      .toBe("#showtooltip\n/equip [nomod:shift] Your Two-Hander\n/equipslot [mod:shift] 16 Carpenter's Mallet\n/equipslot [mod:shift] 17 Worn Large Shield");
    expect(fillMacro(swap, { 'Your Shield': 'Cost $& $1' })).toContain('17 Cost $& $1');
  });
});

it('shared guides do not name one of our characters', () => {
  for (const data of [cookingData, macroData]) expect(JSON.stringify(data)).not.toMatch(/Kaleb|Steezi|Ciri|Wil Jones|Toki|Philip/);
});

describe('plans', () => {
  it.each(plans.map(p => [p.character, p] as const))('%s has a reason, a source and a real slot for every pick', (_, p) => {
    unique(p.gear.map(g => g.slot));
    for (const g of p.gear) {
      expect(GEAR_SLOTS, g.name).toContain(g.slot);
      for (const pick of [g, ...(g.second ? [g.second] : [])]) {
        expect(!!pick.why && !!pick.source && pick.links.length > 0 && (pick.itemId === undefined || Number.isInteger(pick.itemId)), pick.name).toBe(true);
        expect(pick.level === null || (pick.level >= 1 && pick.level <= 60), pick.name).toBe(true);
      }
    }
    for (const id of p.cooking.foods) expect(foods.has(id), String(id)).toBe(true);
    for (const k of p.keep) for (const s of k.slots) expect(GEAR_SLOTS).toContain(s);
    // There are no shaman macros yet. The page shows every macro to a class it does not know.
    if (p.macroClass !== 'shaman') expect(macros.macros.some(m => m.class === p.macroClass)).toBe(true);
  });
});

describe('what to cook next', () => {
  it('follows the skill', () => {
    expect(cookingStep(cooking, [62, 75])).toContain('Journeyman');
    expect(cookingStep(cooking, [130, 150])).toContain('Expert Cookbook');
    expect(cookingStep(cooking, [76, 150])).toBe('At 76, cook Crab Cake, or the fish Longjaw Mud Snapper or Rainbow Fin Albacore until 100.');
    expect(cookingStep(cooking, [182, 225])).toBe('At 182, cook Roast Raptor, or the fish Mithril Headed Trout until 200.');
    expect(cookingStep(cooking, [225, 300])).toContain('past 225');
  });
  it('starts a player with no points at the trainer', () => {
    for (const cap of [0, 75]) expect(cookingStep(cooking, [0, cap])).toBe('Learn Cooking from any trainer first. Then cook Charred Wolf Meat, Roasted Boar Meat or Herb Baked Egg until 50.');
  });
  it('does not treat an unknown skill as zero', () => {
    expect(cookingSkill({})).toBeNull();
    expect(cookingStep(cooking, null)).toContain('not recorded');
  });
  it('drops the plan’s own steps once the skill has moved on', () => {
    const p = steezi as unknown as Plan;
    expect(cookingSteps(cooking, p, p.cooking.writtenFor)).toEqual(p.cooking.next);
    expect(cookingSteps(cooking, p, [104, 150])).toEqual([cookingStep(cooking, [104, 150])]);
  });
});

it('search ignores case and the kind of apostrophe, and needs every word', () => {
  expect(matches("hunter's MARK", 'Hunter’s Mark')).toBe(true);
  expect(matches('mark bear', 'Hunter’s Mark')).toBe(false);
  expect(matches('', 'anything')).toBe(true);
});
