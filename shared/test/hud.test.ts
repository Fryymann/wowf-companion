import { expect, test } from 'vitest';
import alchemy from '../../data/game/alchemy.json';
import cooking from '../../data/game/cooking.json';
import enchanting from '../../data/game/enchanting.json';
import engineering from '../../data/game/engineering.json';
import finds from '../../data/game/finds.json';
import leatherworking from '../../data/game/leatherworking.json';
import tailoring from '../../data/game/tailoring.json';
import zones from '../../data/game/zone-guide.json';
import kaleb from '../../data/plans/kaleb-mart.json';
import steezi from '../../data/plans/steezi.json';
import type { Cooking, Plan } from '../src/guides.ts';
import { findsIn, makesFor, placesIn, type Finds } from '../src/hud.ts';
import type { Profession } from '../src/professions.ts';
import type { Facts, Json, Sections } from '../src/types.ts';

const FINDS: Finds = finds, COOKING = cooking as unknown as Cooking, ALL = [alchemy, enchanting, engineering, leatherworking, tailoring] as unknown as Profession[];
const STEEZI = steezi as unknown as Plan, KALEB = kaleb as unknown as Plan;
const facts = (o: Record<string, Json>): Facts => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value, observedAt: null, source: 'player', confidence: 'confirmed', updateId: 'x' }]));
const who = (sheet: Record<string, Json>, goals: Record<string, Json> = {}): Sections => ({ sheet: facts(sheet), goals: facts(goals) });
const wetlands = { id: 'wetlands', minLevel: 20, maxLevel: 30 };
const druid = who({ level: 23, 'skill.Alchemy': [157, 225], 'skill.Herbalism': [135, 150], 'skill.Cooking': [145, 150] }, { 'recipe.3177': 'learned', 'recipe.1245246': 'learned', 'recipe.1250791': 'wanted' });

test('lists what a zone has for the recipes a character knows, wants or is close to', () => {
  const list = findsIn(wetlands, druid, STEEZI, ALL, COOKING, FINDS), get = (n: string) => list.find(f => f.name === n);
  expect(get('Wild Steelbloom')).toMatchObject({ where: 'On cliffs', uses: expect.arrayContaining([expect.objectContaining({ name: 'Elixir of Lesser Defense', status: 'known' })]) });
  expect(get('Kingsblood')!.uses).toContainEqual({ name: 'Lesser Arcane Elixir', status: 'wanted', pick: true });
  expect(get('Tender Crocolisk Meat')!.uses[0]!.name).toContain('Crocolisk Gumbo');
  expect(get('Goldthorn')).toBeUndefined();
  expect(get('Empty Vial')).toBeUndefined();
});
test('Cooking skill alone never makes a food known, and food comes after recipes that are known or wanted', () => {
  const list = findsIn(wetlands, druid, STEEZI, ALL, COOKING, FINDS), foods = COOKING.foods.map(f => f.name);
  const uses = list.flatMap(f => f.uses).filter(u => foods.some(n => u.name === n || u.name.startsWith(`${n} (`)));
  expect(uses.find(u => u.name.startsWith('Curiously Tasty Omelet'))).toMatchObject({ status: 'skill' });
  expect(uses.every(u => u.status === 'skill')).toBe(true);
  const ready = list.filter(f => !f.need), food = ready.findIndex(f => f.uses[0]!.status === 'skill');
  expect(food).toBeGreaterThan(0);
  expect(ready.slice(food).every(f => f.uses.every(u => u.status === 'skill'))).toBe(true);
});
test('what a character cannot gather yet comes last, and says what it takes', () => {
  const last = findsIn(wetlands, druid, STEEZI, ALL, COOKING, FINDS).at(-1)!;
  expect(last).toMatchObject({ name: 'Liferoot', skill: 'Herbalism', need: 150, have: 135 });
});
test('nothing is listed for a gathering skill the character does not have', () => {
  const names = findsIn(wetlands, who({ 'skill.Cooking': [135, 150] }), KALEB, ALL, COOKING, FINDS).map(f => f.name);
  expect(names).toContain('Wool Cloth');
  expect(names).not.toContain('Silver Bar');
  expect(names).not.toContain('Medium Leather');
});
test('no recorded or planned profession means nothing to look for', () => {
  expect(findsIn(wetlands, {}, undefined, ALL, COOKING, FINDS)).toEqual([]);
});
test('drops by level need a few shared levels, and leather needs Skinning', () => {
  expect(placesIn({ id: 'x', minLevel: 1, maxLevel: 12 }, {}, FINDS)).toEqual({ 'Linen Cloth': 'Humanoids, 5–25' });
  expect(placesIn({ id: 'x', minLevel: 1, maxLevel: 12 }, who({ 'skill.Skinning': [1, 75] }), FINDS)).toHaveProperty('Light Leather');
});
test('makes for the other player: known first, then by skill, and an unknown skill stays unknown', () => {
  const list = makesFor('Kaleb', druid, STEEZI, ALL);
  expect(list[0]).toMatchObject({ status: 'known', recipe: { name: 'Minor Arcane Elixir' } });
  expect(list.find(x => x.recipe.name === 'Mana Potion')).toMatchObject({ status: 'later' });
  expect(list.map(x => x.recipe.name)).not.toContain('Elixir of Ogre Strength');
  expect(makesFor('Steezi', {}, KALEB, ALL).every(x => x.status === 'unknown')).toBe(true);
});
test('every place and thing in the list is one the app knows', () => {
  const ids = new Set(zones.zones.map(z => z.id));
  const names = new Set([...ALL.flatMap(p => Object.keys(p.ingredients)), ...COOKING.foods.flatMap(f => f.ingredients.map(i => i[1]))]);
  for (const [id, here] of Object.entries(FINDS.zones)) { expect(ids).toContain(id); for (const n of Object.keys(here)) expect(names).toContain(n); }
  for (const l of FINDS.levels) expect(names).toContain(l.name);
  for (const [id, list] of Object.entries(FINDS.classic)) for (const n of list) expect(FINDS.zones[id]).toHaveProperty([n]);
});
