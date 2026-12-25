import { changedKeys, slipName } from './history.ts';
import { SECTIONS, type AppliedChange, type Fact, type Facts, type SectionName } from './types.ts';

type Doc = Record<string, unknown>;
type Maps = Partial<Record<SectionName, Facts>>;
/** Two older formats: a list of changes, or maps of the facts before and after. */
type OldHistory = { changes: AppliedChange[] } | { before: Maps; after: Maps };

function oldChanges(h: OldHistory): AppliedChange[] {
  if ('changes' in h) return h.changes;
  return SECTIONS.flatMap(section => {
    const was = h.before[section] ?? {}, now = h.after[section] ?? {};
    return [...new Set([...Object.keys(was), ...Object.keys(now)])].map(key => ({ section, key, before: was[key] ?? null, after: now[key] ?? null }));
  });
}
const time = (v: unknown) => {
  if (typeof v !== 'string') return v;
  const ms = Date.parse(v), seconds = Math.floor(ms / 1000);
  return { $time: [seconds, (ms - seconds * 1000) * 1e6] };
};
const fact = (f: Fact | null) => f && { ...f, observedAt: time(f.observedAt), ...(f.settledAt && { settledAt: time(f.settledAt) }) };

/** Turns a backup from an earlier version into today's format. Leaves today's format as it is. */
export function upgradeDocs(docs: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(docs).flatMap(([path, contents]): [string, unknown][] => {
    const doc = contents as Doc;
    if (/^characters\/[^/]+\/state\/[^/]+$/.test(path)) {
      return [[path, { ...doc, facts: Object.fromEntries(Object.entries(doc.facts as Facts).map(([k, f]) => [k, fact(f)])) }]];
    }
    if (!/^characters\/[^/]+\/updates\/[^/]+$/.test(path) || !('changes' in doc || 'after' in doc)) return [[path, doc]];
    const { sections: _s, changes: _c, before: _b, after: _a, ...header } = doc;
    const changes = oldChanges(doc as unknown as OldHistory);
    return [[path, { ...header, changed: changedKeys(changes) }],
      ...changes.map((c): [string, unknown] => [`${path}/changes/${slipName(c.section, c.key)}`, { ...c, before: fact(c.before), after: fact(c.after) }])];
  }));
}
