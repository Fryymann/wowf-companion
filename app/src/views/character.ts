import { GEAR_SLOTS } from '../../../shared/src/validate.ts';
import type { Fact, GearItem, QuestLogEntry, Sections } from '../../../shared/src/types.ts';
import { base } from '../base.ts';
import { dialog, h } from '../dom.ts';
import { section } from '../fold.ts';
import { when, zoneName } from '../format.ts';
import { byName, byQuestLevel } from '../order.ts';
import { canEdit, isPending, sections, state, tap } from '../store.ts';

const title = (f: Fact | undefined) => (f ? `${f.source}, ${when(f.observedAt)}` : 'Nobody has reported this yet');
const pick = (s: Sections, section: 'sheet' | 'quests', prefix: string) =>
  Object.entries(s[section] ?? {}).filter(([k]) => k.startsWith(prefix)).map(([k, f]) => [k.slice(prefix.length), f] as const);

export function characterView(id: string) {
  const c = state.characters.get(id);
  if (!c) return [h('p', { class: 'empty' }, 'Choose a character.')];
  const s = sections(id), edit = canEdit(id), level = s.sheet?.level, home = base(id);
  const n = typeof level?.value === 'number' ? level.value : null;
  /** One with no points is a talent that was given back. */
  const talents = pick(s, 'sheet', 'talent.').filter(([, f]) => Number(f.value) > 0).sort(byName);
  const setLevel = (value: number) => void tap(id, { section: 'sheet', key: 'level', value });

  return [
    h('header', { class: 'hero' },
      h('div', null, h('h1', null, c.name), h('p', null, `${c.race} ${c.class}`, home ? ` · Based in ${zoneName(home)}` : '')),
      h('div', { class: 'level', title: title(level) },
        edit && h('button', { id: 'level-down', 'aria-label': 'Level down', disabled: n === null || n <= 1, onclick: () => setLevel(n! - 1) }, '−'),
        h('span', { 'data-testid': 'level', class: isPending(id, 'sheet', 'level') && 'pending' }, h('small', null, 'Level'), n ?? '?'),
        edit && h('button', { id: 'level-up', 'aria-label': 'Level up', disabled: n !== null && n >= 60, onclick: () => setLevel((n ?? 0) + 1) }, '+'))),
    h('div', { class: 'columns' },
      section('character.quests', 'Quest log', () => questLog(id, s, edit), { open: true }),
      section('character.gear', 'Gear', () => [h('ul', { class: 'rows' }, GEAR_SLOTS.filter(x => s.sheet?.[`gear.${x}`]).map(slot => gearRow(id, slot, s, edit))),
        edit && h('button', { onclick: () => editGear(id, '', undefined) }, 'Add another slot')], { open: true }),
      section('character.skills', 'Skills', () => h('ul', { class: 'rows' }, pick(s, 'sheet', 'skill.').sort(byName).map(([name, f]) => {
        const [rank, cap] = f.value as [number, number];
        return h('li', { title: title(f) }, h('span', null, name), cap ? h('b', null, `${rank} / ${cap}`) : h('b', { class: 'empty' }, 'Given up'));
      })), { open: true }),
      talents.length > 0 && section('character.talents', 'Talents', () => h('ul', { class: 'rows' }, talents.map(([name, f]) => h('li', { title: title(f) }, h('span', null, name), h('b', null, String(f.value))))), { open: true, testid: 'talents' })),
  ];
}

function questLog(id: string, s: Sections, edit: boolean) {
  const log = pick(s, 'quests', 'log.').filter(([, f]) => f.value !== null).sort(byQuestLevel);
  if (!log.length) return h('p', { class: 'empty' }, 'No quests recorded.');
  return h('ul', { class: 'quests' }, log.map(([quest, f]) => {
    const q = f.value as unknown as QuestLogEntry, done = s.quests?.[`done.${quest}`]?.value === true;
    return h('li', { class: done && 'done' }, h('label', null,
      h('input', { type: 'checkbox', id: `log-${quest}`, checked: done, disabled: !edit, 'aria-label': `${q.title}, completed`,
        onchange: (e: Event) => void tap(id, { section: 'quests', key: `done.${quest}`, value: (e.target as HTMLInputElement).checked }) }),
      h('span', null, h('b', null, q.title), isPending(id, 'quests', `done.${quest}`) && h('em', { class: 'pending' }, ' waiting to save'),
        (q.objectives ?? []).map(o => h('small', null, o)))));
  }));
}

function gearRow(id: string, slot: string, s: Sections, edit: boolean) {
  const f = s.sheet![`gear.${slot}`]!, item = f.value as unknown as GearItem | null;
  const body = [h('span', { class: 'slot' }, slot),
    h('b', { class: !item && 'empty' }, item?.name ?? 'Empty', f.confidence === 'uncertain' && h('em', null, ' uncertain')), item?.note && h('small', null, item.note)];
  return h('li', { title: title(f) }, edit
    ? h('button', { class: 'row', id: `gear-${slot.replace(' ', '-')}`, onclick: () => editGear(id, slot, item) }, body) : h('div', { class: 'row' }, body));
}

function editGear(id: string, slot: string, item: GearItem | null | undefined) {
  const where = h('select', { id: 'gear-slot' }, GEAR_SLOTS.map(x => h('option', { selected: x === slot }, x)));
  const name = h('input', { id: 'gear-name', value: item?.name ?? '', maxlength: 120, placeholder: 'Leave blank if the slot is empty' });
  dialog(slot ? `Change ${slot}` : 'Add gear', [!slot && h('label', null, 'Slot', where), h('label', null, 'Item', name)], close => [
    h('button', { onclick: close }, 'Cancel'),
    h('button', { class: 'primary', onclick: () => {
      const value = name.value.trim();
      void tap(id, { section: 'sheet', key: `gear.${slot || where.value}`, value: value ? { name: value } : null });
      close();
    } }, 'Save')]);
}
