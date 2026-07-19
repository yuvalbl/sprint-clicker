// Sprint Clicker: mutable game state, the mutations that drive it, and the
// event wiring. The only impure module - pure rules live in ./engine and
// ./upgrades, and all DOM writes live in ./render.

import { TICKET_TYPES, TICKET_TITLES, CODE_LINES, type TicketKind } from './data';
import {
  CLICKS_TO_CLOSE,
  completionBonus,
  emptyProgress,
  inColumn,
  locAfterClick,
  newlyUnlocked,
  recordClose,
  type AchievementId,
  type GameState,
  type Ticket,
} from './engine';
import {
  clickPower,
  noUpgrades,
  tryBuyUpgrade,
  type UpgradeId,
} from './upgrades';
import { render } from './render';

// ------------------------------------------------------------------
// Game state
// ------------------------------------------------------------------

const SPAWN_MS = 8000;
const BACKLOG_MAX = 10;
const STREAM_MAX = 200;

const state: GameState = {
  loc: 0,
  tickets: [],
  stream: [],
  upgrades: noUpgrades(),
  nextId: 1,
  doneSeq: 1,
  lineNo: 0,
  flashIds: new Set(),
  progress: emptyProgress(),
  toasts: [],
};

// ------------------------------------------------------------------
// Small utilities
// ------------------------------------------------------------------

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ------------------------------------------------------------------
// Game logic
// ------------------------------------------------------------------

function spawnTicket(): void {
  const kinds = Object.keys(TICKET_TYPES) as TicketKind[];
  const kind = pick(kinds);
  state.tickets.push({
    id: state.nextId++,
    kind,
    title: pick(TICKET_TITLES),
    progress: 0,
    column: 'backlog',
    doneSeq: 0,
  });
}

function pushCode(count: number): void {
  for (let i = 0; i < count; i++) {
    state.lineNo += 1;
    state.stream.push({ n: state.lineNo, text: pick(CODE_LINES) });
  }
  if (state.stream.length > STREAM_MAX) {
    state.stream.splice(0, state.stream.length - STREAM_MAX);
  }
}

function announceAchievement(id: AchievementId): void {
  state.toasts.push(id);
  setTimeout(() => {
    state.toasts = state.toasts.filter((x) => x !== id);
    render(state);
  }, 4000);
}

function completeTicket(t: Ticket): void {
  t.column = 'done';
  t.doneSeq = state.doneSeq++;
  state.loc += completionBonus(t.kind);

  const before = state.progress;
  state.progress = recordClose(before, t.kind);
  for (const id of newlyUnlocked(before, state.progress)) announceAchievement(id);

  state.flashIds.add(t.id);
  setTimeout(() => {
    state.flashIds.delete(t.id);
    render(state);
  }, 600);
}

function onTicketClick(id: number): void {
  const t = state.tickets.find((x) => x.id === id);
  if (!t) return;

  state.loc = locAfterClick(state.loc, clickPower(state.upgrades));
  pushCode(randInt(1, 3));

  if (t.column === 'backlog') {
    t.column = 'inprogress';
    t.progress = 1;
    if (t.progress >= CLICKS_TO_CLOSE[t.kind]) completeTicket(t);
  } else if (t.column === 'inprogress') {
    t.progress += 1;
    if (t.progress >= CLICKS_TO_CLOSE[t.kind]) completeTicket(t);
  }

  render(state);
}

function buyUpgrade(id: UpgradeId): void {
  const next = tryBuyUpgrade(state.loc, state.upgrades, id);
  if (!next) return;
  state.loc = next.loc;
  state.upgrades = next.upgrades;
  render(state);
}

// ------------------------------------------------------------------
// Bootstrap (only runs in the browser, not under the test runner)
// ------------------------------------------------------------------

function init(): void {
  for (let i = 0; i < 6; i++) spawnTicket();

  const board = document.getElementById('board');
  board?.addEventListener('click', (e) => {
    const card = (e.target as HTMLElement).closest('.card') as HTMLElement | null;
    if (card?.dataset.id) onTicketClick(Number(card.dataset.id));
  });

  const upgrades = document.getElementById('upgrades');
  upgrades?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('.upg') as HTMLElement | null;
    if (btn?.dataset.upg) buyUpgrade(btn.dataset.upg as UpgradeId);
  });

  setInterval(() => {
    if (inColumn(state.tickets, 'backlog').length < BACKLOG_MAX) {
      spawnTicket();
      render(state);
    }
  }, SPAWN_MS);

  render(state);
}

if (typeof document !== 'undefined' && document.getElementById('app')) {
  init();
}
