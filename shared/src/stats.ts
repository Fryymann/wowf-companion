import type { Link } from './guides.ts';

export const STAT_IDS = ['strength', 'agility', 'stamina', 'intellect', 'spirit', 'attackPower', 'spellDamage', 'healing', 'armor', 'critRating', 'hitRating'] as const;
export type StatId = (typeof STAT_IDS)[number];
export interface ClassStats {
  id: string; name: string;
  /** Points for 1% critical strike, one number for each level from 1 to 60. */
  agilityPerCrit: number[]; intellectPerCrit: number[];
  attackPerStrength: number; attackPerAgility: number; catAttackPerAgility: number; rangedPerAgility: number;
  /** True when Strength also raises what a shield blocks. */
  block: boolean;
  /** At level 60. Nobody has published it for lower levels. */
  agilityPerDodge: number;
  /** Stats that no build of this class has much use for. */
  lowValue: StatId[];
  /** `want` is best first. */
  builds: { name: string; want: { stat: StatId; why: string }[]; skip: string }[]; notes: string[];
}
export interface Stats {
  checkedAt: string; sources: Record<string, Link>; stats: { id: StatId; name: string; what: string }[]; classes: ClassStats[];
  sheet: { title: string; text: string }[]; buffs: { name: string; adds: string; lasts: string }[]; tips: string[]; unknown: string[];
}

const HEALTH_PER_STAMINA = 15, MANA_PER_INTELLECT = 15, ARMOR_PER_AGILITY = 2, ATTACK_PER_DPS = 14, STRENGTH_PER_BLOCK = 20, RATING_PER_CRIT = 14, RATING_PER_HIT = 10;
/** Mana each second from one Spirit while not casting. It halves above 50 Spirit. */
const MANA_PER_SPIRIT = 0.25;

const signed = (n: number, digits = 0) => {
  const size = Math.abs(n).toFixed(digits), shown = digits ? size.replace(/\.?0+$/, '') : size;
  return Number(shown) === 0 ? `${n < 0 ? 'loss' : 'gain'} of less than 0.1` : `${n < 0 ? '−' : '+'}${shown}`;
};
const damage = (attack: number) => `${signed(attack / ATTACK_PER_DPS, 1)} damage per second`;

/** What some points of one stat do for one class at one level. Negative points show what is lost. */
export function effects(c: ClassStats, level: number, stat: StatId, points: number): string[] {
  if (!points) return [];
  const at = Math.min(60, Math.max(1, Math.round(level))) - 1;
  const crit = (per: number[], what: string) => `${signed(points / per[at]!, 1)}% critical strike with ${what}`;
  switch (stat) {
    case 'strength': return [`${signed(points * c.attackPerStrength)} melee attack power, ${damage(points * c.attackPerStrength)}`,
      ...(c.block && Math.abs(points) >= STRENGTH_PER_BLOCK ? [`${signed(Math.trunc(points / STRENGTH_PER_BLOCK))} damage blocked with a shield`] : [])];
    case 'agility': return [
      ...(c.rangedPerAgility ? [`${signed(points * c.rangedPerAgility)} ranged attack power, ${damage(points * c.rangedPerAgility)}`] : []),
      ...(c.attackPerAgility ? [`${signed(points * c.attackPerAgility)} melee attack power`] : []),
      ...(c.catAttackPerAgility ? [`${signed(points * c.catAttackPerAgility)} attack power in Cat Form`] : []),
      crit(c.agilityPerCrit, 'weapons'), `${signed(points * ARMOR_PER_AGILITY)} armor`, points > 0 ? 'some dodge' : 'less dodge'];
    case 'stamina': return [`${signed(points * HEALTH_PER_STAMINA)} health`];
    case 'intellect': return [`${signed(points * MANA_PER_INTELLECT)} mana`, crit(c.intellectPerCrit, 'spells')];
    case 'spirit': return [`${signed(points * MANA_PER_SPIRIT * 10, 1)} mana every 10 seconds while not casting, or half that above 50 Spirit`, points > 0 ? 'some health back between fights' : 'less health back between fights'];
    case 'attackPower': return [damage(points)];
    case 'spellDamage': return [`${signed(points)} damage on a very slow spell, about ${signed(points * 2 / 3.5, 1)} on a 2-second one`];
    case 'healing': return [`${signed(points)} on a very slow heal, about ${signed(points * 2 / 3.5, 1)} on a 2-second one`];
    case 'armor': return [`${signed(points)} armor against weapons and claws`];
    case 'critRating': return [`${signed(points / RATING_PER_CRIT, 1)}% critical strike`];
    case 'hitRating': return [`${signed(points / RATING_PER_HIT, 1)}% chance to hit`];
  }
}

const NAMES: Record<string, StatId> = { strength: 'strength', agility: 'agility', stamina: 'stamina', intellect: 'intellect', spirit: 'spirit', 'attack power': 'attackPower', 'spell power': 'spellDamage', 'spell damage': 'spellDamage', healing: 'healing' };
/** The stats named in a gear suggestion, such as "69 armor, +5 Stamina and +4 Spirit". Damage for one school is left out, because it does not help every spell. */
export function statsIn(text: string): [StatId, number][] {
  const found = [...text.matchAll(/\+(\d+) (strength|agility|stamina|intellect|spirit|attack power|spell power|spell damage|healing)\b/gi)].map(m => [NAMES[m[2]!.toLowerCase()]!, Number(m[1])] as [StatId, number]);
  const armor = text.match(/\b(\d+) armor\b/);
  return armor ? [['armor', Number(armor[1])], ...found] : found;
}

/** Reads one box of the item reader. Null means it is not a whole number yet, such as a minus sign on its own. */
export function points(text: string): number | null {
  const plain = text.trim().replace('−', '-');
  if (!plain) return 0;
  return /^[+-]?\d{1,4}$/.test(plain) ? Number(plain) : null;
}
