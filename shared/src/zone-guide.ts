import type { Zone } from './atlas.ts';
import { matches, type Link } from './guides.ts';

/** The first quest of a story. `at` is where its giver stands on the zone's map, or on the map of `where` when that is given. `level` is missing when no site gives one. */
export interface Start { name: string; who: string; at?: string; where?: string; level?: string; leads?: string; note?: string; url?: string }
/** Levels are missing when the atlas has this dungeon, so they are kept in one place. */
export interface Dungeon { name: string; minLevel?: number; maxLevel?: number; raid?: boolean }
/** One zone as written. `minLevel`, `maxLevel`, `getThere` and `watch` are missing when the atlas has them. */
export interface GuideZone {
  id: string; name: string; land: string; side: 'Alliance' | 'Horde' | 'Contested' | 'Shared'; isNew?: boolean; minLevel?: number; maxLevel?: number; getThere?: string; watch?: string;
  about: string; base?: string; see: string[]; dungeons: Dungeon[]; starts: Start[];
  /** What nobody has confirmed. */
  unsure?: string; links: Link[];
}
export interface ZoneGuide { checkedAt: string; sources: Link[]; zones: GuideZone[] }
type Levels = 'minLevel' | 'maxLevel';
export type FullZone = Omit<GuideZone, Levels | 'getThere' | 'dungeons'> & Pick<Zone, Levels | 'getThere'> & { dungeons: (Dungeon & Pick<Zone, Levels>)[]; inAtlas: boolean };

/** Fills in what the atlas already knows, so a zone has the same levels on both pages. */
export function fillZones(guide: ZoneGuide, atlas: Zone[]): FullZone[] {
  const levels = (what: string, own: { minLevel?: number; maxLevel?: number }, known?: Zone) => {
    const from = known ?? own;
    if (from.minLevel === undefined || from.maxLevel === undefined) throw new Error(`${what} has no levels, here or in the atlas.`);
    return { minLevel: from.minLevel, maxLevel: from.maxLevel };
  };
  return guide.zones.map(z => {
    const known = atlas.find(a => a.id === z.id), getThere = known?.getThere ?? z.getThere;
    if (!getThere) throw new Error(`${z.name} does not say how to get there.`);
    return { ...z, ...levels(z.name, z, known), getThere, watch: known?.watch ?? z.watch, inAtlas: !!known,
      dungeons: z.dungeons.map(d => ({ ...d, ...levels(d.name, d, atlas.find(a => a.dungeon && a.name === d.name)) })) };
  });
}

/** Whether a zone suits one level. At the highest level there is nothing left to outgrow, so its last zones still fit. */
export const suits = (z: Pick<Zone, Levels>, level: number) => level >= z.minLevel && (level < z.maxLevel || z.maxLevel === 60);

export const findZones = (zones: FullZone[], query: string) => zones.filter(z => matches(query, z.name, z.about, z.base ?? null, ...z.see, ...z.dungeons.map(d => d.name), ...z.starts.flatMap(s => [s.name, s.who, s.leads ?? null])));
