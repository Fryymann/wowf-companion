import { describe, expect, it } from 'vitest';
import alchemyData from '../../data/game/alchemy.json';
import tailoringData from '../../data/game/tailoring.json';
import ciri from '../../data/plans/ciri-beezi.json';
import kaleb from '../../data/plans/kaleb-mart.json';
import steezi from '../../data/plans/steezi.json';
import wil from '../../data/plans/wil-jones.json';
import type { Plan } from '../src/guides.ts';
import { merge } from '../src/merge.ts';
import { chaseList, difficulty, marked, nextSteps, professionSkill, shopping, type Profession } from '../src/professions.ts';
import { parsePatch } from '../src/validate.ts';

const alchemy = alchemyData as unknown as Profession, tailoring = tailoringData as unknown as Profession;
const plans = [ciri, kaleb, steezi, wil] as unknown as Plan[];
const none = new Set<number>();
const named = (p: Profession, name: string) => p.recipes.find(r => r.name === name)!;

describe.each([alchemy, tailoring].map(p => [p.name, p] as const))('%s data', (_, p) => {
  const ids = new Set(p.recipes.map(r => r.id));
  it('has unique recipes with sensible skills, a way to learn each, and a place to get every ingredient', () => {
    expect(ids.size).toBe(p.recipes.length); expect(new Set(p.recipes.map(r => r.name)).size).toBe(p.recipes.length);
    for (const r of p.recipes) {
      expect(r.skill >= 1 && r.skill <= r.yellow && r.yellow <= r.grey, r.name).toBe(true);
      expect(r.makes >= 1 && r.level >= 1 && r.level <= 60 && !!r.effect && !!r.learn.text && r.ingredients.length > 0, r.name).toBe(true);
      for (const [n, name] of r.ingredients) expect(n > 0 && !!p.ingredients[name]?.get, `${r.name}: ${name}`).toBe(true);
    }
  });
  it('has stages with no gaps from 0 to 300, naming only recipes that can give points there', () => {
    p.stages.forEach((s, i) => {
      expect(s.from).toBe(i ? p.stages[i - 1]!.to : 0);
      for (const id of s.make) {
        const r = p.recipes.find(x => x.id === id);
        expect(r && r.skill < s.to && r.grey > s.from, `${id} at ${s.from}`).toBe(true);
      }
    });
    expect(p.stages.at(-1)!.to).toBe(300);
  });
  it('has something to make at every skill, and never one that is out of reach or worth no points', () => {
    for (let rank = 0; rank < 300; rank++) {
      const make = nextSteps(p, [rank, 300], none, 60).find(s => s.make)?.make;
      expect(make, String(rank)).toBeDefined();
      expect(['orange', 'yellow', 'green'], `${make!.recipe.name} at ${rank}`).toContain(difficulty(make!.recipe, Math.max(rank, 1)));
      expect(make!.until > rank && make!.until <= make!.recipe.grey, `${make!.recipe.name} at ${rank}`).toBe(true);
      // With nothing learned yet, everything up to here can come from a trainer.
      if (rank < 215) expect(['start', 'trainer'], `${make!.recipe.name} at ${rank}`).toContain(make!.recipe.learn.how);
    }
  });
  it('sells only recipes it describes, and says what to check', () => {
    for (const s of p.sell) expect(ids.has(s.recipe) && !!s.why && !!s.check, String(s.recipe)).toBe(true);
    for (const s of Object.values(p.sources)) expect(s.url).toMatch(/^https:/);
  });
  it('does not name one of our characters', () => expect(JSON.stringify(p)).not.toMatch(/Kaleb|Steezi|Ciri|Wil Jones/));
});

it('plans name only recipes from their profession, each with a reason', () => {
  for (const plan of plans) for (const x of plan.professions ?? []) {
    const p = [alchemy, tailoring].find(y => y.id === x.id)!;
    for (const c of [...x.chase, ...x.use]) expect(p.recipes.some(r => r.id === c.recipe) && !!c.why, `${plan.character} ${c.recipe}`).toBe(true);
  }
});
it('a plan’s screenshot facts are a valid update for that character, and saving them leaves nothing to offer', () => {
  const p = (steezi as unknown as Plan).snapshot!;
  expect(parsePatch(p).errors).toEqual([]); expect(p.characterId).toBe('steezi');
  const m = merge({}, p);
  expect(m.applied).toHaveLength(p.changes.length);
  expect(merge(m.next, p).applied).toEqual([]);
});

describe('difficulty', () => {
  it('matches the arrows in game at Alchemy 112', () => {
    const at = (name: string) => difficulty(named(alchemy, name), 112);
    for (const n of ['Elixir of Wisdom', 'Swim Speed Potion', 'Draught of Water Breathing']) expect(at(n), n).toBe('orange');
    expect(at('Elixir of Minor Fortitude')).toBe('green');
    for (const n of ['Minor Mana Potion', 'Mana Well', 'Elixir of Minor Defense']) expect(at(n), n).toBe('grey');
    expect(at('Lesser Mana Potion')).toBe('locked');
  });
});

describe('next steps', () => {
  it('give an exact count and a shopping list while every craft gives a point', () => {
    const [step] = nextSteps(alchemy, [112, 150], new Set([3171]), 21);
    expect(step!.make).toMatchObject({ recipe: { name: 'Elixir of Wisdom' }, until: 120, crafts: 8, sure: true, known: true });
    expect(shopping(alchemy, step!.make!.recipe, 8)).toEqual([[8, 'Mageroyal'], [16, 'Briarthorn'], [8, 'Empty Vial']]);
  });
  it('put a new rank first, keep crafting below the limit, and stop at it', () => {
    const at = (rank: number, cap: number, level: number | null) => nextSteps(alchemy, [rank, cap], none, level).map(s => (s.rank ? `${s.blocked ? 'later ' : ''}${s.rank.name}` : s.make!.until));
    expect(at(130, 150, 21)).toEqual(['Expert', 140]);
    expect(at(150, 150, 21)).toEqual(['Expert']);
    expect(at(150, 150, 18)).toEqual(['later Expert']);
    expect(at(145, 150, 21)).toEqual(['Expert', 150]);
    expect(at(150, 150, null)).toEqual(['Expert']);
    expect(at(300, 300, 60)).toEqual([]);
  });
  it('prefer a bought recipe only once the player knows it', () => {
    const at = (learned: number[]) => nextSteps(tailoring, [260, 300], new Set(learned), 60)[0]!.make!.recipe.id;
    expect(at([18444])).toBe(18444);
  });
});

it('shopping turns bolts back into cloth, and rounds up recipes that make two', () => {
  expect(shopping(tailoring, named(tailoring, 'Small Silk Pack'), 2)).toEqual([[24, 'Silk Cloth'], [4, 'Heavy Leather'], [6, 'Fine Thread']]);
  const r = { ...named(alchemy, 'Fire Oil'), ingredients: [[3, 'Fire Oil']] as [number, string][] };
  expect(shopping(alchemy, r, 1)).toEqual([[4, 'Firefin Snapper'], [2, 'Empty Vial']]);
});

it('the chase list puts wanted recipes first and drops learned ones', () => {
  const plan = { id: 'alchemy', chase: [{ recipe: 3173, why: 'a' }, { recipe: 6617, why: 'b' }], use: [] };
  expect(chaseList(alchemy, plan, new Set([2335, 6617]), new Set([3173])).map(c => [c.recipe.id, c.why])).toEqual([[6617, 'b'], [2335, null]]);
});

it('reads marks and keeps an unknown skill unknown', () => {
  const fact = (value: string | null) => ({ value, observedAt: null, source: 'player' as const, confidence: 'confirmed' as const, updateId: 'x' });
  const goals = { 'recipe.3171': fact('learned'), 'recipe.6617': fact('wanted'), 'recipe.2335': fact(null) };
  expect([...marked(goals, 'learned')]).toEqual([3171]); expect([...marked(goals, 'wanted')]).toEqual([6617]);
  expect(professionSkill({}, 'Tailoring')).toBeNull();
});
