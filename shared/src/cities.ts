import { isDone, levelOf, type Quest } from './atlas.ts';
import { classQuests, type Bases, type ClassQuest, type Trainer } from './base.ts';
import type { Link } from './guides.ts';
import { slug } from './plan.ts';
import { professionSkill, type Profession } from './professions.ts';
import type { Sections } from './types.ts';

/** A quest that starts in a city. One the atlas has too is written with only its ID, so its levels are kept in one place. */
export interface CityQuest { id: string; name?: string; level?: number | null; opensAt?: number | null; elite?: boolean; who: string; at?: string; note?: string }
/** `teleport` and `portal` are the levels for the mage spells to this city. `cap` is the highest skill a trainer teaches up to. */
export interface City {
  id: string; name: string; zone: string; about: string; getThere: string;
  services: { what: string; who: string; at?: string; class?: string }[];
  weapons: { name: string; at: string; teaches: string[] }[];
  portal: { name: string; at: string; teleport: number; portal: number };
  riding: { race: string; name: string; where: string; at: string }[];
  skills: Record<string, { name: string; at: string; cap: number }>;
  quests: CityQuest[]; links: Link[];
}
/** `weapons` lists what each class can learn. */
export interface Cities { checkedAt: string; sources: Link[]; weapons: Record<string, string[]>; cities: City[] }

/** The skill needed to learn the rank that comes after each cap. */
const NEXT: Record<number, { rank: string; skill: number }> = { 75: { rank: 'Journeyman', skill: 50 }, 150: { rank: 'Expert', skill: 125 }, 225: { rank: 'Artisan', skill: 200 } };
const APPRENTICE = 40;

/** The game calls its one-handed skills just Axes, Maces and Swords. */
const weaponSkill = (weapon: string) => weapon.replace(/^One-Handed /, '');

export interface Todo { what: string; who: string; where: string; note?: string }
interface Who { class: string; race: string; s: Sections }

export const cityQuests = (c: City, atlas: Quest[]): Quest[] => c.quests.map(q => {
  const known = atlas.find(a => a.id === q.id);
  if (!known && !q.name) throw new Error(`${q.id} has no name, here or in the atlas.`);
  // Imports name a quest after its title when the atlas does not have it.
  const alias = known ? undefined : `legacy:${slug(q.name!)}`;
  return { id: q.id, ...(alias && { alias }), name: known?.name ?? q.name!, zone: c.zone, level: known ? known.level : q.level ?? null, opensAt: known ? known.opensAt : q.opensAt ?? null, tag: known?.tag ?? 'xp',
    ...((known?.elite ?? q.elite) && { elite: true }), note: `${q.who}${q.at ? `, ${q.at}` : ''}.${q.note ? ` ${q.note}` : ''}`, source: c.links[0]!.url, checkedAt: null };
});

/** Class quests that begin with someone in this city and are open at this level. */
export const cityClassQuests = (c: City, who: Who, b: Bases): ClassQuest[] => {
  const level = levelOf(who.s);
  return classQuests(b, who).filter(q => q.where.includes(c.name) && !isDone(who.s, q.id) && (level === null || q.level <= level));
};

/** What one character can learn on a visit. Only what is recorded counts: a skill nobody wrote down is unknown, not zero. */
export function cityTodo(c: City, who: Who, data: Cities, b: Bases, professions: Profession[]): Todo[] {
  const level = levelOf(who.s), out: Todo[] = [], reached = (n: number) => level === null || level >= n;
  const trainer: Trainer | undefined = b.trainers[who.class]?.find(t => t.town === c.name);
  if (trainer) out.push({ what: 'Learn new spells', who: trainer.name, where: trainer.at, ...(trainer.unsure && { note: 'New in Forever, so the spot is not confirmed.' }) });
  if (who.class === 'Mage' && reached(c.portal.teleport)) {
    const both = level !== null && level >= c.portal.portal;
    out.push({ what: `Learn Teleport: ${c.name}${both ? ` and Portal: ${c.name}` : ''}`, who: c.portal.name, where: c.portal.at, note: `${both ? '20 silver and 1 gold 50. Each cast' : '20 silver. Each cast'} uses a rune from a reagent vendor.` });
  }

  const names = new Set([...Object.keys(c.skills), ...professions.map(p => p.name)]);
  for (const name of names) {
    const skill = professionSkill(who.s, name);
    if (!skill) continue;
    const [rank, cap] = skill, next = NEXT[cap], craft = professions.find(p => p.name === name), general = c.skills[name];
    const teachers = craft ? craft.trainers.filter(t => t.zone === c.name).map(t => ({ name: t.name, at: t.where, cap: craft.ranks.find(r => r.name === t.rank)!.cap })) : general ? [general] : [];
    const above = next && teachers.find(t => t.cap > cap);
    // Guides for the crafting professions also give a character level for each rank.
    if (above && rank >= next.skill && reached(craft?.ranks.find(r => r.name === next.rank)?.level ?? 1)) out.push({ what: `Learn ${next.rank} ${name}`, who: above.name, where: above.at, note: `You are at ${rank} of ${cap}, and points stop at ${cap} without it.` });
    else if (craft && teachers.some(t => t.cap >= cap)) { const t = teachers.find(x => x.cap >= cap)!; out.push({ what: `Check for new ${name} recipes`, who: t.name, where: t.at }); }
  }

  for (const w of c.weapons) {
    const learn = w.teaches.filter(t => data.weapons[who.class]?.includes(t) && !professionSkill(who.s, weaponSkill(t)) && (t !== 'Polearms' || reached(20)));
    if (learn.length) out.push({ what: `Learn a weapon: ${learn.join(', ')}`, who: w.name, where: w.at, note: `10 silver each${learn.includes('Polearms') ? ', and 1 gold for Polearms' : ''}. Skip any you know or will not use.` });
  }
  const ride = level !== null && level >= APPRENTICE && c.riding.find(r => r.race === who.race);
  if (ride) out.push({ what: 'Learn to ride', who: ride.name, where: `${ride.where}, ${ride.at}`, note: 'Level 40. Riding costs 100 gold and a mount 20.' });
  return out;
}
