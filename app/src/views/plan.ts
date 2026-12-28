import { gearReadiness, levelOf } from '../../../shared/src/atlas.ts';
import { findTalent, opensAt, talentPoints, type Direction } from '../../../shared/src/builds.ts';
import { bySlot, directionId, planned, slug, worn, type Piece } from '../../../shared/src/plan.ts';
import type { Sections } from '../../../shared/src/types.ts';
import { firstName, signInToChoose } from '../base.ts';
import { h } from '../dom.ts';
import { card, section } from '../fold.ts';
import { QUESTS } from '../format.ts';
import { BUILDS } from '../guides.ts';
import { piecesFor, planPending, planTick, setPlan, targetsByPlace, type Target } from '../plan.ts';
import { canEdit, sections, state, type Character } from '../store.ts';
import { gearRow, readyTag } from './atlas.ts';

const LAST_POINT = 60;
type Person = Character & { s: Sections };

/** One character's plan. It holds only what its player picked in the guides. */
export function planView(id: string) {
  const c = state.characters.get(id);
  if (!c) return [h('p', { class: 'empty' }, 'Choose a character.')];
  const p: Person = { ...c, s: sections(id) }, name = firstName(c), edit = canEdit(id), all = piecesFor(p);
  const cls = BUILDS.classes.find(x => x.name === c.class), builds = planned(p.s, 'build'), talents = planned(p.s, 'talent'), gear = planned(p.s, 'gear');
  const directions = cls?.directions.filter(d => builds.has(directionId(cls.id, d.id))) ?? [], want = targetsByPlace(p), count = want.reduce((n, x) => n + x.list.length, 0);
  const on = worn(p.s), have = all.filter(x => gear.has(x.id) && (gear.get(x.id) === 'got' || on.has(x.id)));
  const empty = !directions.length && !talents.size && !gear.size;
  return [
    h('header', { class: 'hero' }, h('div', null, h('h1', null, `${name}’s plan`), h('p', { class: 'note' }, 'Only what you picked. The guides suggest, and you decide what goes in here.')), signInToChoose('plan', `change ${name}’s plan`)),
    empty && h('section', { class: 'card', 'data-testid': 'plan-empty' }, h('p', null, `${name}’s plan is empty.`),
      edit && h('p', null, 'Tick the gear you want below or in the ', h('a', { href: `#/atlas/${id}` }, 'Atlas'), ', and pick a direction and talents in ', h('a', { href: `#/builds/${id}` }, 'Builds'), '.')),
    h('div', { class: 'columns' },
      count > 0 && section('plan.gear', ['Gear to get', h('small', null, ` ${count}`)], () => want.map(({ place, list }) => [
        h('h3', null, place ? h('a', { href: `#/atlas/${id}` }, place.name) : 'Made, bought or found in more than one place', place && h('small', null, `${place.minLevel}–${place.maxLevel}`)),
        h('ul', { class: 'spread' }, list.map(x => wantRow(p, x, edit)))]), { open: true, class: 'wide', testid: 'plan-gear' }),
      directions.length > 0 && section('plan.build', 'How to play', () => directions.map(d => direction(p, d, directionId(cls!.id, d.id), edit)), { open: true, testid: 'plan-build' }),
      cls && talents.size > 0 && section('plan.talents', ['Talents', h('small', null, ` ${talents.size}`)], () => talentList(p, cls, talents, edit), { open: true, testid: 'plan-talents' }),
      have.length > 0 && section('plan.got', ['Got it', h('small', null, ` ${have.length}`)], () => h('ul', null, have.map(x => h('li', { class: 'piece' }, h('b', null, x.g.name), h('small', null, `${x.g.slot}${on.has(x.id) ? ' · wearing it' : ''}`),
        edit && h('div', { class: 'actions' }, !on.has(x.id) && button(p, x.id, 'back', 'Still need it', x.g.name, () => setPlan(id, 'gear', x.id, 'wanted')), remove(p, 'gear', x.id, x.g.name))))), { testid: 'plan-got' }),
      edit && picker(p, all, gear)),
  ];
}

const button = (p: Person, what: string, does: string, text: string, name: string, onclick: () => void) => h('button', { id: `plan-${does}-${p.id}-${what}`, 'aria-label': `${text}: ${name}`, onclick }, text);
const remove = (p: Person, kind: 'gear' | 'talent' | 'build', what: string, name: string) => button(p, `${kind}-${what}`, 'remove', 'Remove', name, () => setPlan(p.id, kind, what, null));

const wantRow = (p: Person, x: Target, edit: boolean) => gearRow(x.g, x.ready, { extra: [
  x.ready === null && h('p', { class: 'watch' }, h('b', null, 'Quest done. '), 'Mark this if you took it as the reward.'),
  edit && h('div', { class: `actions${planPending(p.id, 'gear', x.id) ? ' pending' : ''}` }, button(p, x.id, 'got', 'Got it', x.g.name, () => setPlan(p.id, 'gear', x.id, 'got')), remove(p, 'gear', x.id, x.g.name))] });

const direction = (p: Person, d: Direction, key: string, edit: boolean) => h('div', { class: 'step' }, h('b', null, d.name), h('p', null, d.feel), h('p', null, h('b', null, 'Gear to look for: '), d.gear),
  edit && h('div', { class: 'actions' }, remove(p, 'build', key, d.name)));

function talentList(p: Person, cls: (typeof BUILDS.classes)[number], ids: Map<string, unknown>, edit: boolean) {
  const level = levelOf(p.s), list = cls.trees.flatMap(t => t.talents).filter(t => ids.has(slug(t.name))).map(t => findTalent(cls, t.name)!).sort((a, b) => a.talent.row - b.talent.row);
  const points = list.reduce((n, x) => n + x.talent.ranks, 0);
  return [h('p', { 'data-testid': 'plan-points' }, `${points} ${points === 1 ? 'point' : 'points'} to fill them all. ${level === null ? '' : `At level ${level} you have ${talentPoints(level)}, and `}${level === null ? 'You' : 'you'} have ${talentPoints(LAST_POINT)} at 60.`),
    h('ul', null, list.map(({ talent: t, tree }) => h('li', null, h('b', null, t.name), ' ', h('span', { class: `tag${level !== null && level >= opensAt(t) ? ' fits' : ''}` }, `Level ${opensAt(t)}`),
      h('small', null, `${tree.name}, ${t.ranks} ${t.ranks === 1 ? 'point' : 'points'}${t.needs ? `. Needs ${t.needs} first` : ''}`), h('p', null, t.text), edit && h('div', { class: 'actions' }, remove(p, 'talent', slug(t.name), t.name))))),
    h('p', { class: 'note' }, 'The level is the earliest you can reach a talent, with all your points in its tree.')];
}

/** Every suggestion, one slot at a time, so a long list never has to be read at once. */
function picker(p: Person, all: Piece[], gear: Map<string, unknown>) {
  return section('plan.pick', 'Choose gear by slot', () => (all.length ? [h('p', { class: 'note' }, 'Suggestions from the guides. Open a slot and tick what you want.'),
    h('ul', { class: 'tiles folds' }, bySlot(all).map(([slot, list]) => {
      const n = list.filter(x => gear.has(x.id)).length;
      const rows = list.map(x => ({ x, ready: gearReadiness(x.g, QUESTS, p, x.place) })).sort((a, b) => (a.x.g.opensAt ?? 99) - (b.x.g.opensAt ?? 99) || a.x.g.name.localeCompare(b.x.g.name, 'en'));
      return card(`plan.slot.${p.id}.${slot}`, [slot, h('small', null, `${list.length} ${list.length === 1 ? 'idea' : 'ideas'}`), n > 0 && [' ', h('span', { class: 'tag home' }, `${n} planned`)]], () =>
        h('ul', { class: 'spread' }, rows.map(({ x, ready }) => gearRow(x.g, ready, { where: x.place?.name, extra: [ready === null && readyTag(null), planTick(p, 'gear', x.g.name, 'pick')] }))), { 'data-slot': slot });
    }))] : h('p', { class: 'empty' }, `No gear is listed for a ${p.class} yet.`)), { open: true, class: 'wide', testid: 'plan-pick' });
}
