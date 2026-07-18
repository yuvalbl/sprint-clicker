// Pure game logic: domain types, the click/LOC economy, ticket thresholds,
// achievements, and small utilities. No DOM and no shared state live here.

import { TICKET_TYPES, type TicketKind } from './data';

// ------------------------------------------------------------------
// Domain types
// ------------------------------------------------------------------

export interface Upgrades {
  mechanicalKeyboard: boolean;
  autocomplete: boolean;
}

export type UpgradeId = 'mechanicalKeyboard' | 'autocomplete';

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

export interface GameState {
  loc: number;
  tickets: Ticket[];
  stream: CodeLine[];
  upgrades: Upgrades;
  nextId: number;
  doneSeq: number;
  lineNo: number;
  flashIds: Set<number>;
  closed: number;
  bugsClosed: number;
  unlocked: Set<AchievementId>;
}

// ------------------------------------------------------------------
// Click / LOC economy
// ------------------------------------------------------------------

export const BASE_CLICK_POWER = 5;

export const UPGRADE_COST: Record<UpgradeId, number> = {
  mechanicalKeyboard: 200,
  autocomplete: 1000,
};

export const UPGRADE_META: Record<UpgradeId, { name: string; desc: string }> = {
  mechanicalKeyboard: { name: 'Mechanical Keyboard', desc: 'doubles LOC per click' },
  autocomplete: { name: 'Autocomplete', desc: '+5 LOC per click' },
};

// LOC earned per click, given the upgrades currently owned.
export function clickPower(upgrades: Upgrades): number {
  let power = BASE_CLICK_POWER;
  if (upgrades.mechanicalKeyboard) power *= 2;
  if (upgrades.autocomplete) power += 5;
  return power;
}

// LOC total after a single click.
export function locAfterClick(loc: number, power: number): number {
  return loc + power;
}

// LOC awarded when a ticket of this kind ships.
export function completionBonus(kind: TicketKind): number {
  return TICKET_TYPES[kind].bonus;
}

// Cost in LOC of a given upgrade.
export function upgradeCost(id: UpgradeId): number {
  return UPGRADE_COST[id];
}

export interface PurchaseResult {
  loc: number;
  upgrades: Upgrades;
  purchased: boolean;
}

// Attempt to buy an upgrade. The purchase is rejected — leaving loc and
// upgrades unchanged — if the upgrade is already owned or if the balance is
// below its cost. On success it returns the debited balance and the upgrade
// marked owned.
export function purchaseUpgrade(
  loc: number,
  upgrades: Upgrades,
  id: UpgradeId,
): PurchaseResult {
  if (upgrades[id]) return { loc, upgrades, purchased: false };
  const cost = upgradeCost(id);
  if (loc < cost) return { loc, upgrades, purchased: false };
  return { loc: loc - cost, upgrades: { ...upgrades, [id]: true }, purchased: true };
}

// How an upgrade should read in the UI, given the current balance.
export function upgradeState(
  loc: number,
  upgrades: Upgrades,
  id: UpgradeId,
): 'owned' | 'affordable' | 'locked' {
  if (upgrades[id]) return 'owned';
  return loc >= upgradeCost(id) ? 'affordable' : 'locked';
}

// ------------------------------------------------------------------
// Ticket thresholds & gameplay tuning
// ------------------------------------------------------------------

export const CLICKS_TO_CLOSE: Record<TicketKind, number> = {
  cosmetic: 1,
  bug: 2,
  critical: 3,
  feature: 4,
};

export const SPAWN_MS = 8000;
export const BACKLOG_MAX = 10;
export const DONE_VISIBLE = 5;
export const STREAM_MAX = 200;

// ------------------------------------------------------------------
// Small utilities
// ------------------------------------------------------------------

export function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ------------------------------------------------------------------
// Achievements
// ------------------------------------------------------------------

export type AchievementId = 'firstBlood' | 'bugSquasher';

export interface AchievementDef {
  id: AchievementId;
  name: string;
  icon: string;
  desc: string;
}

export const ACHIEVEMENTS: Record<AchievementId, AchievementDef> = {
  firstBlood: {
    id: 'firstBlood',
    name: 'First Blood',
    icon: '🩸',
    desc: 'Close your first ticket',
  },
  bugSquasher: {
    id: 'bugSquasher',
    name: 'Bug Squasher',
    icon: '🐛',
    desc: 'Close 10 bug-type tickets',
  },
};

// Ticket kinds that count toward Bug Squasher (everything except features).
export const BUG_KINDS: readonly TicketKind[] = ['cosmetic', 'bug', 'critical'];

export interface AchievementProgress {
  closed: number; // total tickets closed
  bugsClosed: number; // bug-type tickets closed
}

// Which achievements are earned at this cumulative progress.
export function earnedAchievements(p: AchievementProgress): AchievementId[] {
  const earned: AchievementId[] = [];
  if (p.closed >= 1) earned.push('firstBlood');
  if (p.bugsClosed >= 10) earned.push('bugSquasher');
  return earned;
}

// Earned achievements that are not yet in the unlocked set — so each fires once.
export function newlyUnlocked(
  unlocked: Set<AchievementId>,
  p: AchievementProgress,
): AchievementId[] {
  return earnedAchievements(p).filter((id) => !unlocked.has(id));
}
