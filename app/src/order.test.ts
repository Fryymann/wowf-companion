import { expect, it } from 'vitest';
import type { Fact, Json } from '../../shared/src/types.ts';
import { byName, byQuestLevel } from './order.ts';

const row = (name: string, value: Json = null) => [name, { value, observedAt: null, source: 'player', confidence: 'confirmed', updateId: 'update-1' } as Fact] as const;
const names = (rows: (readonly [string, Fact])[]) => rows.map(([n]) => n);

it('lists skills by name, whatever order the database returns', () => {
  const sorted = ['Alchemy', 'Cooking', 'First Aid', 'Staves'];
  for (const order of [['Staves', 'Cooking', 'Alchemy', 'First Aid'], ['First Aid', 'Alchemy', 'Staves', 'Cooking']]) {
    expect(names(order.map(n => row(n)).sort(byName))).toEqual(sorted);
  }
});

it('lists quests by level, then title, then key, with unknown levels last', () => {
  const rows = [
    row('5', { title: 'No level' }), row('4', { title: 'Dry Times', level: 15 }), row('legacy:b', { title: 'Same', level: 12 }),
    row('legacy:a', { title: 'Same', level: 12 }), row('1', { title: 'Murloc Gills', level: 9 }), row('3', { title: 'Another', level: 15 }),
  ];
  const sorted = ['1', 'legacy:a', 'legacy:b', '3', '4', '5'];
  expect(names([...rows].sort(byQuestLevel))).toEqual(sorted);
  expect(names([...rows].reverse().sort(byQuestLevel))).toEqual(sorted);
});
