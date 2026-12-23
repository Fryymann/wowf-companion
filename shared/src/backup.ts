/** Backups are plain JSON. Firestore times are kept exactly, as seconds and nanoseconds. */
export interface Backup {
  schema: 1;
  exportedAt: string;
  /** Document path to contents. */
  docs: Record<string, unknown>;
}
interface Time { seconds: number; nanoseconds: number }
const isTime = (v: object): v is Time & { toMillis(): number } => 'toMillis' in v && 'seconds' in v;

export function encode(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(encode);
  if (typeof v !== 'object' || v === null) return v;
  if (isTime(v)) return { $time: [v.seconds, v.nanoseconds] };
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encode(x)]));
}
export function decode(v: unknown, time: (seconds: number, nanoseconds: number) => unknown): unknown {
  if (Array.isArray(v)) return v.map(x => decode(x, time));
  if (typeof v !== 'object' || v === null) return v;
  if ('$time' in v) { const [s, n] = v.$time as [number, number]; return time(s, n); }
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, decode(x, time)]));
}
