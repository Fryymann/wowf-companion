import type { Skill } from '../../shared/src/professions.ts';
import { dialog, h } from './dom.ts';
import { tap } from './store.ts';

/** The form behind every Update button for a skill. `where` keeps the field IDs of each page apart. */
export function editSkill(id: string, where: string, name: string, ranks: { name: string; cap: number }[], skill: Skill | null) {
  const rank = h('input', { id: `${where}-rank`, type: 'number', min: 1, max: 300, inputmode: 'numeric', value: skill?.[0] ?? '' });
  const cap = h('select', { id: `${where}-cap` }, ranks.map(r => h('option', { value: r.cap, selected: r.cap === (skill?.[1] ?? 75) }, `${r.cap} (${r.name})`)));
  const problem = h('p', { role: 'alert' });
  dialog(`Update ${name}`, [h('label', null, 'Skill now', rank), h('label', null, 'Highest you can reach', cap), problem], close => [
    h('button', { onclick: close }, 'Cancel'),
    h('button', { class: 'primary', onclick: () => {
      const now = Number(rank.value), most = Number(cap.value);
      if (!Number.isInteger(now) || now < 1 || now > most) { problem.textContent = `Enter a whole number from 1 to ${most}.`; return; }
      void tap(id, { section: 'sheet', key: `skill.${name}`, value: [now, most] });
      close();
    } }, 'Save')]);
}
