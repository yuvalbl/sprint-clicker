// Pure game logic: ticket rules and achievements.
// No DOM, no mutable module state, no randomness - everything here is a
// function of its arguments, which is what makes it directly testable.

import { TICKET_TYPES, type TicketKind } from './data';
import type { Upgrades } from './upgrades';

// ------------------------------------------------------------------
// Tickets
// ------------------------------------------------------------------

export type Column = 'backlog' | 'inprogress' | 'done';

export interface Ticket {
  id: number;
  kind: TicketKind;
  title: string;
  progress: number;
  column: Column;
  doneSeq: number;
}

export interface CodeLine {
  n: number;
  text: string;
}

// Tickets currently sitting in a column.
export function inColumn(tickets: Ticket[], col: Column): Ticket[] {
  return tickets.filter((t) => t.column === col);
}

export const CLICKS_TO_CLOSE: Record<TicketKind, number> = {
  cosmetic: 1,
  bug: 2,
  critical: 3,
  feature: 4,
};

// LOC total after a single click.
export function locAfterClick(loc: number, power: number): number {
  return loc + power;
}

// LOC awarded when a ticket of this kind ships.
export function completionBonus(kind: TicketKind): number {
  return TICKET_TYPES[kind].bonus;
}

// ------------------------------------------------------------------
// Achievements
// ------------------------------------------------------------------

export type AchievementId = 'firstLoc' | 'bugSquasher';

// Running tallies the achievements are derived from. Kept as counters rather
// than booleans so unlocking stays a pure function of progress.
export interface Progress {
  ticketsClosed: number;
  bugsClosed: number;
}

export const ACHIEVEMENT_META: Record<
  AchievementId,
  { name: string; desc: string }
> = {
  firstLoc: { name: 'First LOC', desc: 'close your first ticket' },
  bugSquasher: { name: 'Bug Squasher', desc: 'close 10 bugs of any severity' },
};

export const ACHIEVEMENT_IDS: AchievementId[] = ['firstLoc', 'bugSquasher'];

// Whether a ticket kind counts as a bug. Sourced from the ticket data so a new
// kind cannot silently miss the bug tally.
export function isBugKind(kind: TicketKind): boolean {
  return TICKET_TYPES[kind].isBug;
}

export function emptyProgress(): Progress {
  return { ticketsClosed: 0, bugsClosed: 0 };
}

// Progress after closing one ticket of this kind. Pure: returns a new record.
export function recordClose(progress: Progress, kind: TicketKind): Progress {
  return {
    ticketsClosed: progress.ticketsClosed + 1,
    bugsClosed: progress.bugsClosed + (isBugKind(kind) ? 1 : 0),
  };
}

export function isUnlocked(progress: Progress, id: AchievementId): boolean {
  switch (id) {
    case 'firstLoc':
      return progress.ticketsClosed >= 1;
    case 'bugSquasher':
      return progress.bugsClosed >= 10;
  }
}

// Achievements that cross from locked to unlocked between two progress records,
// so the caller can announce each one exactly once.
export function newlyUnlocked(before: Progress, after: Progress): AchievementId[] {
  return ACHIEVEMENT_IDS.filter(
    (id) => !isUnlocked(before, id) && isUnlocked(after, id),
  );
}

// ------------------------------------------------------------------
// The shape of the whole game state
// ------------------------------------------------------------------

// Declared here rather than in game.ts so the render layer can depend on the
// shape of the state without depending on the module that mutates it.
export interface GameState {
  loc: number;
  tickets: Ticket[];
  stream: CodeLine[];
  upgrades: Upgrades;
  nextId: number;
  doneSeq: number;
  lineNo: number;
  flashIds: Set<number>;
  progress: Progress;
  toasts: AchievementId[];
}
