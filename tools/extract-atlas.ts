/** One-off: turns zones from the original duo atlas into game data. Do not run it again: zones.json and quests.json have grown since, and it would overwrite them. */
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import { slug } from './slug.ts';

const ZONES = ['Westfall', 'Redridge Mountains', 'Loch Modan'];
/** Quest IDs seen in Ian's own game data on 2026-12-20. Other quests keep a legacy key until confirmed. */
const IDS: Record<string, [string, string]> = {
  'Trial of the Sea Lion': ['272', 'Trial of the Sea Lion'],
  'The Defias Brotherhood': ['65', 'The Defias Brotherhood: Wiley the Black'],
  "The People's Militia": ['13', "The People's Militia, part two"],
  'Red Leather Bandanas': ['153', 'Red Leather Bandanas'],
};
const PERSONAL = /Steezi|Kaleb|\byou|\byour|Codex/i;

const html = readFileSync('atlas/duo-zone-atlas.html', 'utf8');
const source = html.slice(html.indexOf('const Z=[') + 8);
type Raw = { n: string; lo: number; hi: number; why: string; q: [string, number, number, string, string, number?][] };
const all = vm.runInNewContext(source.slice(0, source.indexOf('];\n') + 1), {}, { timeout: 1000 }) as Raw[];
const picked = ZONES.map(n => all.find(z => z.n === n)!);

const checked = { source: 'atlas/duo-zone-atlas.html', checkedAt: null };
writeFileSync('data/game/zones.json', JSON.stringify(picked.map(z => ({ id: slug(z.n), name: z.n, minLevel: z.lo, maxLevel: z.hi, ...checked })), null, 2) + '\n');
writeFileSync('data/game/quests.json', JSON.stringify(picked.flatMap(z => z.q.map(([name, level, opensAt, tag, note, elite]) => {
  const known = IDS[name];
  if (PERSONAL.test(note)) console.error(`dropped personal note: ${name}`);
  return {
    id: known?.[0] ?? `legacy:${slug(name)}`, name: known?.[1] ?? name, zone: slug(z.n), level: level || null, opensAt: opensAt || null,
    ...(tag === 'druid' || tag === 'mage' ? { class: tag === 'druid' ? 'Druid' : 'Mage' } : {}), tag, ...(elite ? { elite: true } : {}),
    ...(PERSONAL.test(note) ? {} : { note }), ...checked,
  };
})), null, 2) + '\n');
