import { levelOf } from '../../../shared/src/atlas.ts';
import { questTime } from '../../../shared/src/base.ts';
import { cityClassQuests, cityQuests, cityTodo, type City } from '../../../shared/src/cities.ts';
import { matches } from '../../../shared/src/guides.ts';
import { firstName } from '../base.ts';
import { h } from '../dom.ts';
import { card, section } from '../fold.ts';
import { QUESTS } from '../format.ts';
import { BASES, CITIES, links, PROFESSIONS } from '../guides.ts';
import { questRow, type Person as Seen } from './atlas.ts';

type Person = Seen & { race: string };
const bullet = (what: string, who: string, note?: string) => h('li', null, h('b', null, what), h('small', null, who), note && h('small', null, note));

/** A short list for each capital city. `where` keeps the same city apart on two pages. */
export function cities(people: Person[], where: string, open: boolean, find = '') {
  const shown = CITIES.cities.filter(c => matches(find, c.name, c.about, ...cityQuests(c, QUESTS).flatMap(q => [q.name, q.note ?? null])));
  return shown.length > 0 && section(`${where}.cities`, 'Stopping in a capital city', () => [
    h('p', { class: 'note' }, 'What is worth doing while you are there, for your class, level and skills.'),
    h('ul', { class: 'tiles folds' }, shown.map(c => city(c, people, where))),
    h('p', { class: 'note' }, `Checked ${CITIES.checkedAt}. Sources: `, links(CITIES.sources), '.')], { open, during: find, class: 'wide', testid: 'cities' });
}

function city(c: City, people: Person[], where: string) {
  return card(`${where}.city.${c.id}`, c.name, () => {
    const quests = Map.groupBy(cityQuests(c, QUESTS), q => questTime(q, people)), now = quests.get('now') ?? [], later = quests.get('later') ?? [];
    return [
      h('p', null, c.about),
      people.map(p => {
        const todo = cityTodo(c, p, CITIES, BASES, PROFESSIONS), own = cityClassQuests(c, p, BASES);
        return [h('h3', null, `For ${firstName(p)}`), todo.length + own.length > 0 ? h('ul', { class: 'spread' },
          own.map(q => bullet(`${p.class} quest: ${q.name}`, `${q.who}${q.at ? `, ${q.at}` : ''}`, `Gives: ${q.gives}`)), todo.map(t => bullet(t.what, `${t.who}, ${t.where}`, t.note)))
          : h('p', { class: 'empty' }, 'Nothing to learn here that is listed.')];
      }),
      h('ul', { class: 'folds' },
        now.length > 0 && card(`${where}.city.${c.id}.now`, `${people.every(p => levelOf(p.s) !== null) ? 'Quests to pick up now' : 'Quests that start here'}: ${now.length}`, () => h('ul', { class: 'quests spread' }, now.map(q => questRow(q, people, `${where}-city`)))),
        later.length > 0 && card(`${where}.city.${c.id}.later`, `Quests for later: ${later.length}`, () => h('p', null, `${later.map(q => `${q.name} (level ${q.level ?? q.opensAt ?? 'not known'})`).join(', ')}.`))),
      h('h3', null, 'Before you leave'),
      h('ul', { class: 'effects spread' }, c.services.filter(s => !s.class || people.some(p => p.class === s.class)).map(s => h('li', null, h('b', null, `${s.what}: `), [s.who, s.at].filter(Boolean).join(', ')))),
      h('p', null, h('b', null, 'Getting there: '), c.getThere), h('p', null, h('b', null, 'More: '), links(c.links))];
  }, { 'data-city': c.id });
}
