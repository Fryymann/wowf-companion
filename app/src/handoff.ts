import { SECTIONS, type Sections } from '../../shared/src/types.ts';

/** The text a player gives an agent: what is known, and exactly how to answer. */
export function handoffText(c: { id: string; name: string; race: string; class: string }, s: Sections, now: string, id: string): string {
  const facts = Object.fromEntries(SECTIONS.map(section => [section,
    Object.fromEntries(Object.entries(s[section] ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([k, f]) =>
      [k, { value: f.value, observedAt: f.observedAt, ...(f.confidence === 'uncertain' && { confidence: f.confidence }) }]))]));
  const example = { schema: 1, id, characterId: c.id, source: 'screenshot', observedAt: now, preparedBy: 'Your name', note: 'What this is based on',
    changes: [{ section: 'sheet', key: 'level', value: 17 }] };
  return `${c.name}, ${c.race} ${c.class}, as saved on ${now}.

A missing fact is unknown. A null value is known to be empty. Do not guess either one.

\`\`\`json
${JSON.stringify(facts, null, 1)}
\`\`\`

To suggest an update, reply with one JSON block shaped like the example below, listing only facts that changed.
- Keep the id. Use a new one for each later patch.
- preparedBy is your own name, such as Codex or Clyde.
- observedAt is when it was true in game. Use null if you do not know.
- source is "player" for something the player said, or "screenshot".
- Add "confidence": "uncertain" to a change if it is not clear.
- Mark a quest finished with section "quests", key "done.<quest id>", value true. Clear it from the log with "log.<quest id>": null.
- Keys that start with "session.plan-" are the player's own plan. Change them only if the player asks.
The player reviews the patch before anything is saved.

Example:
${JSON.stringify(example, null, 1)}
`;
}
