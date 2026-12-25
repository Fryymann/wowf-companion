/** Sections are separate documents, so unrelated updates do not touch each other. */
export const SECTIONS = ['sheet', 'quests', 'goals'] as const;
export type SectionName = (typeof SECTIONS)[number];

export const SOURCES = ['player', 'screenshot', 'import', 'addon'] as const;
export type Source = (typeof SOURCES)[number];
export type Confidence = 'confirmed' | 'uncertain';

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** A missing fact is unknown. A fact whose value is null is known to be empty. */
export interface Fact {
  value: Json;
  /** ISO time the value was true in game, or null if nobody knows. */
  observedAt: string | null;
  /** When the owner chose this value over a conflicting one. Kept apart from when it was seen. */
  settledAt?: string;
  source: Source;
  confidence: Confidence;
  updateId: string;
}

export type Facts = Record<string, Fact>;
/** For facts made unknown by Undo: the update that removed each one, so that can be undone too. */
export type Removed = Partial<Record<SectionName, Record<string, string>>>;
export type Sections = Partial<Record<SectionName, Facts>> & { removed?: Removed };

export interface ValueChange {
  section: SectionName;
  key: string;
  value: Json;
  observedAt?: string | null;
  confidence?: Confidence;
  /** Set by the app when the owner chose this value over a conflicting one. */
  settledAt?: string;
}
/** Used only by undo. Puts back an earlier fact, or null to make it unknown. */
export interface RestoreChange {
  section: SectionName;
  key: string;
  restore: Fact | null;
  /** Only restore while this update is still the last one to change the fact. */
  expect: string;
}
export type Change = ValueChange | RestoreChange;
export const isRestore = (c: Change): c is RestoreChange => 'restore' in c;

export interface Patch {
  schema: 1;
  /** Saving the same ID twice changes nothing the second time. */
  id: string;
  characterId: string;
  source: Source;
  observedAt: string | null;
  /** Who prepared it, such as "Codex". The signed-in writer is recorded separately. */
  preparedBy?: string;
  note?: string;
  undoes?: string;
  /** Set by the app when a large update is saved in parts. */
  part?: number;
  parts?: number;
  changes: Change[];
}

export interface AppliedChange {
  section: SectionName;
  key: string;
  before: Fact | null;
  after: Fact | null;
}

export interface QuestLogEntry {
  title: string;
  level?: number;
  objectives?: string[];
}
export interface GearItem {
  name: string;
  itemId?: number;
  suffix?: string;
  note?: string;
}
