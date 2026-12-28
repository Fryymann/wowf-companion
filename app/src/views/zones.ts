import { levelOf } from '../../../shared/src/atlas.ts';
import { findZones, suits, type FullZone, type Start } from '../../../shared/src/zone-guide.ts';
import { baseButtons, basedHere } from '../base.ts';
import { h } from '../dom.ts';
import { card, section } from '../fold.ts';
import { links, search, ZONE_GUIDE, ZONE_LIST } from '../guides.ts';
import { cities } from './cities.ts';
import { changed, sections, state } from '../store.ts';

const BANDS = [['start', 'Starting zones', 1], ['10', 'From level 10', 10], ['20', 'From level 20', 20], ['30', 'From level 30', 30], ['40', 'From level 40', 40], ['50', 'From level 50', 50]] as const;
const LANDS = ['Eastern Kingdoms', 'Kalimdor'];
let find = '', show = '';

export function zonesView(id: string) {
  const c = state.characters.get(id);
  if (!c) return [h('p', { class: 'empty' }, 'Choose a character.')];
  const level = levelOf(sections(id));
  // The choice for a level goes away with the level, so nothing stays hidden without a button that says so.
  const picked = show === 'level' && level === null ? '' : show;
  const found = findZones(ZONE_LIST, find).filter(z => !picked || (picked === 'level' ? level !== null && suits(z, level) : z.land === picked))
    .sort((a, b) => a.minLevel - b.minLevel || a.maxLevel - b.maxLevel || a.name.localeCompare(b.name, 'en'));
  const band = (key: string, name: string, list: FullZone[], open: boolean, note?: string) => list.length > 0 && section(`zones.${key}`, [name, h('small', null, ` ${list.length} ${list.length === 1 ? 'zone' : 'zones'}`)], () => [
    note && h('p', { class: 'note' }, note), h('ul', { class: 'tiles folds' }, list.map(z => tile(z, level, id)))], { open, during: find || picked, class: 'wide', testid: `zones-${key}` });
  const ours = found.filter(z => z.side !== 'Horde');
  const choices: [string, string][] = [['', 'All'], ...(level === null ? [] : [['level', `Good at level ${level}`] as [string, string]]), ...LANDS.map((l): [string, string] => [l, l])];

  return [
    h('header', { class: 'hero' }, h('div', null, h('h1', null, 'Zone guide'), h('p', null, 'Every zone from 1 to 60: its levels, what is there, and who starts its stories.'))),
    h('section', { class: 'card filters' }, search('zone-search', 'Find a zone, dungeon, quest or person', 'Riverglades, Uldaman or Chromie', find, t => { find = t; changed(); }),
      h('div', { class: 'choice', role: 'group', 'aria-label': 'Show zones' }, choices.map(([key, name]) =>
        h('button', { id: `zones-show-${key.toLowerCase().replaceAll(' ', '-') || 'all'}`, 'aria-pressed': String(key === picked), onclick: () => { show = key; changed(); } }, name))),
      h('p', { class: 'empty', role: 'status' }, `${found.length} of ${ZONE_LIST.length} zones`)),
    h('div', { class: 'columns' },
      cities([{ ...c, s: sections(id) }], 'zones', true, find),
      BANDS.map(([key, name, from], i) => band(key, name, ours.filter(z => z.minLevel >= from && z.minLevel < (BANDS[i + 1]?.[2] ?? 61)), true)),
      band('horde', 'Horde lands', found.filter(z => z.side === 'Horde'), false, 'Good to know when a dungeon or a road takes you through.')),
    h('p', { class: 'note' }, `Checked ${ZONE_GUIDE.checkedAt}. Sources: `, links(ZONE_GUIDE.sources), '. Quest starters are the longer stories, not every quest. Some descriptions are based on Classic, so if the game says something else, trust the game.'),
  ];
}

function tile(z: FullZone, level: number | null, id: string) {
  const who = state.characters.get(id)!;
  const facts: [string, string | undefined][] = [['Getting there', z.getThere], ['Base', z.base], ['Watch out', z.watch], ['Not confirmed', z.unsure]];
  const good = level !== null && suits(z, level);
  return card(`zone.${z.id}`, [z.name, h('small', null, `${z.minLevel}–${z.maxLevel}${z.isNew ? ' · New in Forever' : ''}${good ? ' · Fits now' : ''}`), basedHere(z.id, [who])], () => [
    z.side !== 'Horde' && baseButtons(z.id, [who], 'zones'),
    h('p', null, z.about),
    facts.map(([name, text]) => text && h('p', { class: name === 'Watch out' ? 'watch' : undefined }, h('b', null, `${name}: `), text)),
    h('h3', null, 'Worth seeing'), h('ul', { class: 'effects' }, z.see.map(s => h('li', null, s))),
    z.dungeons.length > 0 && [h('h3', null, 'Dungeons and raids'), h('ul', { class: 'effects' }, z.dungeons.map(d => h('li', null, d.name, h('span', { class: 'slot' }, d.raid ? ' raid, 60' : ` ${d.minLevel}–${d.maxLevel}`))))],
    z.starts.length > 0 && [h('h3', null, z.side === 'Horde' && z.id !== 'the-barrens' ? 'Where Horde stories start' : 'Where the stories start'), h('ul', { class: 'starts' }, z.starts.map(start))],
    h('p', null, h('b', null, 'More: '), links(z.links), z.inAtlas && [', ', h('a', { href: `#/atlas/${id}` }, 'your quests and gear in the Atlas')])],
  { 'data-zone': z.id, ...(good ? { class: 'suits' } : {}) });
}

const start = (s: Start) => h('li', null, h('b', null, s.url ? links([{ name: s.name, url: s.url }]) : s.name), s.level && h('span', { class: 'slot' }, ` ${s.level}`),
  h('small', null, [s.who, s.where, s.at && `at ${s.at}`].filter(Boolean).join(', ')), s.leads && h('small', null, `Leads to: ${s.leads}`), s.note && h('em', null, s.note));
